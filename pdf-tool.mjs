#!/usr/bin/env node
/**
 * PDF を 1 ページずつ PDF に分割する、または各ページを PNG 画像に変換する CLI ツール（Node.js 版）。
 *
 * 使い方の例:
 *   node pdf-tool.mjs input.pdf --mode split
 *   node pdf-tool.mjs input.pdf --mode png --dpi 200 -o out
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HELP = `使い方: node pdf-tool.mjs <入力PDF> [--mode split|png] [-o 出力フォルダ] [--dpi 解像度]

PDF を 1 ページずつ分割（split）または PNG に変換（png）します。

オプション:
  -m, --mode <split|png>   split: 1ページずつの PDF に分割 / png: 各ページを PNG に変換（既定: split）
  -o, --output-dir <dir>   出力先フォルダ（既定: 入力ファイルと同じ場所の <ファイル名>_split または <ファイル名>_png）
      --dpi <数値>          PNG 変換時の解像度（既定: 150）。png モードのみ有効
  -h, --help               このヘルプを表示`;

/** ページ番号をゼロ埋めしたファイル名を返す（例: sample_p001.png）。 */
export function pageName(stem, index, total, ext) {
  const width = Math.max(3, String(total).length);
  return `${stem}_p${String(index).padStart(width, "0")}.${ext}`;
}

/** PDF を 1 ページずつの PDF ファイルに分割する。 */
export async function splitPdf(src, outDir) {
  const { PDFDocument } = await import("pdf-lib");
  const stem = path.parse(src).name;
  let srcDoc;
  try {
    srcDoc = await PDFDocument.load(await readFile(src));
  } catch (e) {
    if (e?.constructor?.name === "EncryptedPDFError" || /is encrypted/.test(e?.message)) {
      throw new Error("暗号化（パスワード付き）された PDF は分割できません");
    }
    throw e;
  }
  const total = srcDoc.getPageCount();
  const outputs = [];
  for (let i = 0; i < total; i++) {
    const doc = await PDFDocument.create();
    const [page] = await doc.copyPages(srcDoc, [i]);
    doc.addPage(page);
    const dest = path.join(outDir, pageName(stem, i + 1, total, "pdf"));
    await writeFile(dest, await doc.save());
    outputs.push(dest);
  }
  return outputs;
}

/** PDF の各ページを PNG 画像に変換する。 */
export async function pdfToPng(src, outDir, dpi) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  // 日本語フォント（CMap）や標準フォントを正しく描画するためのデータの場所
  const require = createRequire(import.meta.url);
  const pdfjsRoot = path.dirname(require.resolve("pdfjs-dist/package.json"));
  // Node.js では URL ではなくファイルパス（末尾に区切り文字）で渡す
  const dataDir = (name) => path.join(pdfjsRoot, name) + path.sep;

  const stem = path.parse(src).name;
  const data = new Uint8Array(await readFile(src));
  const loadingTask = pdfjs.getDocument({
    data,
    cMapUrl: dataDir("cmaps"),
    cMapPacked: true,
    standardFontDataUrl: dataDir("standard_fonts"),
    wasmUrl: dataDir("wasm"),
    verbosity: 0,
  });
  let doc;
  try {
    doc = await loadingTask.promise;
  } catch (e) {
    if (e?.name === "PasswordException") {
      throw new Error("パスワード付き PDF は開けません");
    }
    throw e;
  }

  const outputs = [];
  try {
    const total = doc.numPages;
    for (let i = 1; i <= total; i++) {
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: dpi / 72 });
      const { canvas } = doc.canvasFactory.create(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height),
      );
      await page.render({ canvas, viewport }).promise;
      const dest = path.join(outDir, pageName(stem, i, total, "png"));
      await writeFile(dest, canvas.toBuffer("image/png"));
      outputs.push(dest);
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }
  return outputs;
}

function parseCli(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      mode: { type: "string", short: "m", default: "split" },
      "output-dir": { type: "string", short: "o" },
      dpi: { type: "string", default: "150" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  return { values, positionals };
}

export async function main(argv = process.argv.slice(2)) {
  let values, positionals;
  try {
    ({ values, positionals } = parseCli(argv));
  } catch (e) {
    console.error(`エラー: ${e.message}\n\n${HELP}`);
    return 2;
  }
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  if (positionals.length !== 1) {
    console.error(`エラー: 入力 PDF を 1 つ指定してください\n\n${HELP}`);
    return 2;
  }
  if (!["split", "png"].includes(values.mode)) {
    console.error(`エラー: --mode には split または png を指定してください: ${values.mode}`);
    return 2;
  }

  const src = positionals[0];
  const isFile = await stat(src).then((s) => s.isFile(), () => false);
  if (!isFile) {
    console.error(`エラー: ファイルが見つかりません: ${src}`);
    return 1;
  }
  const dpi = Number(values.dpi);
  if (!Number.isInteger(dpi) || dpi <= 0) {
    console.error("エラー: --dpi には正の整数を指定してください");
    return 1;
  }

  const { dir, name } = path.parse(src);
  const outDir = values["output-dir"] ?? path.join(dir, `${name}_${values.mode}`);
  await mkdir(outDir, { recursive: true });

  let outputs;
  try {
    outputs = values.mode === "split" ? await splitPdf(src, outDir) : await pdfToPng(src, outDir, dpi);
  } catch (e) {
    // 壊れた PDF・パスワード付き PDF など
    console.error(`エラー: 処理に失敗しました: ${e.message}`);
    return 1;
  }

  console.log(`${outputs.length} ページを出力しました → ${outDir}`);
  return 0;
}

// 直接実行されたとき（npx / npm link 経由も含む）だけ main を動かす
const invoked = process.argv[1] && (await import("node:fs")).realpathSync(process.argv[1]);
if (invoked && pathToFileURL(invoked).href === import.meta.url) {
  process.exitCode = await main();
}
