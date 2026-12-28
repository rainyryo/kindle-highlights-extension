/** Popup focus browser for saved highlights. */
let popupHighlights = [];
let popupIndex = -1;
let popupTheme = 'light';
const PopupResurfacing = globalThis.HighlightZenResurfacing;
const PopupMarkdown = globalThis.HighlightZenMarkdown;
const PopupQuoteCard = globalThis.HighlightZenQuoteCard;

document.addEventListener('DOMContentLoaded', initPopup);

async function initPopup() {
  await loadLocale();
  const data = await chrome.storage.local.get(['highlights', 'favorites', 'colorTheme']);
  popupHighlights = data.highlights || [];
  popupTheme = data.colorTheme === 'dark' ? 'dark' : 'light';
  applyPopupTheme();
  document.getElementById('highlight-count').textContent = popupHighlights.length;
  if (popupHighlights.length) {
    const selected = PopupResurfacing.selectHighlight(popupHighlights, { favorites: data.favorites || [], now: Date.now() });
    popupIndex = popupHighlights.findIndex((item) => item.id === selected.id);
    showPopupHighlight();
  } else { applyTranslations(); document.getElementById('quote-text').textContent = t('popupEmpty'); }
  document.getElementById('prev').addEventListener('click', () => movePopup(-1));
  document.getElementById('next').addEventListener('click', () => movePopup(1));
  document.getElementById('random').addEventListener('click', () => {
    const choices = popupHighlights.map((_, index) => index).filter((index) => popupHighlights.length === 1 || index !== popupIndex);
    if (choices.length) { popupIndex = choices[Math.floor(Math.random() * choices.length)]; showPopupHighlight(); }
  });
  document.getElementById('copy-current').addEventListener('click', async () => {
    if (!currentPopupHighlight()) return;
    try { await navigator.clipboard.writeText(PopupMarkdown.formatCurrent(currentPopupHighlight())); setStatus(t('copied')); }
    catch (_) { setStatus(t('copyFailed')); }
  });
  document.getElementById('save-png').addEventListener('click', () => {
    if (currentPopupHighlight()) PopupQuoteCard.download(currentPopupHighlight(), popupTheme);
  });
  document.getElementById('sync').addEventListener('click', syncPopup);
  document.getElementById('open-newtab').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://newtab' }));
  document.getElementById('theme-toggle').addEventListener('click', async () => {
    popupTheme = popupTheme === 'light' ? 'dark' : 'light';
    await chrome.storage.local.set({ colorTheme: popupTheme });
    applyPopupTheme();
  });
  document.querySelectorAll('.lang-btn').forEach((button) => button.addEventListener('click', () => {
    setLocale(button.dataset.lang); applyPopupTheme();
    if (currentPopupHighlight()) showPopupHighlight(false); else document.getElementById('quote-text').textContent = t('popupEmpty');
    setStatus(document.getElementById('sync').disabled ? t('syncProgress') : '');
  }));
}
function currentPopupHighlight() { return popupHighlights[popupIndex] || null; }
function movePopup(delta) {
  if (!popupHighlights.length) return;
  popupIndex = (popupIndex + delta + popupHighlights.length) % popupHighlights.length;
  showPopupHighlight();
}
async function showPopupHighlight(mark = true) {
  const highlight = currentPopupHighlight();
  if (!highlight) return;
  if (mark) {
    popupHighlights[popupIndex] = PopupResurfacing.markShown(highlight);
    await chrome.storage.local.set({ highlights: popupHighlights });
  }
  document.getElementById('quote-text').textContent = highlight.text;
  document.getElementById('book-name').textContent = highlight.book || '';
  document.getElementById('book-author').textContent = highlight.author || '';
}
function applyPopupTheme() {
  document.documentElement.dataset.theme = popupTheme;
  document.getElementById('theme-toggle').textContent = t(popupTheme === 'light' ? 'themeDark' : 'themeLight');
  applyTranslations();
  document.getElementById('theme-toggle').textContent = t(popupTheme === 'light' ? 'themeDark' : 'themeLight');
}
function setStatus(value) { document.getElementById('status').textContent = value; }
function syncPopup() {
  const button = document.getElementById('sync');
  button.disabled = true; setStatus(t('syncProgress'));
  chrome.runtime.sendMessage({ action: 'syncKindle' }, async (response) => {
    button.disabled = false;
    if (response?.success) {
      setStatus((response.count === 0 ? t('syncNoNew') : t('syncDone')).replace('{count}', response.count).replace('{total}', response.total));
      const data = await chrome.storage.local.get(['highlights']);
      popupHighlights = data.highlights || [];
      document.getElementById('highlight-count').textContent = popupHighlights.length;
      if (popupHighlights.length) { popupIndex = 0; showPopupHighlight(); }
    } else setStatus(response?.needsLogin ? t('syncLogin') : `${t('syncError')}: ${response?.error || t('unknownError')}`);
  });
}
