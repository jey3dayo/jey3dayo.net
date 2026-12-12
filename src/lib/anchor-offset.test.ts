import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../styles/global.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../pages/index.astro", import.meta.url), "utf8");

test("scroll-padding-top と Works 直前の上余白が同じ --anchor-offset を参照する", () => {
  assert.match(css, /html\s*{\s*scroll-padding-top:\s*var\(--anchor-offset\);/);
  assert.match(page, /pt-\[calc\(var\(--anchor-offset\)\+\d+px\)\]/);
});

test("アンカーの着地位置はヘッダーの実測値に余白を足した高さになる", () => {
  const offset =
    /--anchor-offset:\s*calc\(var\(--site-header-height, [\d.]+rem\) \+ ([\d.]+)rem\);/.exec(css);
  assert.ok(offset);
  assert.ok(Number(offset[1]) > 0);
});

test("Contact を開いたときはページ末尾まで着地に必要な高さを確保する", () => {
  assert.match(
    css,
    /#contact:target\s*{\s*min-block-size:\s*calc\(100dvh - var\(--anchor-offset\)\);/
  );
});
