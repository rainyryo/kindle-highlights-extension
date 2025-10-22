// New Tab Page Script

// グローバル変数
let currentHighlightIndex = 0;
let totalHighlights = 0;
let allHighlights = [];
let userSettings = {};

// DOM要素
const highlightCard = document.getElementById('highlightCard');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const progressText = document.getElementById('progressText');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const syncBtn = document.getElementById('syncBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const showBookCoverCheckbox = document.getElementById('showBookCover');
const randomizeDailyCheckbox = document.getElementById('randomizeDaily');
const bookCountEl = document.getElementById('bookCount');
const highlightCountEl = document.getElementById('highlightCount');
const syncStatus = document.getElementById('syncStatus');

// 初期化
document.addEventListener('DOMContentLoaded', () => {
  initializeExtension();
});

async function initializeExtension() {
  try {
    // ユーザー設定を取得
    userSettings = await chrome.runtime.sendMessage({ action: 'getSettings' });

    // ハイライトを取得
    allHighlights = await chrome.runtime.sendMessage({ action: 'getHighlights' });
    totalHighlights = allHighlights.length;

    // データ統計を表示
    const stats = await chrome.runtime.sendMessage({ action: 'getDataStats' });
    updateDataStats(stats);

    // ハイライトを表示
    if (totalHighlights > 0) {
      // ランダムに表示するか、最初のハイライトを表示するか
      if (userSettings.randomizeDaily) {
        const randomHighlight = await chrome.runtime.sendMessage({ action: 'getRandomHighlight' });
        currentHighlightIndex = randomHighlight.index;
      } else {
        currentHighlightIndex = 0;
      }
      displayHighlight(currentHighlightIndex);
    } else {
      displayEmptyState();
    }

    // イベントリスナーを設定
    setupEventListeners();

    // 設定を反映
    showBookCoverCheckbox.checked = userSettings.showBookCover;
    randomizeDailyCheckbox.checked = userSettings.randomizeDaily;
  } catch (error) {
    console.error('Initialization error:', error);
    displayError('初期化に失敗しました');
  }
}

function setupEventListeners() {
  prevBtn.addEventListener('click', showPreviousHighlight);
  nextBtn.addEventListener('click', showNextHighlight);
  settingsBtn.addEventListener('click', openSettings);
  closeModalBtn.addEventListener('click', closeSettings);
  syncBtn.addEventListener('click', syncHighlights);
  exportBtn.addEventListener('click', exportData);
  clearBtn.addEventListener('click', clearAllData);
  showBookCoverCheckbox.addEventListener('change', saveSettings);
  randomizeDailyCheckbox.addEventListener('change', saveSettings);

  // モーダルの外側をクリックして閉じる
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
      closeSettings();
    }
  });

  // キーボードショートカット
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      showPreviousHighlight();
    } else if (e.key === 'ArrowRight') {
      showNextHighlight();
    } else if (e.key === 'Escape') {
      closeSettings();
    }
  });
}

function displayHighlight(index) {
  if (index < 0 || index >= totalHighlights) {
    return;
  }

  currentHighlightIndex = index;
  const highlight = allHighlights[index];

  const cardHTML = `
    <div class="card-content">
      ${userSettings.showBookCover ? `
        <div class="book-cover ${!highlight.coverUrl ? 'no-image' : ''}">
          ${highlight.coverUrl ? `<img src="${escapeHtml(highlight.coverUrl)}" alt="${escapeHtml(highlight.bookTitle)}">` : '📖'}
        </div>
      ` : ''}
      <div class="highlight-content">
        <div class="book-info">
          <div class="book-title">${escapeHtml(highlight.bookTitle)}</div>
          <div class="book-author">著者: ${escapeHtml(highlight.bookAuthor)}</div>
        </div>
        <div class="highlight-text">
          "${escapeHtml(highlight.highlightText)}"
          ${highlight.highlightNote ? `<div class="highlight-note">メモ: ${escapeHtml(highlight.highlightNote)}</div>` : ''}
        </div>
      </div>
    </div>
  `;

  highlightCard.innerHTML = cardHTML;
  updateProgressIndicator();
  updateNavigationButtons();

  // アニメーション
  highlightCard.style.animation = 'none';
  setTimeout(() => {
    highlightCard.style.animation = 'fadeIn 0.5s ease';
  }, 10);
}

function displayEmptyState() {
  const emptyHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">📚</div>
      <h2>ハイライトがありません</h2>
      <p>Kindleのハイライトを同期して、読書の記憶を呼び戻しましょう。</p>
      <button class="btn btn-primary" onclick="openSettings()">設定で同期を開始</button>
    </div>
  `;

  highlightCard.innerHTML = emptyHTML;
  prevBtn.disabled = true;
  nextBtn.disabled = true;
}

function displayError(message) {
  const errorHTML = `
    <div class="empty-state">
      <div class="empty-state-icon">⚠️</div>
      <h2>エラーが発生しました</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;

  highlightCard.innerHTML = errorHTML;
}

function showPreviousHighlight() {
  if (currentHighlightIndex > 0) {
    displayHighlight(currentHighlightIndex - 1);
  }
}

function showNextHighlight() {
  if (currentHighlightIndex < totalHighlights - 1) {
    displayHighlight(currentHighlightIndex + 1);
  }
}

function updateProgressIndicator() {
  progressText.textContent = `${currentHighlightIndex + 1} / ${totalHighlights}`;
}

function updateNavigationButtons() {
  prevBtn.disabled = currentHighlightIndex === 0;
  nextBtn.disabled = currentHighlightIndex === totalHighlights - 1;
}

function updateDataStats(stats) {
  bookCountEl.textContent = stats.bookCount;
  highlightCountEl.textContent = stats.highlightCount;
}

function openSettings() {
  settingsModal.classList.add('active');
}

function closeSettings() {
  settingsModal.classList.remove('active');
}

async function syncHighlights() {
  try {
    syncBtn.disabled = true;
    showSyncStatus('同期中...', 'loading');

    const result = await chrome.runtime.sendMessage({ action: 'syncHighlights' });

    if (result.success) {
      showSyncStatus(`✓ ${result.count}個のハイライトを同期しました`, 'success');
      
      // 1秒後に再初期化
      setTimeout(() => {
        initializeExtension();
      }, 1000);
    } else {
      showSyncStatus(`✗ 同期に失敗しました: ${result.error}`, 'error');
    }
  } catch (error) {
    console.error('Sync error:', error);
    showSyncStatus(`✗ エラーが発生しました: ${error.message}`, 'error');
  } finally {
    syncBtn.disabled = false;
  }
}

async function exportData() {
  try {
    const data = await chrome.runtime.sendMessage({ action: 'exportData' });
    
    // JSONファイルとしてダウンロード
    const dataStr = JSON.stringify(data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kindle-highlights-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);

    showSyncStatus('✓ データをエクスポートしました', 'success');
  } catch (error) {
    console.error('Export error:', error);
    showSyncStatus(`✗ エクスポートに失敗しました: ${error.message}`, 'error');
  }
}

async function clearAllData() {
  if (!confirm('すべてのハイライトデータを削除してもよろしいですか？この操作は取り消せません。')) {
    return;
  }

  try {
    await chrome.runtime.sendMessage({ action: 'clearAllData' });
    showSyncStatus('✓ すべてのデータを削除しました', 'success');

    // 1秒後に再初期化
    setTimeout(() => {
      initializeExtension();
    }, 1000);
  } catch (error) {
    console.error('Clear error:', error);
    showSyncStatus(`✗ 削除に失敗しました: ${error.message}`, 'error');
  }
}

async function saveSettings() {
  try {
    const newSettings = {
      showBookCover: showBookCoverCheckbox.checked,
      randomizeDaily: randomizeDailyCheckbox.checked
    };

    await chrome.runtime.sendMessage({
      action: 'saveSettings',
      settings: newSettings
    });

    userSettings = newSettings;

    // 設定変更後、ハイライト表示を更新
    if (totalHighlights > 0) {
      displayHighlight(currentHighlightIndex);
    }

    showSyncStatus('✓ 設定を保存しました', 'success');
    setTimeout(() => {
      syncStatus.classList.remove('success');
      syncStatus.style.display = 'none';
    }, 2000);
  } catch (error) {
    console.error('Settings save error:', error);
    showSyncStatus(`✗ 設定の保存に失敗しました: ${error.message}`, 'error');
  }
}

function showSyncStatus(message, type) {
  syncStatus.textContent = message;
  syncStatus.className = `sync-status ${type}`;
  syncStatus.style.display = 'block';
}

// ユーティリティ関数
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

