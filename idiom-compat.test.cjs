"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Data = require("./idiom-data.js");
const Study = require("./idiom-study.js");

const retired = "zhong-wang";
const options = ["测试甲", "测试乙"];
const group = {
  id: "local-test",
  category: "测试",
  contrast: "测试",
  words: options.map((term) => ({
    term,
    meaning: "测试",
    tone: "测试",
    usage: "测试",
    collocation: "测试",
    example: "测试",
    trap: "测试",
  })),
  drills: [{ sentence: "测试＿＿＿＿。", answer: options[0], reason: "测试" }],
};
const row = (id) => ({ id, sentence: group.drills[0].sentence, options });
const answered = (id) => ({ ...row(id), pick: options[1], answer: options[0], time: 100, reason: "测试" });
const current = (index, ...rows) => ({ title: "测试", rows, index });

test("旧词库清空时保留笔记和历史，取消只含下线组的练习", () => {
  const state = Study.fresh();
  state.marks[retired] = { note: "旧笔记", star: true };
  state.history.push(answered(retired));
  state.current = current(0, row(retired));
  const restored = Study.check(state, []);
  assert.equal(restored.current, null);
  assert.equal(restored.marks[retired].note, "旧笔记");
  assert.equal(restored.marks[retired].star, true);
  assert.deepEqual(restored.history, state.history);
  assert.deepEqual(Study.check(restored, []), restored);
  assert.throws(() => Study.check({ ...state, history: [answered("unknown")] }, []));
  assert.throws(() => Study.check({ ...state, marks: { unknown: {} } }, []));
});

test("混合练习跳过下线组，继续尚未完成的私人练习，已完成则结束", () => {
  const state = Study.fresh();
  const restore = (session) => Study.check({ ...state, current: session }, [group]).current;
  const local = row(group.id);
  assert.deepEqual(restore(current(1, answered(retired), local)), current(0, local));
  assert.deepEqual(restore(current(0, row(retired), local)), current(0, local));
  assert.deepEqual(restore(current(0, answered(group.id), row(retired))), current(0, answered(group.id)));
  assert.equal(restore(current(1, answered(group.id), row(retired))), null);
  assert.throws(() => restore(current(0, row("unknown"))));
});

test("已存原题可引用下线编号，备份可往返，新包仍须引用有效组", () => {
  const archived = { id: "old", groupId: retired, text: "旧原题", focus: options };
  const old = { ...Data.empty(), originals: [archived] };
  const restored = Data.restore([], old);
  assert.deepEqual(restored, old);
  const local = { id: "new", groupId: group.id, text: "新原题" };
  const merged = Data.merge([], restored, { ...Data.empty(), groups: [group], originals: [local] });
  assert.deepEqual(merged.originals, [archived, local]);
  assert.deepEqual(Data.restore([], JSON.parse(JSON.stringify(merged))), merged);
  assert.throws(() => Data.merge([], Data.empty(), old));
  for (const invalid of [{ groupId: "missing" }, { focus: [false] }, { image: "untrusted" }]) {
    assert.throws(() => Data.restore([], { ...old, originals: [{ ...archived, ...invalid }] }));
  }
});
