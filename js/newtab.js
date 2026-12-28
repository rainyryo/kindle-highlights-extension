/**
 * Highlight Zen - New Tab Extension
 * Display your book highlights beautifully on every new tab
 * Enhanced with book covers, extended metadata, and Amazon Sync
 * v2.3.0 — paper focus view
 */

const Samples = globalThis.HighlightZenSamples;
const Clippings = globalThis.HighlightZenClippings;
const HighlightsLib = globalThis.HighlightZenHighlights;
const Resurfacing = globalThis.HighlightZenResurfacing;
const Markdown = globalThis.HighlightZenMarkdown;
const QuoteCard = globalThis.HighlightZenQuoteCard;
let colorTheme = 'light';

// Book cover cache to avoid repeated API calls
const coverCache = new Map();

// Category options
const CATEGORIES = [
  { value: '', label: '未分類' },
  { value: 'fiction', label: '小説・フィクション' },
  { value: 'nonfiction', label: 'ノンフィクション' },
  { value: 'business', label: 'ビジネス・経済' },
  { value: 'selfhelp', label: '自己啓発' },
  { value: 'science', label: '科学・技術' },
  { value: 'philosophy', label: '哲学・思想' },
  { value: 'history', label: '歴史' },
  { value: 'biography', label: '伝記・自伝' },
  { value: 'art', label: '芸術・文化' },
  { value: 'other', label: 'その他' }
];

// Category preference remains a small tie-breaker in resurfacing.
const TIME_THEMES = {
  morning: { hours: [5, 6, 7, 8, 9, 10], preferredCategories: ['selfhelp', 'business', 'biography'] },
  midday: { hours: [11, 12, 13, 14, 15, 16], preferredCategories: ['science', 'history', 'nonfiction'] },
  evening: { hours: [17, 18, 19, 20], preferredCategories: ['fiction', 'art', 'philosophy'] },
  night: { hours: [21, 22, 23, 0, 1, 2, 3, 4], preferredCategories: ['philosophy', 'biography'] }
};

let favorites = new Set();
let recentlyShownBooks = [];

// State management — never seed sample data into storage
let highlights = [];
let displayedHighlights = [];
let renderToken = 0;
let importState = null;

// DOM Elements
const highlightsContainer = document.getElementById('highlights-container');
const refreshBtn = document.getElementById('refresh-btn');
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const modalClose = document.getElementById('modal-close');
const addHighlightForm = document.getElementById('add-highlight-form');
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const selectFileBtn = document.getElementById('select-file-btn');
const importResult = document.getElementById('import-result');
const highlightsList = document.getElementById('highlights-list');
const highlightCount = document.getElementById('highlight-count');
const clearAllBtn = document.getElementById('clear-all-btn');
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

document.addEventListener('DOMContentLoaded', init);

async function init() {
  await loadLocale();

  updateTime();
  setInterval(updateTime, 1000);

  await loadColorTheme();
  await loadHighlights();
  displayRandomHighlights();
  setupEventListeners();
  populateCategorySelect();

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLocale(btn.dataset.lang);
      applyColorTheme();
      renderImportResult();
      document.querySelectorAll('.toast').forEach(renderToast);
      document.querySelectorAll('#sync-status, #empty-sync-status').forEach(renderSyncStatus);
      document.querySelectorAll('#amazon-sync-btn, #empty-sync-btn').forEach((button) => { if (button.disabled) button.textContent = t('syncing'); });
      updateTime();
      populateCategorySelect();
      if (highlights.length) renderHighlights(); else showEmptyState();
      updateHighlightsList();
    });
  });

  applyTranslations();
  applyColorTheme();
}

function populateCategorySelect() {
  const categorySelect = document.getElementById('highlight-category');
  if (categorySelect) {
    categorySelect.innerHTML = CATEGORIES.map(
      (cat) => `<option value="${cat.value}">${t(`categories.${cat.value}`)}</option>`
    ).join('');
  }
}

function getCategoryLabel(value) {
  const cat = CATEGORIES.find((c) => c.value === value);
  return cat ? t(`categories.${value}`) : t('categories.');
}

function updateTime() {
  const now = new Date();
  const timeEl = document.getElementById('current-time');
  const dateEl = document.getElementById('current-date');

  if (timeEl) {
    timeEl.textContent = now.toLocaleTimeString(currentLocale === 'ja' ? 'ja-JP' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  if (dateEl) {
    dateEl.textContent = now.toLocaleDateString(currentLocale === 'ja' ? 'ja-JP' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
  }
}

async function loadHighlights() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(
        [
          'highlights',
          'coverCache',
          'favorites',
          'recentlyShownBooks',
          Samples.MIGRATION_FLAG
        ],
        (result) => {
          let loaded = result.highlights || [];
          if (result.coverCache) {
            Object.entries(result.coverCache).forEach(([k, v]) =>
              coverCache.set(k, v)
            );
          }
          if (result.favorites) {
            favorites = new Set(result.favorites);
          }
          if (result.recentlyShownBooks) {
            recentlyShownBooks = result.recentlyShownBooks;
          }

          const migration = Samples.migrateSampleHighlights(loaded, result);
          highlights = migration.highlights;

          if (migration.migrated) {
            const payload = {
              highlights,
              [Samples.MIGRATION_FLAG]: true
            };
            chrome.storage.local.set(payload, () => resolve());
            return;
          }

          resolve();
        }
      );
    } else {
      const stored = localStorage.getItem('highlights');
      let loaded = stored ? JSON.parse(stored) : [];
      const migratedFlag = localStorage.getItem(Samples.MIGRATION_FLAG);
      const migration = Samples.migrateSampleHighlights(loaded, {
        [Samples.MIGRATION_FLAG]: migratedFlag === '1'
      });
      highlights = migration.highlights;
      if (migration.migrated) {
        localStorage.setItem('highlights', JSON.stringify(highlights));
        localStorage.setItem(Samples.MIGRATION_FLAG, '1');
      }
      const storedFavorites = localStorage.getItem('favorites');
      if (storedFavorites) {
        favorites = new Set(JSON.parse(storedFavorites));
      }
      const storedRecentBooks = localStorage.getItem('recentlyShownBooks');
      if (storedRecentBooks) {
        recentlyShownBooks = JSON.parse(storedRecentBooks);
      }
      resolve();
    }
  });
}

function saveHighlights() {
  const cacheObj = Object.fromEntries(coverCache);
  const favoritesArray = Array.from(favorites);
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.set({
      highlights,
      coverCache: cacheObj,
      favorites: favoritesArray,
      recentlyShownBooks
    });
  } else {
    localStorage.setItem('highlights', JSON.stringify(highlights));
    localStorage.setItem('favorites', JSON.stringify(favoritesArray));
    localStorage.setItem(
      'recentlyShownBooks',
      JSON.stringify(recentlyShownBooks)
    );
  }
}

function toggleFavorite(highlightId) {
  if (favorites.has(highlightId)) {
    favorites.delete(highlightId);
  } else {
    favorites.add(highlightId);
  }
  saveHighlights();
}

function getCurrentTheme() {
  const hour = new Date().getHours();
  for (const [key, theme] of Object.entries(TIME_THEMES)) {
    if (theme.hours.includes(hour)) {
      return { ...theme, key };
    }
  }
  return { ...TIME_THEMES.night, key: 'night' };
}

async function loadColorTheme() {
  const data = await chrome.storage.local.get(['colorTheme']);
  colorTheme = data.colorTheme === 'dark' ? 'dark' : 'light';
  applyColorTheme();
}

function applyColorTheme() {
  document.documentElement.dataset.theme = colorTheme;
  const button = document.getElementById('theme-toggle');
  if (button) button.textContent = t(colorTheme === 'light' ? 'themeDark' : 'themeLight');
}

async function fetchBookCover(title, author) {
  const cacheKey = `${title}-${author || ''}`;
  if (coverCache.has(cacheKey)) return coverCache.get(cacheKey);

  try {
    let cleanTitle = title
      .replace(/[:：].*$/, '')
      .replace(/[（(].*?[）)]/g, '')
      .replace(/【.*?】/g, '')
      .replace(/\s+By:.*$/i, '')
      .trim();

    let query = `intitle:"${cleanTitle}"`;
    if (author && author !== 'Unknown Author') {
      query += `+inauthor:"${author}"`;
    }

    const response = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=1`
    );
    const data = await response.json();

    if (data.items && data.items.length > 0) {
      const coverUrl =
        data.items[0].volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') ||
        null;
      coverCache.set(cacheKey, coverUrl);
      saveHighlights();
      return coverUrl;
    } else if (author) {
      const fallbackResponse = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(cleanTitle)}&maxResults=1`
      );
      const fallbackData = await fallbackResponse.json();
      if (fallbackData.items && fallbackData.items.length > 0) {
        const coverUrl =
          fallbackData.items[0].volumeInfo.imageLinks?.thumbnail?.replace(
            'http:',
            'https:'
          ) || null;
        coverCache.set(cacheKey, coverUrl);
        saveHighlights();
        return coverUrl;
      }
    }
  } catch (error) {
    console.log('Failed to fetch book cover:', error);
  }

  coverCache.set(cacheKey, null);
  return null;
}

function formatHighlightDate(dateString) {
  if (!dateString) return null;
  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(currentLocale === 'ja' ? 'ja-JP' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return null;
  }
}

function displayRandomHighlights() {
  if (!highlights.length) { showEmptyState(); return; }
  document.getElementById('focus-actions').hidden = false;
  const selected = Resurfacing.selectHighlight(highlights, {
    now: Date.now(),
    favorites: [...favorites],
    preferredCategories: getCurrentTheme().preferredCategories,
    excludeId: displayedHighlights[0]?.id
  });
  const index = highlights.findIndex((item) => item.id === selected.id);
  highlights[index] = Resurfacing.markShown(selected);
  displayedHighlights = [highlights[index]];
  saveHighlights();
  document.getElementById('section-title').textContent = t('focusTitle');
  document.getElementById('section-subtitle').textContent = t('focusSubtitle');
  renderHighlights();
}

async function renderHighlights() {
  const token = ++renderToken;
  highlightsContainer.innerHTML = '';
  for (let index = 0; index < displayedHighlights.length; index++) {
    const highlight = displayedHighlights[index];
    const card = await createHighlightCard(highlight, index);
    if (token !== renderToken) return;
    highlightsContainer.appendChild(card);
  }
}

async function createHighlightCard(highlight, index) {
  const card = document.createElement('div');
  card.className = 'highlight-card';
  void index;

  const coverUrl = await fetchBookCover(highlight.book, highlight.author);
  const metaItems = [];
  if (highlight.page) {
    metaItems.push(
      `<span class="meta-item">${t('metaPage')} ${escapeHtml(highlight.page)}</span>`
    );
  }
  if (highlight.location) {
    metaItems.push(
      `<span class="meta-item">${t('metaLocation')} ${escapeHtml(highlight.location)}</span>`
    );
  }
  const formattedDate = formatHighlightDate(highlight.highlightedAt);
  if (formattedDate) {
    metaItems.push(`<span class="meta-item">${formattedDate}</span>`);
  }
  if (highlight.category) {
    metaItems.push(
      `<span class="meta-item category-tag">${escapeHtml(getCategoryLabel(highlight.category))}</span>`
    );
  }

  const isFavorite = favorites.has(highlight.id);

  card.innerHTML = `
    <button class="favorite-btn ${isFavorite ? 'active' : ''}" data-id="${highlight.id}" title="${t(isFavorite ? 'removeFromFavorites' : 'addToFavorites')}">
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    <div class="card-accent"></div>
    <div class="book-cover-container ${!coverUrl ? 'book-cover-placeholder' : ''}">
      ${
        coverUrl
          ? `<img src="${coverUrl}" alt="${escapeHtml(highlight.book)}" class="book-cover">`
          : `
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 6.25278V19.2528M12 6.25278C10.8321 5.47686 9.24649 5 7.5 5C5.75351 5 4.16789 5.47686 3 6.25278V19.2528C4.16789 18.4769 5.75351 18 7.5 18C9.24649 18 10.8321 18.4769 12 19.2528M12 6.25278C13.1679 5.47686 14.7535 5 16.5 5C18.2465 5 19.8321 5.47686 21 6.25278V19.2528C19.8321 18.4769 18.2465 18 16.5 18C14.7535 18 13.1679 18.4769 12 19.2528" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `
      }
    </div>
    <div class="card-content">
      <span class="quote-mark">"</span>
      <p class="highlight-text">${escapeHtml(highlight.text)}</p>
      <div class="highlight-meta">
        <p class="book-title">${escapeHtml(highlight.book)}</p>
        ${highlight.author ? `<p class="book-author">${escapeHtml(highlight.author)}</p>` : ''}
        ${metaItems.length > 0 ? `<div class="meta-info">${metaItems.join('')}</div>` : ''}
      </div>
    </div>
  `;

  const favoriteBtn = card.querySelector('.favorite-btn');
  favoriteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = parseFloat(favoriteBtn.dataset.id);
    toggleFavorite(id);
    favoriteBtn.classList.toggle('active');
    favoriteBtn.title = t(favoriteBtn.classList.contains('active') ? 'removeFromFavorites' : 'addToFavorites');
    showToast(favoriteBtn.classList.contains('active') ? 'favoriteAdded' : 'favoriteRemoved');
  });

  setupExpandToggle(card);
  return card;
}

function setupExpandToggle(card) {
  const textEl = card.querySelector('.highlight-text');
  if (!textEl) return;

  const attach = () => {
    const isTruncated = textEl.scrollHeight > textEl.clientHeight + 1;
    if (!isTruncated) return;

    if (card.querySelector('.expand-toggle')) return;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'expand-toggle';
    toggle.textContent = t('readMore');
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const expanded = textEl.classList.toggle('expanded');
      toggle.textContent = t(expanded ? 'close' : 'readMore');
    });
    textEl.insertAdjacentElement('afterend', toggle);
  };

  requestAnimationFrame(() => requestAnimationFrame(attach));
}

function showEmptyState() {
  renderToken++;
  document.getElementById('focus-actions').hidden = true;
  document.getElementById('section-title').textContent = t('emptySectionTitle');
  document.getElementById('section-subtitle').textContent = t('emptySectionSubtitle');
  highlightsContainer.innerHTML = `
    <div class="empty-state">
      <h3 data-i18n="emptyTitle"></h3>
      <p data-i18n="emptyDescription"></p>
      <div class="empty-actions">
        <button type="button" class="btn-primary" id="empty-sync-btn" data-i18n="emptySync"></button>
        <button type="button" class="btn-secondary" id="empty-import-btn" data-i18n="emptyImport"></button>
        <button type="button" class="btn-secondary" id="empty-add-btn" data-i18n="emptyButton"></button>
      </div><p class="empty-hint" id="empty-sync-status" hidden></p>
    </div>`;
  applyTranslations();
  document.getElementById('empty-sync-btn').addEventListener('click', () => runAmazonSync({
    button: document.getElementById('empty-sync-btn'), statusEl: document.getElementById('empty-sync-status'), idleLabel: t('emptySync')
  }));
  document.getElementById('empty-import-btn').addEventListener('click', () => { openModal('import'); fileInput?.click(); });
  document.getElementById('empty-add-btn').addEventListener('click', () => openModal('add'));
}

function openModal(tabId) {
  settingsModal.classList.add('active');
  if (tabId) {
    activateTab(tabId);
  }
  updateHighlightsList();
}

function closeModal() {
  settingsModal.classList.remove('active');
}

function activateTab(tabId) {
  tabBtns.forEach((b) => b.classList.remove('active'));
  tabContents.forEach((c) => c.classList.remove('active'));
  const btn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
  const content = document.getElementById(`tab-${tabId}`);
  if (btn) btn.classList.add('active');
  if (content) content.classList.add('active');
  if (tabId === 'manage') updateHighlightsList();
}

function renderSyncStatus(element) {
  if (!element || !element._syncState) return;
  const state = element._syncState;
  if (state.kind === 'progress') element.textContent = t('syncProgress');
  if (state.kind === 'done') element.textContent = state.count === 0
    ? t('syncNoNew').replace('{total}', state.total)
    : t('syncDone').replace('{count}', state.count).replace('{total}', state.total);
  if (state.kind === 'login') element.textContent = t('syncLogin');
  if (state.kind === 'error') element.textContent = `${t('syncError')}: ${state.error || t('unknownError')}`;
  element.style.color = ['login', 'error'].includes(state.kind) ? 'var(--color-error)' : 'var(--color-text-secondary)';
}

function runAmazonSync({ button, statusEl }) {
  if (!button) return;
  button.disabled = true;
  button.textContent = t('syncing');
  if (statusEl) {
    statusEl.hidden = false;
    statusEl.style.display = 'block';
    statusEl._syncState = { kind: 'progress' };
    renderSyncStatus(statusEl);
  }
  chrome.runtime.sendMessage({ action: 'syncKindle' }, (response) => {
    button.disabled = false;
    button.textContent = button.id === 'empty-sync-btn' ? t('emptySync') : t('syncButton');
    if (statusEl) {
      statusEl._syncState = response?.success
        ? { kind: 'done', count: response.count, total: response.total }
        : response?.needsLogin ? { kind: 'login' } : { kind: 'error', error: response?.error };
      renderSyncStatus(statusEl);
    }
    if (response?.success) loadHighlights().then(displayRandomHighlights);
  });
}

function setupEventListeners() {
  refreshBtn.addEventListener('click', displayRandomHighlights);
  document.getElementById('theme-toggle').addEventListener('click', async () => {
    colorTheme = colorTheme === 'light' ? 'dark' : 'light';
    await chrome.storage.local.set({ colorTheme });
    applyColorTheme();
  });
  document.getElementById('copy-current').addEventListener('click', () => copyMarkdown(Markdown.formatCurrent(displayedHighlights[0])));
  document.getElementById('save-png').addEventListener('click', () => displayedHighlights[0] && QuoteCard.download(displayedHighlights[0], colorTheme));
  document.getElementById('copy-all').addEventListener('click', () => copyMarkdown(Markdown.formatAll(highlights)));
  document.getElementById('download-all').addEventListener('click', downloadAllMarkdown);
  settingsBtn.addEventListener('click', () => openModal());
  settingsBtn.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openModal(); } });
  modalClose.addEventListener('click', closeModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeModal();
  });

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activateTab(btn.getAttribute('data-tab'));
    });
  });

  const amazonSyncBtn = document.getElementById('amazon-sync-btn');
  const syncStatus = document.getElementById('sync-status');
  amazonSyncBtn?.addEventListener('click', () => {
    runAmazonSync({
      button: amazonSyncBtn,
      statusEl: syncStatus,
      idleLabel: t('syncButton')
    });
  });

  addHighlightForm.addEventListener('submit', handleAddHighlight);
  selectFileBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) =>
    processClippingsFile(e.target.files[0])
  );
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () =>
    dropZone.classList.remove('dragover')
  );
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    processClippingsFile(e.dataTransfer.files[0]);
  });
  clearAllBtn.addEventListener('click', handleClearAll);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'r' && !settingsModal.classList.contains('active')) {
      displayRandomHighlights();
    }
  });
}

function handleAddHighlight(e) {
  e.preventDefault();
  const text = document.getElementById('highlight-text').value.trim();
  const book = document.getElementById('book-title').value.trim();
  if (!text || !book) return;

  highlights.push({
    id: Date.now(),
    text,
    book,
    author: document.getElementById('author-name').value.trim() || null,
    page: document.getElementById('highlight-page')?.value.trim() || null,
    location: document.getElementById('highlight-location')?.value.trim() || null,
    category: document.getElementById('highlight-category')?.value || null,
    highlightedAt: new Date().toISOString()
  });
  saveHighlights();
  addHighlightForm.reset();
  showToast('highlightAdded');
  displayRandomHighlights();
  updateHighlightsList();
}

function processClippingsFile(file) {
  if (!file || !file.name.endsWith('.txt')) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const parsed = Clippings.parseClippings(e.target.result);
    if (parsed.length === 0) {
      showToast('importNone');
      if (importResult) {
        importState = { kind: 'error' };
        renderImportResult();
      }
      return;
    }

    const merged = HighlightsLib.mergeHighlights(highlights, parsed);
    highlights = merged.highlights;
    saveHighlights();
    displayRandomHighlights();
    updateHighlightsList();
    showToast('importToast', { count: merged.addedCount });
    if (importResult) {
      importState = { kind: 'success', added: merged.addedCount, skipped: parsed.length - merged.addedCount, total: merged.total };
      renderImportResult();
    }
  };
  reader.readAsText(file);
}

function updateHighlightsList() {
  highlightCount.textContent = t('countLabel').replace('{count}', highlights.length);
  if (highlights.length === 0) {
    highlightsList.innerHTML =
      `<p style="text-align: center; padding: 2rem;">${t('noHighlights')}</p>`;
    return;
  }

  highlightsList.innerHTML = highlights
    .map((h) => {
      const metaParts = [];
      if (h.page) metaParts.push(`${t('metaPage')} ${h.page}`);
      if (h.location) metaParts.push(`${t('metaLocation')} ${h.location}`);
      if (h.highlightedAt) metaParts.push(formatHighlightDate(h.highlightedAt) || '');
      const metaStr = metaParts.filter(Boolean).join(' | ');

      return `
      <div class="highlight-item">
        <div class="highlight-item-content">
          <p class="highlight-item-text">${escapeHtml(h.text)}</p>
          <div class="highlight-item-details">
            <p class="highlight-item-book"><strong>${escapeHtml(h.book)}</strong></p>
            <p class="highlight-item-author">${escapeHtml(h.author || t('unknownAuthor'))}</p>
            ${metaStr ? `<p class="highlight-item-meta">${metaStr}</p>` : ''}
          </div>
        </div>
        <div class="highlight-item-actions">
          <button class="delete-btn" data-id="${h.id}" title="${t('delete')}">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
              <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
  `;
    })
    .join('');

  highlightsList.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (confirm(t('deleteConfirm'))) {
        highlights = highlights.filter((h) => h.id !== parseFloat(btn.dataset.id));
        saveHighlights();
        displayRandomHighlights();
        updateHighlightsList();
      }
    });
  });
}

function handleClearAll() {
  if (confirm(t('clearConfirm'))) {
    highlights = [];
    saveHighlights();
    displayRandomHighlights();
    updateHighlightsList();
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function renderToast(element) {
  if (!element?._message) return;
  let value = t(element._message.key);
  for (const [name, replacement] of Object.entries(element._message.values)) {
    value = value.replace(`{${name}}`, replacement);
  }
  element.textContent = value;
}

function showToast(key, values = {}) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast._message = { key, values };
  renderToast(toast);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

async function copyMarkdown(value) {
  if (!value) return;
  try { await navigator.clipboard.writeText(value); showToast('copied'); }
  catch (_) { showToast('copyFailed'); }
}

function downloadAllMarkdown() {
  const value = Markdown.formatAll(highlights);
  if (!value) return;
  const url = URL.createObjectURL(new Blob([value], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = 'highlight-zen.md'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderImportResult() {
  if (!importResult || !importState) return;
  importResult.className = `import-result ${importState.kind}`;
  importResult.textContent = importState.kind === 'error' ? t('importNone')
    : t('importDetails').replace('{added}', importState.added).replace('{skipped}', importState.skipped).replace('{total}', importState.total);
}
