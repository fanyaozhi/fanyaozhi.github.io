"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Q = require("./core.js");
const questions = Q.validate(
  ["single", "multiple", "judge"].map((type, i) => ({
    id: `test-${i}`,
    type,
    subject: "科目",
    chapter: "章节",
    stem: `题干${i + 1}`,
    options: type === "judge" ? ["正确", "错误"] : [1, 2, 3, 4].map((n) => `选项${n}`),
    answer: type === "multiple" ? ["A", "C"] : ["B"],
    analysis: "解析",
  })),
);
const [one, multi, judge] = questions;
const map = new Map(questions.map((q) => [q.id, q]));
const fresh = () => ({
  kind: "examples",
  version: 1,
  history: [],
  marks: {},
  prefs: Q.preferences(),
  current: Q.create(questions, "测试", "each", true),
});
function answer(state, q, canonical) {
  const s = state.current;
  for (const letter of Q.display(s.order[q.id], canonical)) Q.select(s, q, letter);
  Q.grade(state, q);
}
test("校验公开题库，允许正式题和示例题均为空", () => {
  require("./check-questions.cjs");
  assert.deepEqual(Q.validate([]), []);
  assert.deepEqual(Q.validate([], true), []);
});
test("打乱选项后的判分、解析和备份按题目原序关联", () => {
  const state = fresh(),
    s = state.current;
  s.order[multi.id] = "CBDA";
  answer(state, multi, "AC");
  assert.equal(Q.display(s.order[multi.id], s.grades[multi.id].answer), "AD");
  assert.equal(s.grades[multi.id].right, true);
  const copy = Q.checkedState(JSON.parse(JSON.stringify(state)), state.kind);
  assert.equal(copy.current.order[multi.id], "CBDA");
  assert.equal(copy.current.grades[multi.id].pick, "AC");
  Q.select(s, multi, "A");
  Q.grade(state, multi);
  assert.equal(state.marks[multi.id].attempts, 1);
});
test("不打乱判断题、组合选项及显式禁止乱序的题目", () => {
  assert.equal(Q.eligible(judge), false);
  assert.equal(Q.eligible({ ...one, options: ["甲", "乙", "以上都对"] }), false);
  assert.equal(Q.eligible({ ...one, shuffle: false }), false);
  assert.equal(Q.eligible({ ...one, analysis: "A项正确" }), false);
  assert.equal(Q.eligible(one), true);
});
test("多选漏选或多选均不得分，未答单独统计", () => {
  for (const pick of ["A", "ABC"]) {
    const state = fresh();
    answer(state, multi, pick);
    answer(state, one, "B");
    const report = Q.summary(Q.finish(state, map));
    assert.deepEqual(report.wrong, [multi.id]);
    assert.deepEqual(report.skipped, [judge.id]);
    assert.equal(report.percent, "50%");
    assert.equal(state.marks[judge.id], undefined);
    assert.equal(state.marks[multi.id].attempts, 1);
  }
});
test("整组练习先改选再交卷，已选多选可以撤销", () => {
  const state = fresh(),
    s = (state.current = Q.create(questions, "整组", "all"));
  Q.select(s, one, "A");
  Q.select(s, one, "B");
  Q.select(s, multi, "A");
  Q.select(s, multi, "A");
  assert.deepEqual(s.grades, {});
  const report = Q.summary(Q.finish(state, map));
  assert.equal(report.percent, "100%");
  assert.deepEqual(report.skipped, [multi.id, judge.id]);
  assert.equal(state.marks[multi.id], undefined);
  assert.equal(Q.previous(state.history, one.id).pick, "B");
});
test("三次答对后自动掌握，再次答错后次日重练", () => {
  const state = fresh();
  for (const days of [3, 7, 15, 1]) {
    state.current = Q.create([one], "复习");
    answer(state, one, days === 1 ? "C" : "B");
    const m = state.marks[one.id];
    assert.equal(m.due, Q.after(days, m.last));
    assert.equal(m.mastered, days === 15);
    Q.finish(state, map);
  }
  assert.equal(state.marks[one.id].streak, 0);
  assert.equal(Q.previous(state.history, one.id).wrong, 1);
  Q.master(state.marks[one.id], true, state.prefs);
  assert.equal(state.marks[one.id].mastered, true);
});
test("拒绝不兼容或损坏的备份", () => {
  const state = fresh();
  assert.throws(() => Q.checkedState(state, "gx-course"));
  state.current.order[one.id] = "CCAB";
  assert.throws(() => Q.checkedState(state, "examples"));
});
test("题库校验覆盖题号、重复题、答案和分组路径", () => {
  const q = { ...one, id: "EX-001", answer: ["B"] };
  assert.equal(Q.validate([q])[0].answer, "B");
  assert.throws(() => Q.validate([q, q]));
  assert.throws(() => Q.validate([q, { ...q, id: "EX-002" }]));
  assert.throws(() => Q.validate([{ ...q, answer: ["E"] }]));
  assert.throws(() => Q.validate([{ ...q, type: "multiple" }]));
  assert.throws(() => Q.files({ files: ["../secret.json"] }));
  assert.equal(Q.files({ files: ["question-bank/学科/章节-01.json"] }).length, 1);
});
test("图推专项原图、选项和题下图解一一对应，开启乱序后仍按原序判分", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const { bank } = require("./check-questions.cjs");
  const expected = {
    "TP-GS2024-72": "C", "TP-ZJ2026C-68": "D", "TP-QH2024-72": "C",
    "TP-TJ2025-68": "B", "TP-SH2025B-63": "D", "TP-XJ2025-68": "B",
    "TP-ZJ2025C-67": "A",
  };
  const rows = bank.filter((q) => Object.hasOwn(expected, q.id));
  assert.equal(rows.length, Object.keys(expected).length);
  const state = fresh();
  state.current = Q.create(rows, "图形推理", "each", true);
  for (const q of rows) {
    assert.equal(q.chapter, "图形推理");
    assert.equal(q.shuffle, false);
    assert.equal(state.current.order[q.id], "ABCD");
    const base = q.id.slice(3).toLowerCase();
    const checkImage = (text, kind) => {
      const file = "question-bank/figures/reasoning/" + base + "-" + kind + ".png";
      const lines = text.split("\n").filter((s) => s.startsWith("!["));
      assert.equal(lines.length, 1);
      assert.ok(lines[0].endsWith("](" + file + ")"));
      const bytes = fs.readFileSync(path.join(__dirname, file));
      assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    };
    checkImage(q.stem, "stem");
    checkImage(q.analysis, "answer");
    if (!q.stem.includes("分为两类")) q.options.forEach((o, i) => checkImage(o, "abcd"[i]));
    assert.deepEqual(Object.keys(q.optionAnalysis), [..."ABCD"]);
    answer(state, q, expected[q.id]);
    assert.equal(state.current.grades[q.id].right, true);
  }
});
