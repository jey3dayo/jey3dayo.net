import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../styles/global.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../pages/index.astro", import.meta.url), "utf8");

const rootOffset = /:root\s*{\s*--anchor-offset:\s*([\d.]+)rem;/.exec(css);
const narrowOffset =
  /@media \(max-width:\s*([\d.]+)rem\)\s*{\s*:root\s*{\s*--anchor-offset:\s*([\d.]+)rem;/.exec(css);
const worksGap = /pt-\[calc\(var\(--anchor-offset\)\+(\d+)px\)\]/.exec(page);

const rem = 16;
const singleRowHeaderPx = 57;
const wrappedHeaderPx = 92;
const wrappedHeaderViewportPx = 375;

test("scroll-padding-top と Works 直前の上余白が同じ --anchor-offset を参照する", () => {
  assert.match(css, /html\s*{\s*scroll-padding-top:\s*var\(--anchor-offset\);/);
  assert.ok(worksGap, "index.astro の Works 直前の上余白が --anchor-offset を使っていない");
});

test("着地位置は 1 行ナビと 2 行に折り返したナビの高さを超える", () => {
  assert.ok(rootOffset && narrowOffset);
  assert.ok(Number(rootOffset[1]) * rem > singleRowHeaderPx);
  assert.ok(Number(narrowOffset[1]) * rem >= wrappedHeaderViewportPx);
  assert.ok(Number(narrowOffset[2]) * rem > wrappedHeaderPx);
});
