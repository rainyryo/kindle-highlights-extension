// Advanced Service Worker for Kindle Highlights Extension
// より高度なハイライト取得とエラーハンドリング機能を含む

const STORAGE_KEYS = {
  HIGHLIGHTS: 'kindle_highlights',
  LAST_SYNC: 'last_sync_time',
  SETTINGS: 'user_settings',
  SYNC_STATUS: 'sync_status'
};

const DEFAULT_SETTINGS = {
  showBookCover: true,
  randomizeDaily: true,
  syncInterval: 24 * 60 // 24時間（分単位）
};

const AMAZON_URLS = {
  NOTEBOOK: 'https://read.amazon.co.jp/notebook',
  PRODUCT_BASE: 'https://www.amazon.co.jp/dp/',
  IMAGE_CDN: 'https://m.media-amazon.com/'
};

// 初期化
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Kindle Highlights Extension installed');
    initializeStorage();
    chrome.tabs.create({ url: 'newtab.html' });
  } else if (details.reason === 'update') {
    console.log('Kindle Highlights Extension updated');
  }
});

function initializeStorage() {
  chrome.storage.local.get([STORAGE_KEYS.SETTINGS], (result) => {
    if (!result[STORAGE_KEYS.SETTINGS]) {
      chrome.storage.local.set({
        [STORAGE_KEYS.SETTINGS]: DEFAULT_SETTINGS
      });
    }
  });
}

// メッセージリスナー
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const handlers = {
    'getHighlights': () => getHighlights(),
    'syncHighlights': () => syncHighlightsFromAmazon(),
    'getRandomHighlight': () => getRandomHighlight(),
    'getHighlightByIndex': () => getHighlightByIndex(request.index),
    'saveSettings': () => saveSettings(request.settings),
    'getSettings': () => getSettings(),
    'clearAllData': () => clearAllData(),
    'exportData': () => exportData(),
    'getDataStats': () => getDataStats(),
    'getSyncStatus': () => getSyncStatus()
  };

  const handler = handlers[request.action];
  if (handler) {
    handler().then(sendResponse);
    return true;
  }
});

// Kindleハイライトの取得
async function getHighlights() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.HIGHLIGHTS], (result) => {
      resolve(result[STORAGE_KEYS.HIGHLIGHTS] || []);
    });
  });
}

// Amazonからハイライトを同期
async function syncHighlightsFromAmazon() {
  try {
    updateSyncStatus('syncing', 'ハイライトを同期中...');

    // Kindleノートブックページにアクセス
    const response = await fetch(AMAZON_URLS.NOTEBOOK, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Amazonアカウントにログインしてください');
      }
      throw new Error(`HTTPエラー: ${response.status}`);
    }

    const html = await response.text();
    const highlights = parseHighlightsFromHTML(html);

    if (highlights.length === 0) {
      updateSyncStatus('success', 'ハイライトが見つかりませんでした');
      return {
        success: true,
        count: 0,
        message: 'ハイライトが見つかりませんでした',
        timestamp: new Date().toISOString()
      };
    }

    // 書影URLを取得
    const highlightsWithCovers = await enrichHighlightsWithCoverImages(highlights);

    // ストレージに保存
    await saveHighlights(highlightsWithCovers);

    updateSyncStatus('success', `${highlightsWithCovers.length}個のハイライトを同期しました`);

    return {
      success: true,
      count: highlightsWithCovers.length,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('Sync error:', error);
    updateSyncStatus('error', error.message);
    return {
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

// HTMLからハイライトをパース
function parseHighlightsFromHTML(html) {
  const highlights = [];

  try {
    // DOMParserを使用してHTMLをパース
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Kindleノートブックの構造に基づいてパース
    // 実際のHTML構造に合わせて調整が必要
    
    // パターン1: data属性を使用した構造
    const bookSections = doc.querySelectorAll('[data-book-id], .book-item, .notebook-book');
    
    bookSections.forEach((bookEl) => {
      try {
        const bookTitle = extractText(bookEl, '[data-book-title], .book-title, h2');
        const bookAuthor = extractText(bookEl, '[data-book-author], .book-author, .author');
        const bookAsin = bookEl.getAttribute('data-book-id') || 
                        bookEl.getAttribute('data-asin') || 
                        extractASINFromURL(bookEl);

        const highlightElements = bookEl.querySelectorAll('[data-highlight], .highlight, .clipping');

        highlightElements.forEach((highlightEl) => {
          try {
            const highlightText = highlightEl.getAttribute('data-highlight') || 
                                 highlightEl.textContent || '';
            const highlightNote = highlightEl.querySelector('[data-note], .note')?.textContent || '';

            if (highlightText.trim()) {
              highlights.push({
                id: generateId(),
                bookTitle: bookTitle || 'Unknown',
                bookAuthor: bookAuthor || 'Unknown',
                bookAsin: bookAsin || '',
                highlightText: highlightText.trim(),
                highlightNote: highlightNote.trim(),
                coverUrl: null,
                dateAdded: new Date().toISOString(),
                color: 'yellow'
              });
            }
          } catch (e) {
            console.warn('Error parsing highlight:', e);
          }
        });
      } catch (e) {
        console.warn('Error parsing book section:', e);
      }
    });

    // パターン2: テキストベースのパース（フォールバック）
    if (highlights.length === 0) {
      highlights.push(...parseHighlightsFromText(html));
    }

    return highlights;
  } catch (error) {
    console.error('Parse error:', error);
    return [];
  }
}

// テキストベースのハイライトパース（フォールバック）
function parseHighlightsFromText(html) {
  const highlights = [];
  
  // 簡単なテキストパターンマッチング
  // 実装は実際のAmazonページ構造に合わせて調整
  
  return highlights;
}

// テキストを抽出するヘルパー関数
function extractText(element, selector) {
  const el = element.querySelector(selector);
  return el ? el.textContent.trim() : '';
}

// URLからASINを抽出
function extractASINFromURL(element) {
  const link = element.querySelector('a[href*="/dp/"]');
  if (link) {
    const match = link.href.match(/\/dp\/([A-Z0-9]+)/);
    return match ? match[1] : '';
  }
  return '';
}

// 書影URLを取得してハイライトを充実させる
async function enrichHighlightsWithCoverImages(highlights) {
  const enriched = [];
  const batchSize = 3; // 同時リクエスト数を制限

  for (let i = 0; i < highlights.length; i += batchSize) {
    const batch = highlights.slice(i, i + batchSize);
    
    const promises = batch.map(async (highlight) => {
      try {
        const coverUrl = await fetchBookCoverUrl(highlight.bookAsin, highlight.bookTitle);
        highlight.coverUrl = coverUrl;
      } catch (error) {
        console.warn(`Failed to fetch cover for ${highlight.bookTitle}:`, error);
      }
      return highlight;
    });

    const results = await Promise.all(promises);
    enriched.push(...results);
  }

  return enriched;
}

// 書影URLを取得
async function fetchBookCoverUrl(asin, bookTitle) {
  if (!asin || asin === 'unknown' || asin === '') {
    return null;
  }

  try {
    const url = `${AMAZON_URLS.PRODUCT_BASE}${asin}`;
    const response = await fetch(url, {
      credentials: 'include',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return null;
    }

    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // 複数のセレクタを試す
    const selectors = [
      'img[alt*="画像"]',
      'img[data-a-dynamic-image]',
      'img.a-dynamic-image',
      'img[alt*="book"]',
      'img[src*="images-na.ssl-images-amazon.com"]'
    ];

    for (const selector of selectors) {
      const coverImg = doc.querySelector(selector);
      if (coverImg) {
        const src = coverImg.src || coverImg.getAttribute('data-a-dynamic-image');
        if (src && isValidImageUrl(src)) {
          return src;
        }
      }
    }

    return null;
  } catch (error) {
    console.error('Error fetching book cover:', error);
    return null;
  }
}

// 画像URLが有効かチェック
function isValidImageUrl(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

// ハイライトを保存
async function saveHighlights(highlights) {
  return new Promise((resolve) => {
    chrome.storage.local.set({
      [STORAGE_KEYS.HIGHLIGHTS]: highlights,
      [STORAGE_KEYS.LAST_SYNC]: new Date().toISOString()
    }, resolve);
  });
}

// ランダムなハイライトを取得
async function getRandomHighlight() {
  const highlights = await getHighlights();

  if (highlights.length === 0) {
    return null;
  }

  // 毎日同じハイライトを表示するためのシード
  const today = new Date().toDateString();
  const seed = hashCode(today) % highlights.length;

  return {
    highlight: highlights[seed],
    index: seed,
    total: highlights.length
  };
}

// インデックスでハイライトを取得
async function getHighlightByIndex(index) {
  const highlights = await getHighlights();

  if (index < 0 || index >= highlights.length) {
    return null;
  }

  return {
    highlight: highlights[index],
    index: index,
    total: highlights.length
  };
}

// 設定を保存
async function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.local.set({
      [STORAGE_KEYS.SETTINGS]: settings
    }, resolve);
  });
}

// 設定を取得
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.SETTINGS], (result) => {
      resolve(result[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS);
    });
  });
}

// すべてのデータを削除
async function clearAllData() {
  return new Promise((resolve) => {
    chrome.storage.local.clear(resolve);
  });
}

// データをエクスポート
async function exportData() {
  const highlights = await getHighlights();
  const settings = await getSettings();

  return {
    highlights,
    settings,
    exportDate: new Date().toISOString(),
    version: '1.0.0'
  };
}

// データ統計を取得
async function getDataStats() {
  const highlights = await getHighlights();
  const books = new Set(highlights.map(h => h.bookTitle));

  return {
    bookCount: books.size,
    highlightCount: highlights.length,
    lastSync: await getLastSyncTime()
  };
}

// 最後の同期時刻を取得
async function getLastSyncTime() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.LAST_SYNC], (result) => {
      resolve(result[STORAGE_KEYS.LAST_SYNC] || null);
    });
  });
}

// 同期ステータスを取得
async function getSyncStatus() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.SYNC_STATUS], (result) => {
      resolve(result[STORAGE_KEYS.SYNC_STATUS] || { status: 'idle', message: '' });
    });
  });
}

// 同期ステータスを更新
function updateSyncStatus(status, message) {
  chrome.storage.local.set({
    [STORAGE_KEYS.SYNC_STATUS]: {
      status,
      message,
      timestamp: new Date().toISOString()
    }
  });
}

// ユーティリティ関数
function generateId() {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

// 定期的な同期スケジューリング（オプション）
chrome.alarms.create('syncHighlights', {
  periodInMinutes: DEFAULT_SETTINGS.syncInterval
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'syncHighlights') {
    console.log('Automatic sync triggered');
    syncHighlightsFromAmazon();
  }
});

