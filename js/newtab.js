/**
 * Highlight Zen - New Tab Extension
 * Display your book highlights beautifully on every new tab
 * Enhanced with book covers, extended metadata, and Amazon Sync
 */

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

// Smart Recommendation - 時間帯別テーマ設定（グラデーションカラー付き）
const TIME_THEMES = {
  morning: {
    hours: [5, 6, 7, 8, 9, 10],
    title: 'Morning Motivation',
    subtitle: '新しい一日を素晴らしいスタートに',
    preferredCategories: ['selfhelp', 'business', 'biography'],
    icon: '☀️',
    colors: {
      gradient1: 'rgba(255, 154, 86, 0.2)',   // 温かいオレンジ
      gradient2: 'rgba(255, 195, 160, 0.15)', // ピーチ
      gradient3: 'rgba(255, 220, 180, 0.1)',  // クリーム
      overlay: 'radial-gradient(ellipse 100% 100% at 50% 0%, rgba(255, 180, 100, 0.1), transparent)'
    }
  },
  midday: {
    hours: [11, 12, 13, 14, 15, 16],
    title: 'Afternoon Insights',
    subtitle: '知識を深める時間',
    preferredCategories: ['science', 'history', 'nonfiction'],
    icon: '📚',
    colors: {
      gradient1: 'rgba(100, 180, 255, 0.18)', // 爽やかなスカイブルー
      gradient2: 'rgba(147, 197, 253, 0.12)', // ライトブルー
      gradient3: 'rgba(180, 220, 255, 0.08)', // ペールブルー
      overlay: 'radial-gradient(ellipse 100% 100% at 80% 20%, rgba(100, 180, 255, 0.08), transparent)'
    }
  },
  evening: {
    hours: [17, 18, 19, 20],
    title: 'Creative Evening',
    subtitle: '創造性を刺激する一節',
    preferredCategories: ['fiction', 'art', 'philosophy'],
    icon: '🌆',
    colors: {
      gradient1: 'rgba(255, 120, 100, 0.18)', // サンセットオレンジ
      gradient2: 'rgba(200, 100, 180, 0.12)', // マゼンタ
      gradient3: 'rgba(150, 100, 200, 0.1)',  // ラベンダー
      overlay: 'radial-gradient(ellipse 100% 100% at 100% 50%, rgba(255, 100, 80, 0.1), transparent)'
    }
  },
  night: {
    hours: [21, 22, 23, 0, 1, 2, 3, 4],
    title: 'Night Reflections',
    subtitle: '静かな内省のひととき',
    preferredCategories: ['philosophy', 'biography'],
    icon: '🌙',
    colors: {
      gradient1: 'rgba(100, 80, 180, 0.2)',   // ディープパープル
      gradient2: 'rgba(80, 100, 160, 0.15)',  // ミッドナイトブルー
      gradient3: 'rgba(120, 80, 150, 0.12)', // バイオレット
      overlay: 'radial-gradient(ellipse 100% 100% at 20% 80%, rgba(80, 60, 140, 0.12), transparent)'
    }
  }
};

// 季節カラーのオーバーレイ
const SEASON_COLORS = {
  spring: { // 3-5月 桜色
    accent: 'rgba(255, 183, 197, 0.08)',
    name: '春'
  },
  summer: { // 6-8月 海色
    accent: 'rgba(64, 224, 208, 0.08)',
    name: '夏'
  },
  autumn: { // 9-11月 紅葉色
    accent: 'rgba(210, 105, 30, 0.08)',
    name: '秋'
  },
  winter: { // 12-2月 雪景色
    accent: 'rgba(200, 220, 255, 0.08)',
    name: '冬'
  }
};

// 現在の季節を取得
function getCurrentSeason() {
  const month = new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

// 背景グラデーションを更新
function updateDynamicBackground() {
  const theme = getCurrentTheme();
  const season = getCurrentSeason();
  const root = document.documentElement;

  // 時間帯カラーを適用
  if (theme.colors) {
    root.style.setProperty('--gradient-color-1', theme.colors.gradient1);
    root.style.setProperty('--gradient-color-2', theme.colors.gradient2);
    root.style.setProperty('--gradient-color-3', theme.colors.gradient3);
    root.style.setProperty('--theme-overlay', theme.colors.overlay);
  }

  // 季節アクセントを加算
  const seasonColor = SEASON_COLORS[season];
  if (seasonColor) {
    const bgElement = document.querySelector('.background-gradient');
    if (bgElement) {
      bgElement.style.boxShadow = `inset 0 0 200px 100px ${seasonColor.accent}`;
    }
  }
}

// お気に入りと表示履歴の管理
let favorites = new Set();
let recentlyShownBooks = [];

// Sample highlights for demonstration
const sampleHighlights = [
  {
    id: 1,
    text: "人生で最も大切なことは、自分が何を望んでいるかを知ることではなく、自分が何者であるかを知ることである。",
    book: "自己発見の旅",
    author: "山田太郎",
    page: "42",
    location: "523-525",
    highlightedAt: "2024-03-15T10:30:00",
    category: "selfhelp"
  },
  {
    id: 2,
    text: "The only way to do great work is to love what you do. If you haven't found it yet, keep looking. Don't settle.",
    book: "Steve Jobs",
    author: "Walter Isaacson",
    page: "156",
    location: "2341-2345",
    highlightedAt: "2024-02-20T14:15:00",
    category: "biography"
  },
  {
    id: 3,
    text: "読書とは、他人の頭で考えることである。しかし、自分の頭で考えることを学ぶためには、まず他人の頭で考えることを学ばねばならない。",
    book: "読書について",
    author: "ショーペンハウアー",
    page: "78",
    location: "1102-1108",
    highlightedAt: "2024-01-10T09:00:00",
    category: "philosophy"
  }
];

// State management
let highlights = [];
let displayedHighlights = [];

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

// Initialize
document.addEventListener('DOMContentLoaded', init);

async function init() {
  // 言語設定を読み込み
  await loadLocale();

  updateTime();
  setInterval(updateTime, 1000);

  // ダイナミック背景を適用
  updateDynamicBackground();
  // 1時間ごとに背景を更新（時間帯変更に対応）
  setInterval(updateDynamicBackground, 60 * 60 * 1000);

  await loadHighlights();
  displayRandomHighlights();
  setupEventListeners();
  populateCategorySelect();

  // 言語切り替えボタンのイベントリスナー
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setLocale(btn.dataset.lang);
      // 必要に応じてUIを再更新
      displayRandomHighlights();
    });
  });

  // 翻訳を適用
  applyTranslations();
}

// Populate category select dropdown
function populateCategorySelect() {
  const categorySelect = document.getElementById('highlight-category');
  if (categorySelect) {
    categorySelect.innerHTML = CATEGORIES.map(cat =>
      `<option value="${cat.value}">${cat.label}</option>`
    ).join('');
  }
}

// Get category label from value
function getCategoryLabel(value) {
  const cat = CATEGORIES.find(c => c.value === value);
  return cat ? cat.label : '未分類';
}

// Time display
function updateTime() {
  const now = new Date();
  const timeEl = document.getElementById('current-time');
  const dateEl = document.getElementById('current-date');

  if (timeEl) timeEl.textContent = now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  if (dateEl) dateEl.textContent = now.toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });
}

// Storage functions
async function loadHighlights() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['highlights', 'coverCache', 'favorites', 'recentlyShownBooks'], (result) => {
        highlights = result.highlights || [];
        if (result.coverCache) {
          Object.entries(result.coverCache).forEach(([k, v]) => coverCache.set(k, v));
        }
        if (result.favorites) {
          favorites = new Set(result.favorites);
        }
        if (result.recentlyShownBooks) {
          recentlyShownBooks = result.recentlyShownBooks;
        }
        if (highlights.length === 0) {
          highlights = [...sampleHighlights];
          saveHighlights();
        }
        resolve();
      });
    } else {
      const stored = localStorage.getItem('highlights');
      highlights = stored ? JSON.parse(stored) : [...sampleHighlights];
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
    localStorage.setItem('recentlyShownBooks', JSON.stringify(recentlyShownBooks));
  }
}

// お気に入りをトグルする関数
function toggleFavorite(highlightId) {
  if (favorites.has(highlightId)) {
    favorites.delete(highlightId);
  } else {
    favorites.add(highlightId);
  }
  saveHighlights();
}

// 現在の時間帯のテーマを取得
function getCurrentTheme() {
  const hour = new Date().getHours();
  for (const [key, theme] of Object.entries(TIME_THEMES)) {
    if (theme.hours.includes(hour)) {
      return { ...theme, key };
    }
  }
  return { ...TIME_THEMES.night, key: 'night' };
}

// スマート・リコメンデーションでハイライトをスコアリング
function scoreHighlight(highlight, theme) {
  let score = 0;

  // お気に入りボーナス
  if (favorites.has(highlight.id)) {
    score += 50;
  }

  // カテゴリがテーマに合致するボーナス
  if (highlight.category && theme.preferredCategories.includes(highlight.category)) {
    score += 30;
  }

  // 最近表示されていない本のボーナス
  const bookIndex = recentlyShownBooks.indexOf(highlight.book);
  if (bookIndex === -1) {
    score += 20; // 最近表示されていない
  } else {
    score -= bookIndex * 2; // 最近表示されたものはペナルティ
  }

  // ランダム要素（同点の場合の差別化）
  score += Math.random() * 10;

  return score;
}

// Google Books API for cover images
async function fetchBookCover(title, author) {
  const cacheKey = `${title}-${author || ''}`;
  if (coverCache.has(cacheKey)) return coverCache.get(cacheKey);

  try {
    // Clean title: remove subtitles, series info, and publisher info in brackets
    let cleanTitle = title
      .replace(/[:：].*$/, '') // Remove everything after colon
      .replace(/[（(].*?[）)]/g, '') // Remove content in brackets
      .replace(/【.*?】/g, '') // Remove content in Japanese brackets
      .replace(/\s+By:.*$/i, '') // Remove "By: Author"
      .trim();

    // Try searching with title and author for better accuracy
    let query = `intitle:"${cleanTitle}"`;
    if (author && author !== 'Unknown Author') {
      query += `+inauthor:"${author}"`;
    }

    const response = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=1`);
    const data = await response.json();

    if (data.items && data.items.length > 0) {
      const coverUrl = data.items[0].volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') || null;
      coverCache.set(cacheKey, coverUrl);
      saveHighlights();
      return coverUrl;
    } else if (author) {
      // Fallback: search with just title if combined search fails
      const fallbackResponse = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(cleanTitle)}&maxResults=1`);
      const fallbackData = await fallbackResponse.json();
      if (fallbackData.items && fallbackData.items.length > 0) {
        const coverUrl = fallbackData.items[0].volumeInfo.imageLinks?.thumbnail?.replace('http:', 'https:') || null;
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

// Format date for display
function formatHighlightDate(dateString) {
  if (!dateString) return null;
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('ja-JP', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return null;
  }
}

// Display functions - スマート・リコメンデーション版
function displayRandomHighlights() {
  if (highlights.length === 0) {
    showEmptyState();
    return;
  }

  // 現在のテーマを取得
  const theme = getCurrentTheme();

  // タイトルとサブタイトルを更新
  const titleEl = document.getElementById('section-title');
  const subtitleEl = document.getElementById('section-subtitle');
  if (titleEl) titleEl.textContent = `${theme.icon} ${theme.title}`;
  if (subtitleEl) subtitleEl.textContent = theme.subtitle;

  // スコアに基づいてハイライトをソート
  const scoredHighlights = highlights.map(h => ({
    highlight: h,
    score: scoreHighlight(h, theme)
  }));

  scoredHighlights.sort((a, b) => b.score - a.score);

  // 上位3つを選択
  displayedHighlights = scoredHighlights.slice(0, Math.min(3, scoredHighlights.length)).map(s => s.highlight);

  // 表示した本を履歴に追加
  const shownBooks = displayedHighlights.map(h => h.book);
  recentlyShownBooks = [...new Set([...shownBooks, ...recentlyShownBooks])].slice(0, 20);
  saveHighlights();

  renderHighlights();
}

async function renderHighlights() {
  highlightsContainer.innerHTML = '';
  for (let index = 0; index < displayedHighlights.length; index++) {
    const highlight = displayedHighlights[index];
    const card = await createHighlightCard(highlight, index);
    highlightsContainer.appendChild(card);
  }
}

async function createHighlightCard(highlight, index) {
  const card = document.createElement('div');
  card.className = 'highlight-card';
  card.style.animationDelay = `${index * 0.1}s`;

  const coverUrl = await fetchBookCover(highlight.book, highlight.author);
  const metaItems = [];
  if (highlight.page) metaItems.push(`<span class="meta-item">p.${escapeHtml(highlight.page)}</span>`);
  if (highlight.location) metaItems.push(`<span class="meta-item">Loc.${escapeHtml(highlight.location)}</span>`);
  const formattedDate = formatHighlightDate(highlight.highlightedAt);
  if (formattedDate) metaItems.push(`<span class="meta-item">${formattedDate}</span>`);
  if (highlight.category) metaItems.push(`<span class="meta-item category-tag">${getCategoryLabel(highlight.category)}</span>`);

  const isFavorite = favorites.has(highlight.id);

  card.innerHTML = `
    <button class="favorite-btn ${isFavorite ? 'active' : ''}" data-id="${highlight.id}" title="${isFavorite ? 'お気に入りから削除' : 'お気に入りに追加'}">
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    <div class="card-accent"></div>
    <div class="book-cover-container ${!coverUrl ? 'book-cover-placeholder' : ''}">
      ${coverUrl ? `<img src="${coverUrl}" alt="${escapeHtml(highlight.book)}" class="book-cover">` : `
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 6.25278V19.2528M12 6.25278C10.8321 5.47686 9.24649 5 7.5 5C5.75351 5 4.16789 5.47686 3 6.25278V19.2528C4.16789 18.4769 5.75351 18 7.5 18C9.24649 18 10.8321 18.4769 12 19.2528M12 6.25278C13.1679 5.47686 14.7535 5 16.5 5C18.2465 5 19.8321 5.47686 21 6.25278V19.2528C19.8321 18.4769 18.2465 18 16.5 18C14.7535 18 13.1679 18.4769 12 19.2528" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `}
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

  // お気に入りボタンのイベントリスナー
  const favoriteBtn = card.querySelector('.favorite-btn');
  favoriteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = parseFloat(favoriteBtn.dataset.id);
    toggleFavorite(id);
    favoriteBtn.classList.toggle('active');
    favoriteBtn.title = favoriteBtn.classList.contains('active') ? 'お気に入りから削除' : 'お気に入りに追加';
    showToast(favoriteBtn.classList.contains('active') ? 'お気に入りに追加しました ❤️' : 'お気に入りから削除しました');
  });

  return card;
}

function showEmptyState() {
  highlightsContainer.innerHTML = `
  < div class="empty-state" >
      <h3>ハイライトがありません</h3>
      <p>読書中に心に残った一節を追加しましょう。</p>
      <button class="btn-primary" id="add-first-btn">ハイライトを追加</button>
    </div >
  `;
  document.getElementById('add-first-btn')?.addEventListener('click', openModal);
}

// Event listeners
function setupEventListeners() {
  refreshBtn.addEventListener('click', displayRandomHighlights);
  settingsBtn.addEventListener('click', openModal);
  modalClose.addEventListener('click', closeModal);
  settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeModal(); });

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${tabId}`).classList.add('active');
      if (tabId === 'manage') updateHighlightsList();
    });
  });

  // Amazon Sync
  const amazonSyncBtn = document.getElementById('amazon-sync-btn');
  const syncStatus = document.getElementById('sync-status');

  amazonSyncBtn.addEventListener('click', () => {
    amazonSyncBtn.disabled = true;
    amazonSyncBtn.textContent = '同期中...';
    syncStatus.style.display = 'block';
    syncStatus.textContent = 'Amazonからハイライトを取得しています。数秒かかる場合があります...';
    syncStatus.style.color = 'var(--color-text-secondary)';

    chrome.runtime.sendMessage({ action: 'syncKindle' }, (response) => {
      amazonSyncBtn.disabled = false;
      amazonSyncBtn.textContent = '今すぐ同期する';
      if (response && response.success) {
        if (response.count === 0) {
          syncStatus.textContent = `同期完了：新しいハイライトはありませんでした（合計: ${response.total} 件）`;
          syncStatus.style.color = 'var(--color-text-secondary)';
        } else {
          syncStatus.textContent = `同期完了！ ${response.count} 件の新しいハイライトを追加しました（合計: ${response.total} 件）`;
          syncStatus.style.color = '#4ade80';
        }
        loadHighlights().then(displayRandomHighlights);
      } else {
        syncStatus.textContent = `エラー: ${response ? response.error : '不明なエラーが発生しました'} `;
        syncStatus.style.color = '#f87171';
      }
    });
  });

  addHighlightForm.addEventListener('submit', handleAddHighlight);
  selectFileBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => processClippingsFile(e.target.files[0]));
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    processClippingsFile(e.dataTransfer.files[0]);
  });
  clearAllBtn.addEventListener('click', handleClearAll);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'r' && !settingsModal.classList.contains('active')) displayRandomHighlights();
  });
}

function openModal() { settingsModal.classList.add('active'); updateHighlightsList(); }
function closeModal() { settingsModal.classList.remove('active'); }

function handleAddHighlight(e) {
  e.preventDefault();
  const text = document.getElementById('highlight-text').value.trim();
  const book = document.getElementById('book-title').value.trim();
  if (!text || !book) return;

  highlights.push({
    id: Date.now(),
    text, book,
    author: document.getElementById('author-name').value.trim() || null,
    page: document.getElementById('highlight-page')?.value.trim() || null,
    location: document.getElementById('highlight-location')?.value.trim() || null,
    category: document.getElementById('highlight-category')?.value || null,
    highlightedAt: new Date().toISOString()
  });
  saveHighlights();
  addHighlightForm.reset();
  showToast('ハイライトを追加しました');
  displayRandomHighlights();
  updateHighlightsList();
}

function processClippingsFile(file) {
  if (!file || !file.name.endsWith('.txt')) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const parsed = parseClippings(e.target.result);
    if (parsed.length > 0) {
      highlights = [...highlights, ...parsed];
      saveHighlights();
      displayRandomHighlights();
      updateHighlightsList();
      showToast(`${parsed.length} 件インポートしました`);
    }
  };
  reader.readAsText(file);
}

function parseClippings(content) {
  const clippings = [];
  content.split('==========').forEach(entry => {
    const lines = entry.trim().split('\n').filter(l => l.trim());
    if (lines.length >= 3) {
      const titleMatch = lines[0].trim().match(/^(.+?)\s*(?:\(([^)]+)\))?$/);
      const metaLine = lines[1].trim();
      const locMatch = metaLine.match(/(?:位置|Location|Loc\.?)\s*[:：]?\s*(\d+(?:-\d+)?)/i);
      const pageMatch = metaLine.match(/(?:ページ|Page|p\.?)\s*[:：]?\s*(\d+)/i);
      const dateMatch = metaLine.match(/(\d{4})[年\/\-](\d{1,2})[月\/\-](\d{1,2})/);
      if (titleMatch) {
        clippings.push({
          id: Date.now() + Math.random(),
          text: lines.slice(2).join(' ').trim(),
          book: titleMatch[1].trim(),
          author: titleMatch[2] ? titleMatch[2].trim() : null,
          page: pageMatch ? pageMatch[1] : null,
          location: locMatch ? locMatch[1] : null,
          highlightedAt: dateMatch ? `${dateMatch[1]} -${dateMatch[2].padStart(2, '0')} -${dateMatch[3].padStart(2, '0')} ` : null,
          category: null
        });
      }
    }
  });
  return clippings;
}

function updateHighlightsList() {
  highlightCount.textContent = `${highlights.length} 件のハイライト`;
  if (highlights.length === 0) {
    highlightsList.innerHTML = '<p style="text-align: center; padding: 2rem;">ハイライトがありません</p>';
    return;
  }

  highlightsList.innerHTML = highlights.map(h => {
    const metaParts = [];
    if (h.page) metaParts.push(`p.${h.page} `);
    if (h.location) metaParts.push(`Loc.${h.location} `);
    if (h.highlightedAt) metaParts.push(formatHighlightDate(h.highlightedAt));
    const metaStr = metaParts.length > 0 ? metaParts.join(' | ') : '';

    return `
  < div class="highlight-item" >
        <div class="highlight-item-content">
          <p class="highlight-item-text">${escapeHtml(h.text)}</p>
          <div class="highlight-item-details">
            <p class="highlight-item-book"><strong>${escapeHtml(h.book)}</strong></p>
            <p class="highlight-item-author">${escapeHtml(h.author || 'Unknown Author')}</p>
            ${metaStr ? `<p class="highlight-item-meta">${metaStr}</p>` : ''}
          </div>
        </div>
        <div class="highlight-item-actions">
          <button class="delete-btn" data-id="${h.id}" title="削除">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" width="18" height="18">
              <path d="M19 7L18.1327 19.1425C18.0579 20.1891 17.187 21 16.1378 21H7.86224C6.81296 21 5.94208 20.1891 5.86732 19.1425L5 7M10 11V17M14 11V17M15 7V4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4V7M4 7H20" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div >
  `;
  }).join('');

  highlightsList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (confirm('このハイライトを削除しますか？')) {
        highlights = highlights.filter(h => h.id !== parseFloat(btn.dataset.id));
        saveHighlights();
        displayRandomHighlights();
        updateHighlightsList();
      }
    });
  });
}

function handleClearAll() {
  if (confirm('すべて削除しますか？')) {
    highlights = []; saveHighlights(); displayRandomHighlights(); updateHighlightsList();
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}
