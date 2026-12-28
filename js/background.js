/**
 * Highlight Zen - Background Service Worker
 * v2.2.0 - Reliable Amazon sync (full library, race-safe, tab cleanup)
 */

importScripts(
  'lib/highlights.js',
  'lib/sync-helpers.js'
);

const SYNC_ALARM_NAME = 'dailyKindleSync';
const SYNC_INTERVAL_MINUTES = 60 * 24; // 24 hours
const NOTEBOOK_URL = 'https://read.amazon.co.jp/notebook';
const NOTEBOOK_QUERY = '*://read.amazon.co.jp/notebook*';

chrome.runtime.onInstalled.addListener(() => {
  setupDailySyncAlarm();
  console.log('[Highlight Zen] Installed/updated — daily auto-sync armed.');
});

chrome.runtime.onStartup.addListener(() => {
  setupDailySyncAlarm();
});

async function setupDailySyncAlarm() {
  const existingAlarm = await chrome.alarms.get(SYNC_ALARM_NAME);
  if (!existingAlarm) {
    chrome.alarms.create(SYNC_ALARM_NAME, {
      delayInMinutes: 1,
      periodInMinutes: SYNC_INTERVAL_MINUTES
    });
    console.log('[Highlight Zen] Auto-sync alarm set (every 24h)');
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === SYNC_ALARM_NAME) {
    console.log('[Highlight Zen] Auto-sync alarm fired');
    await performAutoSync();
  }
});

async function performAutoSync() {
  try {
    const data = await chrome.storage.local.get(['lastSyncTime']);
    const now = new Date();

    if (HighlightZenSyncHelpers.shouldSkipAutoSync(data.lastSyncTime, now)) {
      const hours = HighlightZenSyncHelpers.hoursSince(data.lastSyncTime, now);
      console.log(
        `[Highlight Zen] Last sync ${hours.toFixed(1)}h ago — skipping (<23h).`
      );
      return;
    }

    console.log('[Highlight Zen] Starting auto-sync...');
    const response = await startSyncInternal();
    const statusUpdate = HighlightZenSyncHelpers.buildSyncStatusUpdate(response, now);
    await chrome.storage.local.set(statusUpdate);

    if (response && response.success) {
      console.log('[Highlight Zen] Auto-sync completed successfully.');
    } else {
      console.warn('[Highlight Zen] Auto-sync failed:', statusUpdate.lastSyncError);
    }
  } catch (error) {
    console.error('[Highlight Zen] Auto-sync error:', error);
    await chrome.storage.local.set({
      lastSyncStatus: 'error',
      lastSyncError: error.message || String(error)
    });
  }
}

async function startSyncInternal() {
  return new Promise((resolve) => {
    startSync((response) => resolve(response));
  });
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'syncKindle') {
    startSync(async (response) => {
      const statusUpdate = HighlightZenSyncHelpers.buildSyncStatusUpdate(
        response,
        new Date()
      );
      await chrome.storage.local.set(statusUpdate);
      sendResponse(response);
    });
    return true;
  }
  if (request.action === 'getLastSyncTime') {
    chrome.storage.local.get(
      ['lastSyncTime', 'lastSyncStatus', 'lastSyncError'],
      (data) => {
        sendResponse({
          lastSyncTime: data.lastSyncTime || null,
          lastSyncStatus: data.lastSyncStatus || null,
          lastSyncError: data.lastSyncError || null
        });
      }
    );
    return true;
  }
});

async function startSync(sendResponse) {
  let createdTabId = null;
  let showLoginToUser = false;

  try {
    const tabs = await chrome.tabs.query({ url: NOTEBOOK_QUERY });
    let targetTab;

    if (tabs.length > 0) {
      targetTab = tabs[0];
    } else {
      targetTab = await chrome.tabs.create({
        url: NOTEBOOK_URL,
        active: false
      });
      createdTabId = targetTab.id;
      await waitForTabComplete(targetTab.id);
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: targetTab.id, allFrames: true },
      func: scrapeKindleHighlightsV4
    });

    let allHighlights = [];
    let syncError = null;
    let foundContent = false;
    let needsLogin = false;

    if (results && results.length > 0) {
      for (const res of results) {
        if (!res.result) continue;
        if (res.result.needsLogin) {
          needsLogin = true;
          syncError = res.result.error || 'Amazonにログインしてください';
        }
        if (res.result.highlights && res.result.highlights.length > 0) {
          allHighlights = allHighlights.concat(res.result.highlights);
          foundContent = true;
        }
        if (res.result.error && !foundContent) {
          syncError = res.result.error;
        }
        if (res.result.foundBooks) {
          foundContent = true;
        }
      }

      if (needsLogin && !foundContent) {
        showLoginToUser = true;
        try {
          await chrome.tabs.update(targetTab.id, { active: true });
        } catch (_) {
          /* ignore */
        }
        sendResponse({ success: false, error: syncError, needsLogin: true });
        return;
      }

      if (!foundContent && syncError) {
        sendResponse({ success: false, error: syncError });
        return;
      }

      if (allHighlights.length > 0 || foundContent) {
        const data = await chrome.storage.local.get(['highlights']);
        const existingHighlights = data.highlights || [];
        const merged = HighlightZenHighlights.mergeHighlights(
          existingHighlights,
          allHighlights
        );
        await chrome.storage.local.set({ highlights: merged.highlights });
        sendResponse({
          success: true,
          count: merged.addedCount,
          total: merged.total
        });
        return;
      }

      sendResponse({
        success: false,
        error:
          '有効なハイライトが見つかりませんでした。Kindle Notebookのページが開かれているか確認してください。'
      });
      return;
    }

    sendResponse({ success: false, error: 'スクリプトの実行に失敗しました' });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  } finally {
    if (createdTabId != null && !showLoginToUser) {
      try {
        await chrome.tabs.remove(createdTabId);
      } catch (err) {
        console.warn('[Highlight Zen] Failed to close sync tab:', err);
      }
    }
  }
}

function waitForTabComplete(tabId) {
  return new Promise((resolve) => {
    const listener = (updatedTabId, info) => {
      if (updatedTabId === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

/**
 * Injected into the Kindle Notebook page.
 * Must remain self-contained (no closure over extension globals).
 */
async function scrapeKindleHighlightsV4() {
  const log = (msg) => console.log(`[Highlight Zen Sync] ${msg}`);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const MAX_LIBRARY_SCROLL_ROUNDS = 80;
  const STABLE_ROUNDS_REQUIRED = 3;

  const waitForElement = async (selector, timeout = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el = document.querySelector(selector);
      if (el) return el;
      await wait(500);
    }
    return null;
  };

  const normalize = (str) => String(str || '').replace(/\s+/g, '').trim();

  const getBookElements = () => {
    let books = document.querySelectorAll('.kp-notebook-library-each-book');
    if (books.length === 0) {
      books = document.querySelectorAll('[class*="notebook-library-each-book"]');
    }
    return books;
  };

  const getAnnotationCount = () =>
    document.querySelectorAll(
      '#kp-notebook-annotations .kp-notebook-highlight, #kp-notebook-annotations [id="highlight"]'
    ).length;

  const getActiveAsin = () => {
    const el = document.querySelector('#kp-notebook-annotations-asin');
    if (!el) return null;
    return (el.value || el.textContent || '').trim() || null;
  };

  const getPanelTitle = () =>
    document
      .querySelector('#kp-notebook-annotations h3.kp-notebook-metadata')
      ?.textContent?.trim() ||
    document.querySelector('#annotation-section h3')?.textContent?.trim() ||
    null;

  const hasBookPanelSwitched = (expectedAsin, expectedTitle) => {
    const activeAsin = getActiveAsin();
    const panelTitle = getPanelTitle();
    const asinOk =
      expectedAsin && activeAsin && String(expectedAsin) === String(activeAsin);
    const titleOk =
      expectedTitle &&
      panelTitle &&
      (normalize(expectedTitle) === normalize(panelTitle) ||
        normalize(panelTitle).includes(normalize(expectedTitle)) ||
        normalize(expectedTitle).includes(normalize(panelTitle)));
    return !!(asinOk || titleOk);
  };

  const scrollLibraryToLoadAll = async () => {
    const library =
      document.querySelector('#kp-notebook-library') ||
      document.querySelector('[id*="notebook-library"]');

    let prevCount = 0;
    let stableRounds = 0;

    for (let round = 0; round < MAX_LIBRARY_SCROLL_ROUNDS; round++) {
      const books = getBookElements();
      const count = books.length;

      if (count > prevCount) {
        prevCount = count;
        stableRounds = 0;
      } else {
        stableRounds += 1;
        if (stableRounds >= STABLE_ROUNDS_REQUIRED && count > 0) break;
      }

      const last = books[books.length - 1];
      if (last) {
        last.scrollIntoView({ block: 'end', behavior: 'auto' });
      }
      if (library) {
        library.scrollTop = library.scrollHeight;
      }
      await wait(450);
    }

    return getBookElements();
  };

  try {
    log('同期処理を開始します...');

    if (
      document.querySelector('#ap_email') ||
      document.querySelector('input[name="email"]')
    ) {
      return {
        error: 'Amazonにログインしてください',
        needsLogin: true,
        foundBooks: false
      };
    }

    log('書籍リストを探しています...');
    const libraryContainer =
      (await waitForElement('#kp-notebook-library')) ||
      (await waitForElement('.kp-notebook-library-each-book')) ||
      (await waitForElement('[id*="notebook-library"]'));

    if (!libraryContainer) {
      log('書籍リストが見つかりませんでした。このフレームにはコンテンツがありません。');
      return { highlights: [], foundBooks: false };
    }

    log('ライブラリをスクロールして全冊を読み込みます...');
    let books = await scrollLibraryToLoadAll();

    if (books.length === 0) {
      books = document.querySelectorAll('[id*="library"] a[href*="asin"]');
    }

    if (books.length === 0) {
      log('本が見つかりませんでした。');
      return { highlights: [], foundBooks: false };
    }

    log(`${books.length}冊の本を見つけました（フレーム: ${window.location.href}）`);
    const allHighlights = [];
    const seenTexts = new Set();

    for (let i = 0; i < books.length; i++) {
      const currentBooks = getBookElements();
      const book = currentBooks[i];
      if (!book) continue;

      const titleText =
        book.querySelector('h2')?.textContent?.trim() ||
        book.querySelector('[class*="title"]')?.textContent?.trim() ||
        book.textContent?.trim().substring(0, 50) ||
        'Unknown';

      const bookAsin =
        book.id ||
        book.getAttribute('data-asin') ||
        book.querySelector('[id]')?.id ||
        null;

      log(`[${i + 1}/${books.length}] "${titleText}" を取得中...`);

      const prevCount = getAnnotationCount();

      book.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await wait(300);

      const clickTarget = book.querySelector('a') || book;
      clickTarget.click();

      let switched = false;
      for (let attempt = 0; attempt < 20; attempt++) {
        await wait(500);
        if (hasBookPanelSwitched(bookAsin, titleText)) {
          // Brief settle so highlights for the new book can render
          await wait(400);
          switched = true;
          break;
        }
      }

      if (!switched) {
        // Fallback: accept panel if annotation count changed after click
        const countNow = getAnnotationCount();
        const panelTitle = getPanelTitle();
        if (
          (typeof prevCount === 'number' && countNow !== prevCount) ||
          (panelTitle && normalize(panelTitle).includes(normalize(titleText).slice(0, 12)))
        ) {
          switched = true;
          await wait(300);
        }
      }

      if (!switched) {
        log(`  -> 警告: "${titleText}" への切替を確認できませんでした。次へ進みます。`);
        continue;
      }

      const currentBookTitle =
        getPanelTitle() || titleText;

      let currentAuthor =
        document
          .querySelector('#kp-notebook-annotations p.kp-notebook-metadata')
          ?.textContent?.trim() ||
        document
          .querySelector('#annotation-section p.a-color-secondary')
          ?.textContent?.trim() ||
        book.querySelector('p')?.textContent?.trim();

      currentAuthor =
        currentAuthor?.replace(/^(?:By|著者|by)[:：\s]*/i, '').trim() ||
        'Unknown Author';

      let highlightElements = document.querySelectorAll(
        '#kp-notebook-annotations .kp-notebook-highlight'
      );
      if (highlightElements.length === 0) {
        highlightElements = document.querySelectorAll('.kp-notebook-highlight');
      }
      if (highlightElements.length === 0) {
        highlightElements = document.querySelectorAll('[id="highlight"]');
      }

      log(`  -> ${highlightElements.length}件のハイライトを検出`);

      highlightElements.forEach((highlightEl) => {
        const textEl =
          highlightEl.querySelector('#highlight') ||
          highlightEl.querySelector('span') ||
          highlightEl;
        const text = textEl?.textContent?.trim();
        if (!text) return;

        const dedupKey = `${currentBookTitle}|${text}`;
        if (seenTexts.has(dedupKey)) return;
        seenTexts.add(dedupKey);

        const container =
          highlightEl.closest('.a-fixed-left-grid') ||
          highlightEl.closest('[class*="annotation"]') ||
          highlightEl.parentElement;
        const metaEl = container?.querySelector(
          '.kp-notebook-metadata, [class*="metadata"]'
        );
        const metaText = metaEl?.textContent?.trim() || '';

        const locMatch = metaText.match(
          /(?:位置(?:\s*No\.?)?|Location|Loc\.?)\s*[:：]?\s*(\d+(?:-\d+)?)/i
        );
        const pageMatch = metaText.match(
          /(?:ページ|Page)\s*[:：]?\s*(\d+)/i
        );
        const dateMatch = metaText.match(
          /(\d{4})[年\/\-](\d{1,2})[月\/\-](\d{1,2})/
        );
        const highlightedAt = dateMatch
          ? `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`
          : null;

        allHighlights.push({
          id: Date.now() + Math.random(),
          text,
          book: currentBookTitle || 'Unknown Book',
          author: currentAuthor,
          page: pageMatch ? pageMatch[1] : null,
          location: locMatch ? locMatch[1] : null,
          highlightedAt,
          category: null
        });
      });
    }

    log(`同期完了: 合計 ${allHighlights.length} 件のハイライトを取得しました`);
    return { highlights: allHighlights, foundBooks: true };
  } catch (e) {
    log(`エラー発生: ${e.message}`);
    console.error(e);
    return { error: e.message, foundBooks: true };
  }
}
