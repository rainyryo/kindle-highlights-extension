/**
 * Highlight Zen - Localization / 多言語対応
 */

const LOCALES = {
    ja: {
        // ヘッダー
        appName: 'Highlight Zen',

        // セクションタイトル（時間帯別）
        themes: {
            morning: {
                title: '☀️ Morning Motivation',
                subtitle: '新しい一日を素晴らしいスタートに'
            },
            midday: {
                title: '📚 Afternoon Insights',
                subtitle: '知識を深める時間'
            },
            evening: {
                title: '🌆 Creative Evening',
                subtitle: '創造性を刺激する一節'
            },
            night: {
                title: '🌙 Night Reflections',
                subtitle: '静かな内省のひととき'
            }
        },

        // フッター
        footer: '読書は心の旅 — 今日も素敵な一日を',

        // ボタン・アクション
        refresh: '新しいハイライトを表示',
        settings: '設定',
        addToFavorites: 'お気に入りに追加',
        removeFromFavorites: 'お気に入りから削除',
        favoriteAdded: 'お気に入りに追加しました ❤️',
        favoriteRemoved: 'お気に入りから削除しました',

        // モーダル
        modalTitle: 'ハイライト管理',
        tabAdd: '追加',
        tabSync: 'Amazon同期',
        tabManage: '管理',

        // 追加フォーム
        highlightText: 'ハイライトテキスト',
        highlightTextPlaceholder: '心に残った一節を入力...',
        bookTitle: '書籍タイトル',
        bookTitlePlaceholder: '本のタイトル',
        authorName: '著者名',
        authorNamePlaceholder: '著者',
        pageNumber: 'ページ',
        locationNumber: '位置No.',
        category: 'カテゴリ',
        addHighlight: 'ハイライトを追加',

        // Amazon同期
        syncTitle: 'Amazon Kindleと同期',
        syncDescription: 'Kindleアカウントからハイライトを自動取得します。事前にread.amazon.co.jp/notebookにログインしてください。',
        syncButton: '今すぐ同期する',
        syncing: '同期中...',
        syncSuccess: '件のハイライトを同期しました',
        syncError: '同期エラー',

        // 管理
        highlightCount: '件のハイライト',
        clearAll: 'すべて削除',
        clearConfirm: '本当にすべてのハイライトを削除しますか？',
        noHighlights: 'ハイライトがありません',
        delete: '削除',

        // インポート
        importTitle: 'My Clippings.txtからインポート',
        importDescription: 'Kindleの「My Clippings.txt」ファイルをドラッグ＆ドロップ',
        importOr: 'または',
        selectFile: 'ファイルを選択',
        importSuccess: '件のハイライトをインポートしました',

        // 空の状態
        emptyTitle: 'ハイライトがまだありません',
        emptyDescription: 'Amazonアカウントと同期するか、My Clippings.txtを読み込んで始めましょう。',
        emptyButton: '手動で追加',
        emptySync: 'Amazonと同期',
        emptyImport: 'My Clippings.txtを読み込む',

        // カテゴリ
        categories: {
            '': '未分類',
            'fiction': '小説・フィクション',
            'nonfiction': 'ノンフィクション',
            'business': 'ビジネス・経済',
            'selfhelp': '自己啓発',
            'science': '科学・技術',
            'philosophy': '哲学・思想',
            'history': '歴史',
            'biography': '伝記・自伝',
            'art': '芸術・文化',
            'other': 'その他'
        },

        // 言語
        language: '言語',
        languageJa: '日本語',
        languageEn: 'English'
    },

    en: {
        // Header
        appName: 'Highlight Zen',

        // Section titles (time-based)
        themes: {
            morning: {
                title: '☀️ Morning Motivation',
                subtitle: 'Start your day with inspiration'
            },
            midday: {
                title: '📚 Afternoon Insights',
                subtitle: 'Time to deepen your knowledge'
            },
            evening: {
                title: '🌆 Creative Evening',
                subtitle: 'Stimulate your creativity'
            },
            night: {
                title: '🌙 Night Reflections',
                subtitle: 'A moment for quiet introspection'
            }
        },

        // Footer
        footer: 'Reading is a journey of the mind — Have a wonderful day',

        // Buttons & Actions
        refresh: 'Show new highlights',
        settings: 'Settings',
        addToFavorites: 'Add to favorites',
        removeFromFavorites: 'Remove from favorites',
        favoriteAdded: 'Added to favorites ❤️',
        favoriteRemoved: 'Removed from favorites',

        // Modal
        modalTitle: 'Highlight Management',
        tabAdd: 'Add',
        tabSync: 'Amazon Sync',
        tabManage: 'Manage',

        // Add form
        highlightText: 'Highlight Text',
        highlightTextPlaceholder: 'Enter a memorable passage...',
        bookTitle: 'Book Title',
        bookTitlePlaceholder: 'Title of the book',
        authorName: 'Author',
        authorNamePlaceholder: 'Author name',
        pageNumber: 'Page',
        locationNumber: 'Location',
        category: 'Category',
        addHighlight: 'Add Highlight',

        // Amazon Sync
        syncTitle: 'Sync with Amazon Kindle',
        syncDescription: 'Automatically fetch highlights from your Kindle account. Please log in to read.amazon.co.jp/notebook first.',
        syncButton: 'Sync Now',
        syncing: 'Syncing...',
        syncSuccess: 'highlights synced',
        syncError: 'Sync error',

        // Management
        highlightCount: 'highlights',
        clearAll: 'Clear All',
        clearConfirm: 'Are you sure you want to delete all highlights?',
        noHighlights: 'No highlights',
        delete: 'Delete',

        // Import
        importTitle: 'Import from My Clippings.txt',
        importDescription: 'Drag & drop your Kindle "My Clippings.txt" file',
        importOr: 'or',
        selectFile: 'Select File',
        importSuccess: 'highlights imported',

        // Empty state
        emptyTitle: 'No highlights yet',
        emptyDescription: 'Sync with Amazon or import My Clippings.txt to get started.',
        emptyButton: 'Add manually',
        emptySync: 'Sync with Amazon',
        emptyImport: 'Import My Clippings.txt',

        // Categories
        categories: {
            '': 'Uncategorized',
            'fiction': 'Fiction',
            'nonfiction': 'Non-fiction',
            'business': 'Business & Economics',
            'selfhelp': 'Self-help',
            'science': 'Science & Technology',
            'philosophy': 'Philosophy',
            'history': 'History',
            'biography': 'Biography',
            'art': 'Arts & Culture',
            'other': 'Other'
        },

        // Language
        language: 'Language',
        languageJa: '日本語',
        languageEn: 'English'
    }
};

// 現在の言語
let currentLocale = 'ja';

// 翻訳を取得
function t(key) {
    const keys = key.split('.');
    let value = LOCALES[currentLocale];
    for (const k of keys) {
        if (value && value[k] !== undefined) {
            value = value[k];
        } else {
            // フォールバック: 日本語
            value = LOCALES['ja'];
            for (const k2 of keys) {
                if (value && value[k2] !== undefined) {
                    value = value[k2];
                } else {
                    return key; // キーをそのまま返す
                }
            }
            return value;
        }
    }
    return value;
}

// 言語を設定
function setLocale(locale) {
    if (LOCALES[locale]) {
        currentLocale = locale;
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.set({ locale: locale });
        } else {
            localStorage.setItem('locale', locale);
        }
        applyTranslations();
    }
}

// 言語を読み込み
async function loadLocale() {
    return new Promise((resolve) => {
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.get(['locale'], (result) => {
                if (result.locale && LOCALES[result.locale]) {
                    currentLocale = result.locale;
                }
                resolve();
            });
        } else {
            const stored = localStorage.getItem('locale');
            if (stored && LOCALES[stored]) {
                currentLocale = stored;
            }
            resolve();
        }
    });
}

// 翻訳を適用
function applyTranslations() {
    // data-i18n属性を持つ要素を翻訳
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = t(key);
    });

    // data-i18n-placeholder属性を持つ要素のプレースホルダーを翻訳
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.placeholder = t(key);
    });

    // data-i18n-title属性を持つ要素のタイトルを翻訳
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        el.title = t(key);
    });

    // フッターテキスト
    const footer = document.querySelector('.footer-text');
    if (footer) footer.textContent = t('footer');

    // 言語切り替えボタンの状態を更新
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === currentLocale);
    });
}
