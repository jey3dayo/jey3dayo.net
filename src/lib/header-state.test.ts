import assert from "node:assert/strict";
import test from "node:test";
import { isHeaderSolid } from "./header-state.ts";

const heroBottom = 900;

test("写真が画面上端に 1px でも残っている間は背景付きの固定ヘッダーを出さない", () => {
  assert.equal(isHeaderSolid(0, heroBottom), false);
  assert.equal(isHeaderSolid(660, heroBottom), false);
  assert.equal(isHeaderSolid(860, heroBottom), false);
  assert.equal(isHeaderSolid(899, heroBottom), false);
});

test("ヒーローの下端が画面上端を通り過ぎたら背景付きの固定ヘッダーを出す", () => {
  assert.equal(isHeaderSolid(900, heroBottom), true);
  assert.equal(isHeaderSolid(901, heroBottom), true);
  assert.equal(isHeaderSolid(2000, heroBottom), true);
});

test("スクロール位置だけで決まるので、戻る往復でも先頭では必ず透明に戻る", () => {
  const positions = [900, 700, 649, 0];
  const states = positions.map((y) => isHeaderSolid(y, heroBottom));
  assert.deepEqual(states, [true, false, false, false]);
});

test("ヒーローの高さが変わっても、しきい値は渡された下端に追従する", () => {
  assert.equal(isHeaderSolid(700, 700), true);
  assert.equal(isHeaderSolid(700, 1100), false);
});
