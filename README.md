# python-pdf

PDF を **1 ページずつの PDF に分割** する、または **各ページを PNG 画像に変換** する Python スクリプトです。
poppler などの外部ソフトは不要で、`pip` だけでセットアップできます。

## 特徴

- **分割（split）**: ページを 1 枚ずつ別の PDF として保存します。元の文字・画像データをそのままコピーするため、画質は劣化しません。
- **PNG 変換（png）**: 各ページを PDF のデータから直接描画（レンダリング）して PNG にします。画面のスクリーンショットではないので、`--dpi` で好きな解像度を指定できます。
- Windows / macOS / Linux で動作します。

## ファイル構成

| ファイル | 内容 |
| --- | --- |
| `pdf_tool.py` | 本体スクリプト |
| `requirements.txt` | 必要なライブラリ |
| `tests/` | 自動テスト（pytest） |

## セットアップ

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

## 使い方

```bash
python pdf_tool.py <入力PDF> [--mode split|png] [-o 出力フォルダ] [--dpi 解像度]
```

| オプション | 説明 | 既定値 |
| --- | --- | --- |
| `-m`, `--mode` | `split`: 1 ページずつの PDF に分割 / `png`: 各ページを PNG に変換 | `split` |
| `-o`, `--output-dir` | 出力先フォルダ（無ければ作成） | 入力ファイルと同じ場所の `<ファイル名>_split` / `<ファイル名>_png` |
| `--dpi` | PNG の解像度（png モードのみ） | `150` |

### 例

```bash
# 1 ページずつ PDF に分割 → report_split/report_p001.pdf, report_p002.pdf, ...
python pdf_tool.py report.pdf

# 各ページを 200dpi の PNG に変換して out/ に保存 → out/report_p001.png, ...
python pdf_tool.py report.pdf --mode png --dpi 200 -o out
```

出力ファイル名は `<元のファイル名>_p<ページ番号>.<拡張子>` で、ページ番号はゼロ埋め（3 桁以上）なので並び順が崩れません。

### 終了コード・エラー

- 成功すると `N ページを出力しました → 出力先` と表示し、終了コード `0` で終わります。
- ファイルが無い、壊れている、パスワード付きで開けない場合はエラーを表示し、終了コード `1` で終わります。
- 出力先に同名ファイルがあると上書きします。

### DPI の目安

- `72`: 画面表示用の小さめ画像（A4 で約 595×842 px）
- `150`: 一般的な用途（既定）
- `300`: 印刷・OCR 向けの高画質（A4 で約 2480×3508 px）

## テスト

```bash
pip install pytest
python -m pytest
```
