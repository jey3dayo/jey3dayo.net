import assert from "node:assert/strict";
import test from "node:test";
import whoami from "../data/whoami.json" with { type: "json" };
import { toWhoamiLines } from "./whoami-lines.ts";

test("現行データを行に分け、連結すると同じ JSON に戻る", () => {
  const lines = toWhoamiLines(Object.entries(whoami));

  assert.deepEqual(
    lines.map(({ key }) => JSON.parse(key)),
    Object.keys(whoami)
  );
  const json = `{${lines.map(({ key, tokens }) => `${key}:${tokens.join("")}`).join("")}}`;
  assert.deepEqual(JSON.parse(json), whoami);
});

test("空配列は空の括弧を一つのトークンにまとめる", () => {
  assert.deepEqual(
    toWhoamiLines([
      ["first", []],
      ["last", []],
    ]),
    [
      { key: '"first"', tokens: ["[],"] },
      { key: '"last"', tokens: ["[]"] },
    ]
  );
});

test("キーと値を JSON としてエスケープし、HTML 特殊文字を文字列に保持する", () => {
  assert.deepEqual(toWhoamiLines([['<key & ">', '<tag a="x">&\'\\\n']]), [
    { key: String.raw`"<key & \">"`, tokens: [String.raw`"<tag a=\"x\">&'\\\n"`] },
  ]);
});

test("空白やカンマを含む配列項目も一つのトークンにまとめる", () => {
  assert.deepEqual(
    toWhoamiLines([
      ["tools", ["Tailwind CSS", "quote, comma", "日本語"]],
      ["desktop", ["Tauri"]],
    ]),
    [
      { key: '"tools"', tokens: ['["Tailwind CSS",', '"quote, comma",', '"日本語"],'] },
      { key: '"desktop"', tokens: ['["Tauri"]'] },
    ]
  );
});
