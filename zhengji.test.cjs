"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { meta, refs, tests } = require("./zhengji/study.json");
const { edit, validRanges } = require("./zhengji/markers.js");
const { model } = require("./zhengji/highlights.js");
const { parse, checksum } = require("./zhengji/source.js");
const { bank } = require("./check-questions.cjs");

test("27 则的正文、标注和 98 组辨析逐一对应", () => {
  assert.deepEqual(
    meta.map((r) => r.id),
    Array.from({ length: 27 }, (_, i) => i + 1),
  );
  assert.equal(meta.flatMap((r) => r.lens).length, 39);
  assert.equal(meta.flatMap((r) => r.items).length, 98);
  assert.equal(meta.flatMap((r) => r.spans).length, 246);
  for (const r of meta) {
    assert.ok(r.items[r.focus]);
    assert.ok(!("sample" in r));
    assert.ok(r.refs.every((k) => refs[k][1].startsWith("https://")));
    assert.ok(r.also.every((n) => n !== r.id && meta[n - 1]));
    for (const item of r.items) {
      assert.match(item.bad, /<b>[^<]+<\/b>/);
      assert.match(item.good, /<b>[^<]+<\/b>/);
      assert.notEqual(item.bad, item.good);
      assert.ok(item.why.length > 10 && item.tip.length > 4);
    }
    for (const [set, lens] of [
      [r.spans, r.lens],
      [r.marks, r.memo.map((s) => s.length)],
    ]) {
      let prev = 0,
        part = -1;
      for (const [p, start, end, i, task] of set) {
        assert.ok(p >= part && start >= 0 && end > start && end <= lens[p]);
        assert.ok(p !== part || start >= prev);
        assert.ok(r.items[i] && [0, 1].includes(task));
        part = p;
        prev = end;
      }
      r.items.forEach((_, index) => {
        for (const task of [0, 1]) assert.ok(set.some((s) => s[3] === index && s[4] === task));
      });
    }
  }
});

test("载入原文时逐则核对完整性，重建段落并保留落款", () => {
  const list = [
    { n: "一", lens: [2, 3], check: checksum("示例甲乙丙"), date: "2026年1月1日" },
    { n: "二", lens: [3], check: checksum("第二例"), date: "2026年1月2日" },
  ];
  const body = "标题\n一\n　示例\n甲乙丙\n（2026年1月1日）\n图片说明\n二\n第二例\n（2026年1月2日）";
  assert.deepEqual(parse(body, list), [
    { paras: ["示例", "甲乙丙"], date: "（2026年1月1日）" },
    { paras: ["第二例"], date: "（2026年1月2日）" },
  ]);
  for (const changed of [
    body.replace("甲", "丁"),
    body.replace("乙", ""),
    body.replace("\n二\n", ""),
    body.replace("2日", "3日"),
    body.slice(0, -1),
  ])
    assert.throws(() => parse(changed, list));
});
test("跨颜色改写、重合、合并、局部擦除保留两侧，旧数据可撤销", () => {
  const yellow = "#ffdc38",
    purple = "#bf98ff";
  const a = edit([], 1, 10, yellow);
  const b = edit(a, 3, 6, purple);
  assert.deepEqual(a, [[1, 10, yellow]]);
  assert.deepEqual(b, [
    [1, 3, yellow],
    [3, 6, purple],
    [6, 10, yellow],
  ]);
  assert.deepEqual(edit(b, 3, 6, yellow), a);
  assert.deepEqual(edit(b, 2, 7, null), [
    [1, 2, yellow],
    [7, 10, yellow],
  ]);
  assert.deepEqual(edit(b, 1, 10, null), []);
  assert.equal(validRanges(b, 10), true);
  for (const bad of [
    [[0, 2, "red"]],
    [[0, 30, purple]],
    [
      [0, 3, purple],
      [1, 6, yellow],
    ],
    [[5, 2, yellow]],
    "bad",
  ])
    assert.equal(validRanges(bad, 10), false);
});
function createPins(storage, isFull = true) {
  return model({
    meta,
    isFull,
    sourceText: meta.map((r) => (isFull ? "字".repeat(r.lens.reduce((a, b) => a + b, 0)) : r.memo.join(""))),
    read: (key, fallback) => structuredClone(storage[key] ?? fallback),
    save: (key, value) => (storage[key] = structuredClone(value)),
  });
}
test("自选原文和旁批考点按原文位置排序，重开后仍可取消和恢复", () => {
  const storage = { stars: [3, 8], "ink.original.1": [[[1, 2, "#ffdc38"]]] };
  const db = createPins(storage);
  assert.equal(db.count(), 0);
  for (const pin of [
    [27, 60, 82],
    [8, 1],
    [8, 22, 30],
    [8, 0],
    [8, 3, 5],
  ])
    assert.equal(db.toggle(pin), true);
  const reloaded = createPins(storage);
  assert.deepEqual(reloaded.list(), [
    [8, 3, 5],
    [8, 0],
    [8, 22, 30],
    [8, 1],
    [27, 60, 82],
  ]);
  assert.ok(reloaded.has(8, 0));
  assert.equal(reloaded.toggle([8, 0]), false);
  assert.equal(reloaded.toggle([8, 3, 5]), false);
  assert.deepEqual(createPins(storage).ranges(8), [[8, 22, 30]]);
  assert.equal(reloaded.toggle([8, 3, 5]), true);
  assert.equal(createPins(storage).count(), 4);
  assert.deepEqual(storage.stars, [3, 8]);
  assert.deepEqual(storage["ink.original.1"], [[[1, 2, "#ffdc38"]]]);
});
test("原文和提要的文字位置分开保存，两个版本共用全部 98 组考点星标", () => {
  const storage = {};
  const db = createPins(storage);
  db.toggle([8, 0, 4]);
  for (const r of meta) r.items.forEach((_, i) => db.toggle([r.id, i]));
  const offline = createPins(storage, false);
  assert.equal(offline.list().length, 98);
  assert.deepEqual(offline.ranges(8), []);
  offline.toggle([8, 1, 3]);
  offline.toggle([27, 0]);
  assert.equal(createPins(storage).has(27, 0), false);
  assert.deepEqual(createPins(storage).ranges(8), [[8, 0, 4]]);
  assert.deepEqual(createPins(storage, false).ranges(8), [[8, 1, 3]]);
});
test("忽略重复、损坏或越界的星标记录", () => {
  const db = createPins({
    "pins.original.1": [
      null,
      "1",
      [],
      [0, 0, 5],
      [28, 1, 3],
      [8, -1, 5],
      [8, 1, 1],
      [8, 0, 55],
      [8, 1, 2],
      [8, 1, 2],
    ],
    "pins.topics.1": [false, [8, -1], [8, "0"], [8, 4], [8, 0], [8, 0]],
  });
  assert.deepEqual(db.list(), [
    [8, 1, 2],
    [8, 0],
  ]);
});
test("跨则联练仅关联既有国考题，未增加错题本记录", () => {
  const q = bank.find((v) => v.id === "GX-6f788e9c04ae0bb9");
  assert.equal(tests.length, 13);
  assert.equal(tests[0][1], q.stem);
  assert.deepEqual(tests[0][2], q.options);
  assert.equal("ABCD"[tests[0][3]], q.answer);
  for (const [n, stem, options, ans, why] of tests) assert.ok(meta[n - 1] && stem && options[ans] && why);
});
