import assert from "node:assert/strict";
import test from "node:test";
import { isHeaderSolid } from "./header-state.ts";

const heroBottom = 900;
const headerHeight = 56;

test("写真がヘッダーの下に少しでも残っている間は背景面を出さない", () => {
  assert.equal(isHeaderSolid(0, heroBottom, headerHeight), false);
  assert.equal(isHeaderSolid(660, heroBottom, headerHeight), false);
  assert.equal(isHeaderSolid(843, heroBottom, headerHeight), false);
});

test("ヒーローがヘッダーの下を通り過ぎたら背景面を出す", () => {
  assert.equal(isHeaderSolid(844, heroBottom, headerHeight), true);
  assert.equal(isHeaderSolid(2000, heroBottom, headerHeight), true);
});

test("スクロール位置だけで決まるので、戻る往復でも先頭では必ず透明に戻る", () => {
  const positions = [900, 700, 649, 0];
  const states = positions.map((y) => isHeaderSolid(y, heroBottom, headerHeight));
  assert.deepEqual(states, [true, false, false, false]);
});
