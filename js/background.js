/**
 * Highlight Zen - Background Service Worker
 * v2.4 - Daily auto-sync feature added
 */

// 定数
const SYNC_ALARM_NAME = 'dailyKindleSync';
const SYNC_INTERVAL_MINUTES = 60 * 24; // 24時間 = 1440分

// 拡張機能インストール時またはアップデート時にアラームを設定
chrome.runtime.onInstalled.addListener(() => {
  setupDailySyncAlarm();
  console.log('[Highlight Zen] 拡張機能がインストール/更新されました。毎日の自動同期を設定しました。');
});

// Service Worker起動時にもアラームを確認・設定
chrome.runtime.onStartup.addListener(() => {
  setupDailySyncAlarm();
});

// アラームを設定する関数
async function setupDailySyncAlarm() {
  const existingAlarm = await chrome.alarms.get(SYNC_ALARM_NAME);
  if (!existingAlarm) {
    // 最初の実行は1分後、その後は24時間ごと
    chrome.alarms.create(SYNC_ALARM_NAME, {
      delayInMinutes: 1,
      periodInMinutes: SYNC_INTERVAL_MINUTES
    });
    console.log('[Highlight Zen] 自動同期アラームを設定しました（24時間ごと）');
  }
}

// アラーム発火時の処理
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === SYNC_ALARM_NAME) {
    console.log('[Highlight Zen] 自動同期アラームが発火しました');
    await performAutoSync();
  }
});

// 自動同期を実行する関数
async function performAutoSync() {
  try {
    // 最終同期時刻を確認
    const data = await chrome.storage.local.get(['lastSyncTime']);
    const lastSync = data.lastSyncTime ? new Date(data.lastSyncTime) : null;
    const now = new Date();

    // 24時間以内に同期済みの場合はスキップ
    if (lastSync) {
      const hoursSinceLastSync = (now.getTime() - lastSync.getTime()) / (1000 * 60 * 60);
      if (hoursSinceLastSync < 23) {
        console.log(`[Highlight Zen] 最終同期から${hoursSinceLastSync.toFixed(1)}時間経過。24時間未満のためスキップ。`);
        return;
      }
    }

    console.log('[Highlight Zen] 自動同期を開始します...');

    // 同期を実行（コールバックなしで実行）
    await startSyncInternal();

    // 最終同期時刻を保存
    await chrome.storage.local.set({ lastSyncTime: now.toISOString() });
    console.log('[Highlight Zen] 自動同期が完了しました。');
  } catch (error) {
    console.error('[Highlight Zen] 自動同期エラー:', error);
  }
}

// 内部用の同期関数（コールバックなし）
async function startSyncInternal() {
  return new Promise(async (resolve) => {
    await startSync((response) => {
      resolve(response);
    });
  });
}

// メッセージリスナー（手動同期用）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'syncKindle') {
    // 手動同期時も最終同期時刻を更新
    startSync(async (response) => {
      if (response.success) {
        await chrome.storage.local.set({ lastSyncTime: new Date().toISOString() });
      }
      sendResponse(response);
    });
    return true;
  }
  if (request.action === 'getLastSyncTime') {
    chrome.storage.local.get(['lastSyncTime'], (data) => {
      sendResponse({ lastSyncTime: data.lastSyncTime || null });
    });
    return true;
  }
});

async function startSync(sendResponse) {
  try {
    const tabs = await chrome.tabs.query({ url: '*://read.amazon.co.jp/notebook*' });
    let targetTab;

    if (tabs.length > 0) {
      targetTab = tabs[0];
    } else {
      targetTab = await chrome.tabs.create({
        url: 'https://read.amazon.co.jp/notebook',
        active: false
      });
      await new Promise(resolve => {
        chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
          if (tabId === targetTab.id && info.status === 'complete') {
            chrome.tabs.onUpdated.removeListener(listener);
            resolve();
          }
        });
      });
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: targetTab.id, allFrames: true },
      func: scrapeKindleHighlightsV3
    });

    // 各フレームの結果を集計
    let allHighlights = [];
    let syncError = null;
    let foundContent = false;

    if (results && results.length > 0) {
      for (const res of results) {
        if (res.result) {
          if (res.result.highlights && res.result.highlights.length > 0) {
            allHighlights = [...allHighlights, ...res.result.highlights];
            foundContent = true;
          }
          if (res.result.error && !foundContent) {
            syncError = res.result.error;
          }
          if (res.result.foundBooks) {
            foundContent = true;
          }
        }
      }

      if (!foundContent && syncError) {
        sendResponse({ success: false, error: syncError });
        return;
      }

      if (allHighlights.length > 0 || foundContent) {
        chrome.storage.local.get(['highlights'], (data) => {
          const existingHighlights = data.highlights || [];
          const normalize = (str) => str.replace(/\s+/g, '').trim();

          // IDによる重複排除とテキスト内容による重複排除を併用
          const newHighlights = allHighlights.filter(nh => {
            return !existingHighlights.some(eh =>
              (normalize(eh.text) === normalize(nh.text) && eh.book === nh.book)
            );
          });

          const updatedHighlights = [...existingHighlights, ...newHighlights];
          chrome.storage.local.set({ highlights: updatedHighlights }, () => {
            sendResponse({
              success: true,
              count: newHighlights.length,
              total: updatedHighlights.length
            });
          });
        });
      } else {
        sendResponse({ success: false, error: '有効なハイライトが見つかりませんでした。Kindle Notebookのページが開かれているか確認してください。' });
      }
    } else {
      sendResponse({ success: false, error: 'スクリプトの実行に失敗しました' });
    }
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

async function scrapeKindleHighlightsV3() {
  const log = (msg) => console.log(`[Highlight Zen Sync] ${msg}`);
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const waitForElement = async (selector, timeout = 10000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el = document.querySelector(selector);
      if (el) return el;
      await wait(500);
    }
    return null;
  };

  try {
    log('同期処理を開始します...');

    // ログインページの判定
    if (document.querySelector('#ap_email') || document.querySelector('input[name="email"]')) {
      return { error: 'Amazonにログインしてください' };
    }

    // 書籍リストが表示されるのを待つ
    log('書籍リストを探しています...');
    const libraryContainer = await waitForElement('#kp-notebook-library') ||
      await waitForElement('.kp-notebook-library-each-book') ||
      await waitForElement('[id*="notebook-library"]');

    if (!libraryContainer) {
      log('書籍リストが見つかりませんでした。このフレームにはコンテンツがありません。');
      return { highlights: [], foundBooks: false };
    }

    // 書籍要素を取得（複数のセレクタを試行）
    let books = document.querySelectorAll('.kp-notebook-library-each-book');
    if (books.length === 0) {
      books = document.querySelectorAll('[class*="notebook-library-each-book"]');
    }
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

    for (let i = 0; i < Math.min(books.length, 10); i++) {
      // 毎回要素を取得し直す（DOMの更新対策）
      const currentBooks = document.querySelectorAll('.kp-notebook-library-each-book');
      const book = currentBooks[i];
      if (!book) continue;

      // タイトル取得（複数の方法を試行）
      const titleText = book.querySelector('h2')?.textContent?.trim() ||
        book.querySelector('[class*="title"]')?.textContent?.trim() ||
        book.textContent?.trim().substring(0, 50) ||
        'Unknown';
      log(`[${i + 1}/${Math.min(books.length, 10)}] "${titleText}" を取得中...`);

      // クリック前の状態を記録
      const getAnnotationCount = () => document.querySelectorAll('#kp-notebook-annotations .kp-notebook-highlight, #kp-notebook-annotations [id="highlight"]').length;
      const prevCount = getAnnotationCount();

      // スクロールしてクリック
      book.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await wait(300);

      // クリックできる要素を探す
      const clickTarget = book.querySelector('a') || book;
      clickTarget.click();

      // コンテンツの読み込みを待つ
      let loaded = false;
      for (let attempt = 0; attempt < 15; attempt++) {
        await wait(800);

        // ハイライトが表示されたか確認
        const highlights = document.querySelectorAll('#kp-notebook-annotations .kp-notebook-highlight, .kp-notebook-highlight');
        if (highlights.length > 0) {
          loaded = true;
          break;
        }

        // 「ハイライトなし」の表示がある場合もロード完了
        const noHighlights = document.querySelector('#kp-notebook-annotations-asin');
        if (noHighlights) {
          loaded = true;
          break;
        }
      }

      if (!loaded) {
        log(`  -> 警告: "${titleText}" のコンテンツ読み込みがタイムアウトしました。次へ進みます。`);
        continue;
      }

      // メタデータ抽出（タイトル）
      const currentBookTitle =
        document.querySelector('#kp-notebook-annotations h3.kp-notebook-metadata')?.textContent?.trim() ||
        document.querySelector('#annotation-section h3')?.textContent?.trim() ||
        titleText;

      // 著者名抽出
      let currentAuthor =
        document.querySelector('#kp-notebook-annotations p.kp-notebook-metadata')?.textContent?.trim() ||
        document.querySelector('#annotation-section p.a-color-secondary')?.textContent?.trim() ||
        book.querySelector('p')?.textContent?.trim();

      currentAuthor = currentAuthor?.replace(/^(?:By|著者|by)[:：\s]*/i, '').trim() || 'Unknown Author';

      // ハイライト要素を取得（複数のセレクタを試行）
      let highlightElements = document.querySelectorAll('#kp-notebook-annotations .kp-notebook-highlight');
      if (highlightElements.length === 0) {
        highlightElements = document.querySelectorAll('.kp-notebook-highlight');
      }
      if (highlightElements.length === 0) {
        highlightElements = document.querySelectorAll('[id="highlight"]');
      }

      log(`  -> ${highlightElements.length}件のハイライトを検出`);

      highlightElements.forEach((highlightEl) => {
        // テキストを取得（#highlight内のspanまたは直接のテキスト）
        const textEl = highlightEl.querySelector('#highlight') || highlightEl.querySelector('span') || highlightEl;
        const text = textEl?.textContent?.trim();
        if (!text) return;

        const dedupKey = `${currentBookTitle}|${text}`;
        if (seenTexts.has(dedupKey)) return;
        seenTexts.add(dedupKey);

        // 親コンテナからメタデータを取得
        const container = highlightEl.closest('.a-fixed-left-grid') || highlightEl.closest('[class*="annotation"]') || highlightEl.parentElement;
        const metaEl = container?.querySelector('.kp-notebook-metadata, [class*="metadata"]');
        const metaText = metaEl?.textContent?.trim() || '';

        const locMatch = metaText.match(/(?:位置|Location|Loc\.?)\s*[:：]?\s*(\d+(?:-\d+)?)/i);
        const pageMatch = metaText.match(/(?:ページ|Page|p\.?)\s*[:：]?\s*(\d+)/i);
        const dateMatch = metaText.match(/(\d{4})[年\/\-](\d{1,2})[月\/\-](\d{1,2})/);
        const highlightedAt = dateMatch ?
          `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}` :
          null;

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

