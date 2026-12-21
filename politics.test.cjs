"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Quiz = require("./core.js");
const { bank } = require("./check-questions.cjs");
const Politics = require("./politics.js");
const pack = require("./politics.json");
const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function reader() {
  return Politics.create({
    bank,
    pack,
    esc,
    previous: () => undefined,
    button: (key, label, cls, attrs) =>
      `<button data-action="${key}" class="${cls}" ${attrs}>${label}</button>`,
    attr: (key, value) => `data-${key}="${esc(value)}"`,
  });
}
const { lessons, items } = reader();

test("2027 行政执法卷原卷顺序、固定选项和判分", () => {
  assert.equal(items.length, 20);
  assert.equal(items.map((q) => q.answer).join(""), "CBCABADADBBDADCDCCBA");
  assert.equal(new Set(items.map((q) => q.chapter)).size, 6);
  assert.equal(
    items.every((q) => q.subject === "政治理论" && !Quiz.eligible(q)),
    true,
  );
  const s = Quiz.create(items, "政治理论", "all", true);
  const state = { current: s, prefs: Quiz.preferences(), marks: {}, history: [] };
  for (const [i, q] of items.entries()) {
    assert.equal(lessons.get(q.id).number, i + 1);
    assert.ok(q.source.endsWith(`第${i + 1}题`));
    assert.equal(s.order[q.id], "ABCD");
    Quiz.select(s, q, q.answer);
  }
  assert.deepEqual(s.grades, {});
  Quiz.finish(state, new Map(items.map((q) => [q.id, q])));
  assert.equal(Quiz.summary(s).right.length, 20);
  assert.equal(Object.keys(state.marks).length, 20);
});
test("80 句判断逐条对齐原文，核查选非题和材料没有体现的说法", () => {
  const rows = [...lessons.values()];
  const points = rows.flatMap((l) => l.points);
  assert.equal(points.length, 80);
  assert.equal(points.filter((p) => p.fix).length, 43);
  assert.deepEqual(
    rows.filter((l) => l.mode === "negative").map((l) => l.number),
    [2, 4, 8, 11],
  );
  assert.deepEqual(
    rows.flatMap((l) => l.points.filter((p) => p.unsupported).map((p) => [l.number, p.label])),
    [
      [14, "③"],
      [15, "③"],
    ],
  );
  for (const l of rows) {
    const { q } = l;
    assert.equal(l.points.length, 4);
    assert.equal(Object.keys(q.optionAnalysis).join(""), "ABCD");
    l.points.forEach((p, i) => {
      if (l.isGroup) assert.equal(p.label + p.text, q.stem.split("\n")[i + 1]);
      else assert.equal(p.text, q.options[i]);
      assert.ok(p.terms.every((k) => p.text.includes(k)));
      assert.ok(p.why.length > 10);
      if (p.fix) assert.match(p.fix, /\*[^*]+\*/);
    });
    assert.equal(l.traps.map((line) => line.replaceAll("*", "")).join("\n"), q.trap);
  }
});
test("红蓝标注、83 条背诵、40 条陷阱、拓展和每题两道广西自拟题", () => {
  let cards = 0;
  for (const l of lessons.values()) {
    cards += l.cards.length;
    assert.equal(l.traps.length, 2);
    assert.ok(l.more.length && l.more.every((section) => section.lines.length));
    for (const text of [
      ...l.cards,
      ...l.traps,
      ...l.more.flatMap((m) => m.lines),
      l.gx.reason,
      l.gx.solution,
    ]) {
      assert.match(text, /\*[^*]+\*/);
      assert.equal(text.split("*").length % 2, 1);
    }
    assert.equal(typeof l.gx.correct, "boolean");
    assert.ok(l.gx.test && l.gx.prompt && l.gx.kind && l.gx.history.length);
    for (const ref of [...l.gx.history, ...l.refs.map((k) => pack.sources[k])]) {
      assert.ok(ref.label);
      const url = new URL(ref.url);
      assert.equal(url.protocol, "https:");
      assert.ok(!url.password && !url.username);
      assert.doesNotMatch(url.search, /token|session|signature|auth/i);
    }
  }
  assert.equal(cards, 83);
  assert.doesNotMatch(JSON.stringify(pack), /粉笔上次|你选了|你用 |你当时|用时|答错了|耗时/);
});
test("第 11、12、16 题的易混搭配可逐条遮词，辨析和拓展均保留", () => {
  const pairs = [
    [11, "赋能产业创新", "应用导向"],
    [11, "基础前沿科研项目", "创新导向"],
    [11, "应用性基础研究", "市场导向"],
    [12, "安全架构", "均衡、有效、可持续"],
    [12, "安全观", "共同、综合、合作、可持续"],
    [12, "和平外交政策", "独立自主"],
    [12, "经济全球化", "普惠包容"],
    [12, "世界多极化", "平等有序"],
    [16, "用什么检验认识", "实践"],
    [16, "真理的绝对性寓于", "相对性"],
    [16, "矛盾的普遍性寓于", "特殊性"],
    [16, "共性寓于", "个性"],
    [16, "文化的世界性存在于", "民族性"],
  ];
  for (const [number, clue, answer] of pairs) {
    const l = lessons.get(items[number - 1].id);
    const card = l.cards.find((text) => text.includes(clue));
    assert.ok(card, clue);
    assert.deepEqual(card.split("*").filter((_, i) => i % 2), [answer], clue);
    assert.match(l.more[0].title, /辨析/);
    assert.ok(l.more.some((m) => m.title.includes("拓展必背")));
  }
});
test("计分作答前不泄露解析，判分后所有同号错句均有订正", () => {
  const renderer = reader();
  const s = Quiz.create(items, "政治理论");
  for (const q of items) {
    const locked = renderer.sheet(q, s, "原始选项", "");
    assert.match(locked, /原始选项/);
    assert.doesNotMatch(locked, /pol-red|pol-blue|pol-tabs|逐项订正|正确答案/);
    s.grades[q.id] = { pick: "A", answer: q.answer, right: q.answer === "A" };
    const html = renderer.sheet(q, s, "原始选项", "答案区");
    assert.equal(html.match(/class="pol-why"/g).length, 4);
    assert.equal(html.match(/✅ 正确/g).length, 4);
    const parts = html.split('<div class="pol-point">').slice(1);
    for (const [i, p] of lessons.get(q.id).points.entries()) {
      const point = parts[i].split("</div>")[0];
      assert.ok(point.includes(esc(p.why)));
      assert.equal(point.split("<span>" + p.label + "</span>").length, p.fix ? 3 : 2);
      assert.match(point, /class="pol-red"/);
      assert.equal(point.includes('class="pol-blue"'), !!p.fix);
      assert.equal(point.includes("材料未体现"), !!p.unsupported);
    }
  }
});
test("错位订正和更改答案不能静默通过", () => {
  const q = items[0],
    row = pack.questions[q.id];
  assert.throws(() => Politics.lesson({ ...q, answer: "B" }, row), /顺序和答案/);
  assert.throws(() => Politics.lesson(q, { ...row, points: row.points.slice().reverse() }), /未对齐/);
});
