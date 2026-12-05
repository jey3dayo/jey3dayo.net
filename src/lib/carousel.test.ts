import assert from "node:assert/strict";
import test from "node:test";
import { isAutoplayPaused, wrapIndex } from "./carousel.ts";

test("末尾の次は先頭、先頭の前は末尾に回り込む", () => {
  assert.equal(wrapIndex(2, 2), 0);
  assert.equal(wrapIndex(-1, 3), 2);
  assert.equal(wrapIndex(1, 3), 1);
});

test("ホバー・フォーカス・動きの抑制・手動選択のいずれかで自動再生を止める", () => {
  const idle = { hovered: false, focused: false, reducedMotion: false, stopped: false };
  assert.equal(isAutoplayPaused(idle), false);
  assert.equal(isAutoplayPaused({ ...idle, hovered: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, focused: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, reducedMotion: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, stopped: true }), true);
});
