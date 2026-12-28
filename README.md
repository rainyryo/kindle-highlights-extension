# Highlight Zen - Chrome拡張機能

新規タブを開くたびに、読書で心に残ったハイライトを美しく表示するChrome拡張機能です。

## v2.3.0

- Matte paper focus view with persisted light/dark theme and complete Japanese/English UI labels.
- Per-highlight resurfacing favors passages not seen recently, with a gentle favorite boost.
- Copy the current highlight as Markdown, save a local 2x PNG quote card, or copy/download all highlights as book-grouped Markdown for Obsidian and Notion.
- Browse, export, and trigger Amazon sync from the popup.
- Amazon sign-in redirects and incomplete book switches now fail sync without advancing the last successful sync time. Duplicate entries within a My Clippings file are skipped and shown in import results.

## v2.2.0 の改善

- サンプルハイライトをストレージへ書き込まない（既存のデモデータは一回限りで自動削除）
- 空状態から **Amazonと同期** / **My Clippings.txtを読み込む** を直接実行可能
- Amazon Notebook 同期: 10冊制限の撤廃・書籍切替の待機改善・同期タブの確実なクローズ・失敗時は `lastSyncTime` を更新しない
- My Clippings.txt: 日付パース修正、全角著者括弧、ブックマーク除外、重複排除
- 長いハイライトの「もっと読む / 閉じる」

## 主な機能

| 機能 | 説明 |
|------|------|
| **Focus view** | Shows one resurfaced highlight at a time |
| **書籍カバー表示** | Google Books APIを使用して書籍のカバー画像を自動取得・表示 |
| **拡張メタデータ** | ページ番号、位置No.、ハイライト日時、カテゴリを管理 |
| **Theme** | Persisted light/dark paper palette and Japanese/English UI |
| **Clock** | Localized time and date |
| **ハイライト管理** | 手動追加、Kindle「My Clippings.txt」インポート、個別/一括削除 |
| **キーボードショートカット** | `R`キーで新しいハイライトを表示 |

## 新機能（v2.0）

### 書籍カバー画像の自動表示
Google Books APIを使用して、書籍タイトルと著者名から自動的にカバー画像を取得します。カバー画像はキャッシュされるため、一度取得した画像は高速に表示されます。

### 拡張された出典情報
各ハイライトに以下の情報を追加できます：

| フィールド | 説明 | 例 |
|------------|------|-----|
| ページ番号 | 書籍のページ番号 | p.42 |
| 位置No. | Kindleの位置情報 | Loc.523-525 |
| ハイライト日時 | ハイライトした日付 | 2024年3月15日 |
| カテゴリ | 書籍のジャンル | 哲学・思想、伝記・自伝など |

### カテゴリ一覧
- 小説・フィクション
- ノンフィクション
- ビジネス・経済
- 自己啓発
- 科学・技術
- 哲学・思想
- 歴史
- 伝記・自伝
- 芸術・文化
- その他

## デザインの特徴

- **Background**: Matte paper in light mode and deep ink in dark mode
- **Layout**: One reading-focused passage with its book cover
- **Typography**: Local Japanese serif fallbacks
- **Motion**: Restrained interaction effects with reduced-motion support
- **メタデータバッジ**: ページ番号、位置、日付、カテゴリをコンパクトに表示

## インストール方法

1. このリポジトリをダウンロードまたはクローン
2. Chromeで `chrome://extensions/` を開く
3. 右上の「デベロッパーモード」を有効にする
4. 「パッケージ化されていない拡張機能を読み込む」をクリック
5. ダウンロードした `kindle-highlights-newtab` フォルダを選択

## 使い方

### ハイライトの追加
1. 右下の設定ボタン（⚙️）をクリック
2. 「追加」タブでハイライト文、書籍タイトル、著者名を入力
3. オプションでページ番号、位置No.、カテゴリを設定
4. 「追加する」ボタンをクリック

### Kindleからのインポート
1. Kindleの「My Clippings.txt」ファイルを用意
2. 設定モーダルの「インポート」タブを開く
3. ファイルをドラッグ＆ドロップまたは選択
4. ページ番号、位置情報、日付が自動的に抽出されます

### ハイライトの管理
- 「管理」タブで全ハイライトを一覧表示
- 個別のハイライトを削除可能
- 「すべて削除」で一括削除

## ファイル構成

```
highlight-zen/
├── manifest.json
├── newtab.html
├── popup.html
├── css/newtab.css
├── js/
│   ├── background.js
│   ├── newtab.js
│   ├── popup.js
│   ├── i18n.js
│   └── lib/               # 共有ヘルパー（Nodeテスト対応）
├── icons/
├── screenshots/           # ストア掲載用（拡張zipには含めない）
├── scripts/package-extension.sh
├── test/
└── README.md
```

### テスト

```bash
npm test
```

## 技術仕様

- **Chrome Storage API**: ハイライトとカバーキャッシュの永続化
- **Google Books API**: 書籍カバー画像の取得
- **CSS Grid/Flexbox**: レスポンシブレイアウト
- **CSS**: Responsive layout with reduced-motion support
- **Fonts**: Local Japanese serif fallbacks; no remote font request

## ライセンス

MIT License


## パッケージ化（Chrome Web Store 提出用）

リポジトリの `screenshots/` はストア掲載用アセットです。拡張機能本体には含めません。

```bash
./scripts/package-extension.sh
```

生成された `highlight-zen.zip` を Chrome Web Store にアップロードしてください。
