#!/usr/bin/env python3
"""PDF を 1 ページずつ PDF に分割する、または各ページを PNG 画像に変換する CLI ツール。

使い方の例:
    python pdf_tool.py input.pdf --mode split
    python pdf_tool.py input.pdf --mode png --dpi 200 -o out/
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path


def _page_name(stem: str, index: int, total: int, ext: str) -> str:
    """ページ番号をゼロ埋めしたファイル名を返す（例: sample_p001.png）。"""
    width = max(3, len(str(total)))
    return f"{stem}_p{index:0{width}d}.{ext}"


def split_pdf(src: Path, out_dir: Path) -> list[Path]:
    """PDF を 1 ページずつの PDF ファイルに分割する。"""
    from pypdf import PdfReader, PdfWriter

    reader = PdfReader(str(src))
    if reader.is_encrypted:
        reader.decrypt("")
    total = len(reader.pages)
    outputs: list[Path] = []
    for i, page in enumerate(reader.pages, start=1):
        writer = PdfWriter()
        writer.add_page(page)
        dest = out_dir / _page_name(src.stem, i, total, "pdf")
        with dest.open("wb") as f:
            writer.write(f)
        outputs.append(dest)
    return outputs


def pdf_to_png(src: Path, out_dir: Path, dpi: int) -> list[Path]:
    """PDF の各ページを PNG 画像に変換する。"""
    import pymupdf

    outputs: list[Path] = []
    with pymupdf.open(str(src)) as doc:
        total = doc.page_count
        for i, page in enumerate(doc, start=1):
            pix = page.get_pixmap(dpi=dpi)
            dest = out_dir / _page_name(src.stem, i, total, "png")
            pix.save(str(dest))
            outputs.append(dest)
    return outputs


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        description="PDF を 1 ページずつ分割（split）または PNG に変換（png）します。"
    )
    p.add_argument("pdf", type=Path, help="入力 PDF ファイル")
    p.add_argument(
        "-m", "--mode", choices=["split", "png"], default="split",
        help="split: 1ページずつの PDF に分割 / png: 各ページを PNG に変換（既定: split）",
    )
    p.add_argument(
        "-o", "--output-dir", type=Path, default=None,
        help="出力先フォルダ（既定: 入力ファイルと同じ場所の <ファイル名>_split または <ファイル名>_png）",
    )
    p.add_argument(
        "--dpi", type=int, default=150,
        help="PNG 変換時の解像度（既定: 150）。png モードのみ有効",
    )
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    src: Path = args.pdf

    if not src.is_file():
        print(f"エラー: ファイルが見つかりません: {src}", file=sys.stderr)
        return 1
    if args.dpi <= 0:
        print("エラー: --dpi には正の整数を指定してください", file=sys.stderr)
        return 1

    out_dir: Path = args.output_dir or src.with_name(f"{src.stem}_{args.mode}")
    out_dir.mkdir(parents=True, exist_ok=True)

    try:
        if args.mode == "split":
            outputs = split_pdf(src, out_dir)
        else:
            outputs = pdf_to_png(src, out_dir, args.dpi)
    except Exception as e:  # 壊れた PDF・パスワード付き PDF など
        print(f"エラー: 処理に失敗しました: {e}", file=sys.stderr)
        return 1

    print(f"{len(outputs)} ページを出力しました → {out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
