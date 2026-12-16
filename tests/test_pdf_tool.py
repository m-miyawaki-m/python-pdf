from pathlib import Path

import pymupdf
import pytest
from pypdf import PdfReader

import pdf_tool


@pytest.fixture
def sample_pdf(tmp_path: Path) -> Path:
    path = tmp_path / "sample.pdf"
    doc = pymupdf.open()
    for i in range(3):
        page = doc.new_page(width=595, height=842)  # A4
        page.insert_text((72, 72), f"Page {i + 1}", fontsize=24)
    doc.save(str(path))
    doc.close()
    return path


def test_split(sample_pdf: Path, tmp_path: Path):
    out = tmp_path / "out"
    assert pdf_tool.main([str(sample_pdf), "--mode", "split", "-o", str(out)]) == 0
    files = sorted(out.glob("*.pdf"))
    assert [f.name for f in files] == ["sample_p001.pdf", "sample_p002.pdf", "sample_p003.pdf"]
    for i, f in enumerate(files, start=1):
        reader = PdfReader(str(f))
        assert len(reader.pages) == 1
        assert f"Page {i}" in reader.pages[0].extract_text()


def test_png_dpi(sample_pdf: Path, tmp_path: Path):
    out = tmp_path / "png"
    assert pdf_tool.main([str(sample_pdf), "--mode", "png", "--dpi", "72", "-o", str(out)]) == 0
    files = sorted(out.glob("*.png"))
    assert len(files) == 3
    pix = pymupdf.Pixmap(str(files[0]))
    assert (pix.width, pix.height) == (595, 842)  # 72dpi なら pt と同じ


def test_default_output_dir(sample_pdf: Path):
    assert pdf_tool.main([str(sample_pdf), "--mode", "png"]) == 0
    assert len(list((sample_pdf.parent / "sample_png").glob("*.png"))) == 3


def test_missing_file(tmp_path: Path):
    assert pdf_tool.main([str(tmp_path / "nope.pdf")]) == 1
