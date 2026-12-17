import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { PDFDocument, StandardFonts } from "pdf-lib";

import { main } from "../pdf-tool.mjs";

let dir;
let samplePdf;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "pdf-tool-"));
  samplePdf = path.join(dir, "sample.pdf");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 3; i++) {
    const page = doc.addPage([595, 842]); // A4
    page.drawText(`Page ${i}`, { x: 72, y: 770, size: 24, font });
  }
  await writeFile(samplePdf, await doc.save());
});

test("split: 1 ページずつの PDF に分割される", async () => {
  const out = path.join(dir, "out");
  assert.equal(await main([samplePdf, "--mode", "split", "-o", out]), 0);
  const files = (await readdir(out)).sort();
  assert.deepEqual(files, ["sample_p001.pdf", "sample_p002.pdf", "sample_p003.pdf"]);
  for (const f of files) {
    const doc = await PDFDocument.load(await readFile(path.join(out, f)));
    assert.equal(doc.getPageCount(), 1);
  }
});

test("png: DPI どおりのサイズで描画される", async () => {
  const out = path.join(dir, "png");
  assert.equal(await main([samplePdf, "--mode", "png", "--dpi", "72", "-o", out]), 0);
  const files = (await readdir(out)).sort();
  assert.deepEqual(files, ["sample_p001.png", "sample_p002.png", "sample_p003.png"]);
  const img = await loadImage(await readFile(path.join(out, files[0])));
  assert.deepEqual([img.width, img.height], [595, 842]); // 72dpi なら pt と同じ

  // 文字が描画されている（真っ白ではない）ことを確認
  const ctx = createCanvas(img.width, img.height).getContext("2d");
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, img.width, 120).data;
  assert.ok(px.some((v, i) => i % 4 !== 3 && v < 128), "文字が描画されていません");
});

test("png: 既定の出力先は <ファイル名>_png", async () => {
  assert.equal(await main([samplePdf, "--mode", "png"]), 0);
  assert.equal((await readdir(path.join(dir, "sample_png"))).length, 3);
});

test("存在しないファイルはエラー（終了コード 1）", async () => {
  assert.equal(await main([path.join(dir, "nope.pdf")]), 1);
});

test("不正な DPI はエラー（終了コード 1）", async () => {
  assert.equal(await main([samplePdf, "--mode", "png", "--dpi", "0"]), 1);
});

test("壊れた PDF はエラー（終了コード 1）", async () => {
  const broken = path.join(dir, "broken.pdf");
  await writeFile(broken, "not a pdf");
  assert.equal(await main([broken, "--mode", "split"]), 1);
  assert.equal(await main([broken, "--mode", "png"]), 1);
});

test("png: フォント非埋め込みの日本語 PDF も文字が描画される", async () => {
  // test/fixtures/japanese.pdf は「日本語のテスト」をフォント非埋め込み（CMap 使用）で書いた PDF
  const src = path.join(dir, "japanese.pdf");
  await writeFile(src, await readFile(new URL("./fixtures/japanese.pdf", import.meta.url)));
  const out = path.join(dir, "jp");
  assert.equal(await main([src, "--mode", "png", "--dpi", "72", "-o", out]), 0);
  const img = await loadImage(await readFile(path.join(out, "japanese_p001.png")));
  const ctx = createCanvas(img.width, img.height).getContext("2d");
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, img.width, 100).data;
  assert.ok(px.some((v, i) => i % 4 !== 3 && v < 128), "日本語の文字が描画されていません");
});
