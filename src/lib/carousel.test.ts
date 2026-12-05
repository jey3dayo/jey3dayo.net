import assert from "node:assert/strict";
import test from "node:test";
import { isAutoplayPaused, wrapIndex } from "./carousel.ts";

test("末尾の次は先頭、先頭の前は末尾に回り込む", () => {
  assert.equal(wrapIndex(2, 2), 0);
  assert.equal(wrapIndex(-1, 3), 2);
  assert.equal(wrapIndex(1, 3), 1);
});

test("ホバー・フォーカス・動きの抑制・手動停止・非表示のいずれかで自動再生を止める", () => {
  const idle = {
    hovered: false,
    focused: false,
    reducedMotion: false,
    stopped: false,
    documentHidden: false,
  };
  assert.equal(isAutoplayPaused(idle), false);
  assert.equal(isAutoplayPaused({ ...idle, hovered: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, focused: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, reducedMotion: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, stopped: true }), true);
  assert.equal(isAutoplayPaused({ ...idle, documentHidden: true }), true);
});

test("非表示のまま初期化しても自動再生は始まらない", () => {
  const hiddenAtInit = {
    hovered: false,
    focused: false,
    reducedMotion: false,
    stopped: false,
    documentHidden: true,
  };
  assert.equal(isAutoplayPaused(hiddenAtInit), true);
});

test("非表示の間に動きの抑制が解除されても自動再生は始まらない", () => {
  const reducedMotionLifted = {
    hovered: false,
    focused: false,
    reducedMotion: false,
    stopped: false,
    documentHidden: true,
  };
  assert.equal(isAutoplayPaused(reducedMotionLifted), true);
  assert.equal(isAutoplayPaused({ ...reducedMotionLifted, documentHidden: false }), false);
});

test("手動停止は表示状態が戻っても保持される", () => {
  const manuallyStopped = {
    hovered: false,
    focused: false,
    reducedMotion: false,
    stopped: true,
    documentHidden: false,
  };
  assert.equal(isAutoplayPaused(manuallyStopped), true);
});
