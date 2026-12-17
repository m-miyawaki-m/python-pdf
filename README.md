# python-pdf

PDF を **1 ページずつの PDF に分割** する、または **各ページを PNG 画像に変換** するコマンドラインツールです。
同じ機能を **Node.js 版**（`pdf-tool.mjs`）と **Python 版**（`pdf_tool.py`）の 2 通りで用意しています。

- Python が使えない環境（会社の Windows PC など）では **Node.js 版** を使ってください。`npm install` だけで動き、Python や Visual Studio などのビルドツールは不要です。
- どちらも poppler などの外部ソフトは不要です。

## 特徴

- **分割（split）**: ページを 1 枚ずつ別の PDF として保存します。元の文字・画像データをそのままコピーするため、画質は劣化しません。
- **PNG 変換（png）**: 各ページを PDF のデータから直接描画（レンダリング）して PNG にします。画面のスクリーンショットではないので、`--dpi` で好きな解像度を指定できます。
- Windows / macOS / Linux で動作します。

## ファイル構成

| ファイル | 内容 |
| --- | --- |
| `pdf-tool.mjs` | Node.js 版の本体 |
| `package.json` / `package-lock.json` | Node.js 版の設定と依存ライブラリ |
| `test/` | Node.js 版の自動テスト（`npm test`） |
| `pdf_tool.py` | Python 版の本体 |
| `requirements.txt` | Python 版の依存ライブラリ |
| `tests/` | Python 版の自動テスト（pytest） |

---

## Node.js 版（Windows でおすすめ）

### セットアップ（Windows）

1. **Node.js をインストール**します。[nodejs.org](https://nodejs.org/ja) から **LTS 版**（バージョン 22.13 以上）のインストーラー（`.msi`）をダウンロードして実行します。途中の「Tools for Native Modules」のチェックは **不要** です（外したままで OK）。
   - winget が使える場合は PowerShell で `winget install OpenJS.NodeJS.LTS` でも入ります。
2. **PowerShell を開き直して**、インストールできたか確認します。

   ```powershell
   node -v   # v22.13.0 以上なら OK
   npm -v
   ```

3. このリポジトリをダウンロードします。GitHub の「Code」→「Download ZIP」で取得して展開するか、Git がある場合は次のようにします。

   ```powershell
   git clone https://github.com/m-miyawaki-m/python-pdf.git
   cd python-pdf
   ```

4. 依存ライブラリをインストールします（初回のみ）。

   ```powershell
   npm install
   ```

> **うまくいかないとき**
> - `npm` が見つからない → PowerShell を開き直すか、PC を再起動してください。
> - PowerShell で「このシステムではスクリプトの実行が無効になっているため…」と出る → `npm` の代わりに `npm.cmd` と打つか、コマンドプロンプト（cmd）を使ってください。
> - 社内プロキシで `npm install` が失敗する → `npm config set proxy http://プロキシ:ポート` と `npm config set https-proxy http://プロキシ:ポート` を設定してください。

使用ライブラリ: [pdf-lib](https://www.npmjs.com/package/pdf-lib)（分割）、[pdfjs-dist](https://www.npmjs.com/package/pdfjs-dist)（PNG 変換の描画、Firefox の PDF ビューアと同じエンジン）、[@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas)（PNG 書き出し。Windows 用のビルド済みファイルが自動で入るのでコンパイル不要）

### 使い方

`python-pdf` フォルダで次のように実行します。

```powershell
node pdf-tool.mjs <入力PDF> [--mode split|png] [-o 出力フォルダ] [--dpi 解像度]
```

オプションは Python 版と同じです（下の「共通の仕様」を参照）。`node pdf-tool.mjs --help` でも確認できます。

```powershell
# 1 ページずつ PDF に分割 → C:\work\report_split\report_p001.pdf, ...
node pdf-tool.mjs C:\work\report.pdf

# 各ページを 200dpi の PNG に変換して out フォルダに保存 → out\report_p001.png, ...
node pdf-tool.mjs C:\work\report.pdf --mode png --dpi 200 -o out
```

- パスに空白が含まれるときは `"C:\My Documents\report.pdf"` のようにダブルクォートで囲んでください。
- どのフォルダからでも `pdf-tool` コマンドで使いたい場合は、`python-pdf` フォルダで一度 `npm link` を実行すると `pdf-tool report.pdf --mode png` のように呼べます（やめるときは `npm unlink -g pdf-tool`）。
- フォントが埋め込まれていない日本語 PDF も、同梱の CMap データで描画します。

### テスト（Node.js 版）

```powershell
npm test
```

### Node.js 版の注意点

- 暗号化された PDF は、Node.js 版の **分割（split）** ではエラーになります（Python 版は閲覧パスワードなしなら分割できます）。
- **PNG 変換（png）** は、閲覧パスワードなしで開ける暗号化 PDF（印刷・編集制限だけ付いたもの）なら変換できます。閲覧パスワードが必要な PDF はどちらのモードでもエラーになります。

---

## Python 版

### セットアップ

Python 3.9 以上が必要です。

```bash
pip install -r requirements.txt
```

仮想環境を使う場合の例:

```bash
python -m venv .venv
source .venv/bin/activate        # Windows は .venv\Scripts\activate
pip install -r requirements.txt
```

使用ライブラリ: [pypdf](https://pypi.org/project/pypdf/)（分割）、[PyMuPDF](https://pypi.org/project/PyMuPDF/)（PNG 変換）

### 使い方

```bash
python pdf_tool.py <入力PDF> [--mode split|png] [-o 出力フォルダ] [--dpi 解像度]
```

オプションは下の「共通の仕様」を参照してください。

#### 例

```bash
# 1 ページずつ PDF に分割 → report_split/report_p001.pdf, report_p002.pdf, ...
python pdf_tool.py report.pdf

# 各ページを 200dpi の PNG に変換して out/ に保存 → out/report_p001.png, ...
python pdf_tool.py report.pdf --mode png --dpi 200 -o out
```

### テスト（Python 版）

```bash
pip install pytest
python -m pytest
```

---

## 共通の仕様（Node.js 版・Python 版）

### オプション

| オプション | 説明 | 既定値 |
| --- | --- | --- |
| `-m`, `--mode` | `split`: 1 ページずつの PDF に分割 / `png`: 各ページを PNG に変換 | `split` |
| `-o`, `--output-dir` | 出力先フォルダ（無ければ作成） | 入力ファイルと同じ場所の `<ファイル名>_split` / `<ファイル名>_png` |
| `--dpi` | PNG の解像度（png モードのみ） | `150` |

出力ファイル名は `<元のファイル名>_p<ページ番号>.<拡張子>` で、ページ番号はゼロ埋め（3 桁以上）なので並び順が崩れません。

### 終了コード・エラー

- 成功すると `N ページを出力しました → 出力先` と表示し、終了コード `0` で終わります。
- ファイルが無い、壊れている、パスワード付きで開けない場合はエラーを表示し、終了コード `1` で終わります。
- 出力先に同名ファイルがあると上書きします。

### DPI の目安

- `72`: 画面表示用の小さめ画像（A4 で約 595×842 px）
- `150`: 一般的な用途（既定）
- `300`: 印刷・OCR 向けの高画質（A4 で約 2480×3508 px）
