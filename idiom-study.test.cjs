"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Quiz = require("./core.js");
const Data = require("./idiom-data.js");
const S = require("./idiom-study.js");
const groups = Data.validateGroups(
  [["甲乙丙丁", "乙丙丁甲"], ["丙丁甲乙", "丁甲乙丙"]].map((terms, i) => ({
    id: `test-${i}`,
    category: "分类",
    contrast: "辨析",
    words: terms.map((term) => ({
      term,
      meaning: "释义",
      tone: "中性",
      usage: "用法",
      collocation: "搭配",
      example: `例句${term}`,
      trap: "易错点",
    })),
    drills: [...terms, ...terms].map((answer, j) => ({
      sentence: `题干${i}-${j}＿＿＿＿`,
      answer,
      reason: "解析",
    })),
  })),
);
const g = groups[0];
const prefs = Quiz.preferences();
const pack = Data.empty();
const roundTrip = (state) => S.check(JSON.parse(JSON.stringify(state)), groups);

test("公开词库每个词有至少两个语境，练习句和例句分开", () => {
  const publicGroups = Data.validateGroups(require("./idioms.json"));
  const lines = new Set(publicGroups.flatMap((group) => group.words.map((w) => w.example)));
  for (const group of publicGroups) {
    for (const term of S.terms(group)) assert.ok(group.drills.filter((d) => d.answer === term).length >= 2);
    for (const d of group.drills) {
      const line = d.sentence.replace("＿＿＿＿", d.answer);
      assert.ok(!lines.has(line));
      lines.add(line);
    }
  }
});
test("空词库可以恢复空进度，开始复习不会创建空练习", () => {
  const empty = Data.validateGroups([]);
  const state = S.check(S.fresh(), empty);
  S.begin(state, pack, empty, "复习");
  assert.deepEqual(state, S.fresh());
});
test("先尝试所有新语境，乱序按词名判分，重复点击不重复排期", () => {
  let state = S.fresh();
  const now = Date.now(),
    seen = new Set();
  for (let i = 0; i < g.drills.length; i++) {
    S.begin(state, pack, [g], "单组练习");
    state = roundTrip(state);
    const row = S.active(state);
    assert.ok(!seen.has(row.sentence));
    seen.add(row.sentence);
    const answer = g.drills.find((d) => d.sentence === row.sentence).answer;
    const wrong = row.options.find((t) => t !== answer);
    S.answer(state, g, answer, prefs, now + i);
    S.answer(state, g, wrong, prefs, now + i);
    assert.equal(state.marks[g.id].attempts, i + 1);
    assert.equal(state.marks[g.id].due, Quiz.after([3, 7, 15][Math.min(i, 2)], now + i));
    state = roundTrip(state);
    assert.equal(state.history.length, i + 1);
    assert.equal(S.active(state).pick, answer);
  }
  assert.equal(state.marks[g.id].mastered, true);
  S.begin(state, pack, [g], "抽查");
  const row = S.active(state);
  const bad = row.options.find((t) => g.drills.find((d) => d.sentence === row.sentence).answer !== t);
  S.answer(state, g, bad, prefs, now + 100);
  assert.equal(state.marks[g.id].mastered, false);
  assert.equal(state.marks[g.id].due, Quiz.after(1, now + 100));
});
test("四项全收，默认以正确项、误选项为重点，明确指定则覆盖默认", () => {
  const group = { ...g, words: [...g.words, ...groups[1].words], drills: [...g.drills, ...groups[1].drills] };
  const [answer, picked, only] = S.terms(group);
  for (const focus of [undefined, [only]]) {
    const original = {
      id: "original-1",
      groupId: g.id,
      text: "演示原题",
      answer,
      picked,
      ...(focus ? { focus } : {}),
    };
    const privateData = Data.merge([group], pack, { ...pack, originals: [original] });
    const state = S.fresh();
    const seen = new Set();
    for (let i = 0; i < 6; i++) {
      S.begin(state, privateData, [group], "新语境");
      const row = S.active(state);
      assert.equal(row.options.length, 4);
      const chosen = group.drills.find((d) => d.sentence === row.sentence).answer;
      seen.add(chosen);
      S.answer(state, group, chosen, prefs, i + 1);
    }
    assert.deepEqual(seen, new Set(focus || [answer, picked]));
  }
});
test("中途恢复保留答题、笔记、收藏、当前顺序，拒绝损坏的进度", () => {
  const state = S.fresh();
  S.begin(state, pack, groups, "复习");
  S.answer(state, g, S.active(state).options[0], prefs);
  state.current.index++;
  Object.assign(state.marks[g.id], { star: true, note: "记忆" });
  assert.deepEqual(roundTrip(state), state);
  const bad = structuredClone(state);
  bad.current.rows[1].options = ["不在词库", "不在组内"];
  assert.throws(() => roundTrip(bad));
  state.current.index = 10000;
  assert.throws(() => roundTrip(state));
});
