# Kindle Highlights - Memory Recall Extension

シンプルでおしゃれなChrome拡張機能。新規タブを開くたびに、Kindleのハイライトと書影をランダムに表示して、読書の記憶定着を支援します。

## 機能

- **ランダムハイライト表示**: 新規タブを開くたびに、Kindleのハイライトがランダムに表示されます
- **書影表示**: 本の表紙画像を表示して、視覚的に記憶を呼び戻します
- **ナビゲーション**: 前後のボタンやキーボードショートカット（← →）でハイライトを切り替え可能
- **Kindleハイライト同期**: Amazon Kindleのノートブックページから直接ハイライトを取得・同期
- **データ管理**: ローカルストレージにハイライトを保存し、プライバシーを保護
- **設定パネル**: 表示設定やデータ管理を簡単に操作できるUI
- **エクスポート機能**: ハイライトデータをJSONファイルとしてエクスポート可能

## インストール方法

### 1. 拡張機能をダウンロード

このリポジトリをクローンするか、ファイルをダウンロードします。

```bash
git clone <repository-url>
cd kindle-highlights-extension
```

### 2. Chromeに読み込む

1. Chromeを開き、アドレスバーに `chrome://extensions/` と入力
2. 右上の「デベロッパーモード」をオンにする
3. 「パッケージ化されていない拡張機能を読み込む」をクリック
4. このフォルダを選択

### 3. 完了

拡張機能がインストールされました。新規タブを開くと、Kindle Highlightsが表示されます。

## 使用方法

### 初回セットアップ

1. 拡張機能のアイコンをクリックするか、新規タブを開く
2. 「設定」ボタンをクリック
3. 「同期を開始」ボタンをクリック
4. ブラウザが `https://read.amazon.co.jp/notebook` にアクセスします
5. Amazonアカウントにログインしていることを確認
6. 拡張機能がハイライトを自動的に取得します

### ハイライトの閲覧

- **前後のボタン**: 左右のボタンでハイライトを切り替え
- **キーボードショートカット**: 
  - `←` キー: 前のハイライト
  - `→` キー: 次のハイライト
  - `Esc` キー: 設定パネルを閉じる

### 設定

設定パネルでは以下を操作できます：

- **書影を表示する**: 本の表紙画像の表示/非表示
- **毎日ランダムに表示する**: 毎日異なるハイライトから開始するか設定
- **データをエクスポート**: ハイライトデータをJSONファイルとしてダウンロード
- **すべてのデータを削除**: ローカルに保存されたすべてのハイライトを削除

## ファイル構成

```
kindle-highlights-extension/
├── manifest.json              # Chrome拡張機能の設定ファイル
├── newtab.html               # 新規タブページのHTML
├── popup.html                # ポップアップのHTML
├── background.js             # バックグラウンドスクリプト（Service Worker）
├── styles/
│   └── newtab.css           # 新規タブページのスタイル
├── scripts/
│   └── newtab.js            # 新規タブページのJavaScript
├── images/
│   ├── icon-16.png          # 16x16ピクセルのアイコン
│   ├── icon-48.png          # 48x48ピクセルのアイコン
│   └── icon-128.png         # 128x128ピクセルのアイコン
├── test-data-generator.js   # テスト用のサンプルデータジェネレータ
└── README.md                # このファイル
```

## テスト方法

### テストデータの読み込み

1. Chromeの開発者ツールを開く（F12）
2. コンソールタブを選択
3. 以下のコードを実行：

```javascript
// test-data-generator.jsの内容を実行
const sampleHighlights = [
  {
    id: "1_abc123",
    bookTitle: "人生を変える思考法",
    bookAuthor: "田中太郎",
    bookAsin: "B08XXXXXXXXXX",
    highlightText: "成功とは、失敗から学び、その教訓を次に活かすことができる人のことである。",
    highlightNote: "この考え方は人生全般に適用できる",
    coverUrl: null,
    dateAdded: new Date().toISOString(),
    color: "yellow"
  }
  // ... 他のハイライト
];

chrome.storage.local.set({
  'kindle_highlights': sampleHighlights,
  'user_settings': {
    showBookCover: true,
    randomizeDaily: true
  }
});
```

4. 新規タブを開くと、テストデータが表示されます

## 技術仕様

### 使用技術

- **Manifest V3**: Chrome拡張機能の最新仕様
- **Service Worker**: バックグラウンド処理
- **Chrome Storage API**: ローカルデータ永続化
- **Fetch API**: Amazon Kindleハイライトの取得
- **DOM API**: UIの動的生成

### セキュリティとプライバシー

- ユーザーのKindleアカウント情報は拡張機能内に保存されません
- ハイライトデータはユーザーのローカルストレージのみに保存されます
- 外部サーバーへのデータ送信は行いません
- 必要最小限の権限のみを要求します

### ブラウザ互換性

- Google Chrome 88以上
- Chromium系ブラウザ（Edge、Brave等）

## トラブルシューティング

### ハイライトが同期されない場合

1. Amazon Kindleアカウントにログインしていることを確認
2. `https://read.amazon.co.jp/notebook` にアクセスして、ハイライトが表示されることを確認
3. 拡張機能の権限を確認：`chrome://extensions/` → 拡張機能の詳細 → 権限
4. ブラウザのコンソールでエラーメッセージを確認

### 書影が表示されない場合

1. Amazon.co.jpのページが正常に読み込まれていることを確認
2. 書影URLが正しく取得されているか、ブラウザのコンソールで確認
3. 設定で「書影を表示する」がオンになっていることを確認

### パフォーマンスの問題

- ハイライト数が多い場合、初回同期に時間がかかることがあります
- ブラウザのキャッシュをクリアしてから再度試してください

## 開発とカスタマイズ

### カスタムカラースキーム

`styles/newtab.css` の `:root` セクションで色を変更できます：

```css
:root {
  --primary-color: #2c3e50;
  --secondary-color: #e8f4f8;
  --accent-color: #d4a574;
  /* ... */
}
```

### ハイライト表示形式のカスタマイズ

`scripts/newtab.js` の `displayHighlight()` 関数を編集して、表示形式を変更できます。

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## サポートと報告

バグ報告や機能リクエストは、GitHubのIssuesセクションにお願いします。

## 更新履歴

### v1.0.0 (2025-10-22)
- 初回リリース
- Kindleハイライト表示機能
- 書影表示機能
- データ同期・管理機能
- シンプルでおしゃれなUI

## 謝辞

このプロジェクトは、読書の記憶定着を支援するために作成されました。

