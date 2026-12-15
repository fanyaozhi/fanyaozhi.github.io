"use strict";
// 按组排期，记录实际题干和选项，让增加新题后的历史回看保留原貌。
const IdiomStudy = ((quiz, data) => {
  const fresh = () => ({ version: 1, kind: "idiom-study", marks: {}, history: [], current: null });
  const terms = (g) => g.words.map((w) => w.term);
  const due = (state, group) => !(state.marks[group.id]?.due > Date.now());
  function focusWords(pack, id) {
    return [...new Set(pack.originals.filter((r) => r.groupId === id).flatMap((r) => r.focus || []))];
  }
  function nextDrill(state, pack, g) {
    const focus = focusWords(pack, g.id);
    const targeted = g.drills.filter((d) => focus.includes(d.answer));
    const drills = targeted.length ? targeted : g.drills;
    const last = new Map();
    for (const h of state.history) {
      if (h.id === g.id && !last.has(h.sentence)) last.set(h.sentence, h.time);
    }
    const oldest = Math.min(...drills.map((d) => last.get(d.sentence) || 0));
    const d = quiz.shuffled(drills.filter((d) => (last.get(d.sentence) || 0) === oldest))[0];
    return { id: g.id, sentence: d.sentence, options: quiz.shuffled(d.options || terms(g)) };
  }
  function begin(state, pack, groups, title) {
    if (!groups.length) return;
    state.current = { title, rows: groups.map((g) => nextDrill(state, pack, g)), index: 0 };
  }
  const active = (state) => state.current?.rows[state.current.index];
  function answer(state, group, pick, prefs, now = Date.now()) {
    const row = active(state);
    if (!row || row.id !== group.id || row.pick || !row.options.includes(pick)) return;
    const drill = group.drills.find((d) => d.sentence === row.sentence);
    if (!drill) return;
    Object.assign(row, { pick, answer: drill.answer, time: now, reason: drill.reason });
    quiz.record((state.marks[group.id] ||= {}), pick === row.answer, prefs, now);
    state.history.unshift({ ...row });
  }
  function check(raw, groups) {
    const fail = () => {
      throw Error("成语本记录与当前词库不匹配或文件损坏");
    };
    if (raw?.version !== 1 || raw.kind !== "idiom-study" || !Array.isArray(raw.history)) fail();
    const next = fresh();
    next.marks = quiz.checkedState({ ...raw, history: [], current: null }, next.kind).marks;
    const byId = new Map(groups.map((g) => [g.id, g]));
    if (Object.keys(next.marks).some((id) => !byId.has(id) && !data.isRetired(id))) fail();
    function readRow(row, done) {
      const g = byId.get(row?.id);
      if (
        (!g && !data.isRetired(row?.id)) ||
        typeof row.sentence !== "string" ||
        !Array.isArray(row.options) ||
        row.options.length < 2 ||
        row.options.length > 8 ||
        new Set(row.options).size !== row.options.length ||
        row.options.some(
          (word) => typeof word !== "string" || !word.trim() || (g && !terms(g).includes(word)),
        )
      )
        fail();
      const out = { id: row.id, sentence: row.sentence, options: row.options };
      if (done) {
        if (
          !out.options.includes(row.pick) ||
          !out.options.includes(row.answer) ||
          typeof row.reason !== "string" ||
          !Number.isSafeInteger(row.time) ||
          row.time <= 0 ||
          row.time >= 8640000000000000
        )
          fail();
        Object.assign(out, { pick: row.pick, answer: row.answer, time: row.time, reason: row.reason });
      } else if (
        row.pick ||
        (g && !g.drills.some((d) => d.sentence === row.sentence && out.options.includes(d.answer)))
      )
        fail();
      return out;
    }
    next.history = raw.history.map((r) => readRow(r, true));
    const c = raw.current;
    if (c !== null) {
      if (
        !Array.isArray(c?.rows) ||
        !c.rows.length ||
        typeof c.title !== "string" ||
        !Number.isInteger(c.index) ||
        c.index < 0 ||
        c.index >= c.rows.length
      )
        fail();
      // 已答记录仍在 history。只从未结束的练习中排除下线组，保留私人组的进度。
      const rows = [];
      let index = 0;
      c.rows.forEach((r, i) => {
        const row = readRow(r, i < c.index || (i === c.index && !!r?.pick));
        if (!byId.has(row.id)) return;
        rows.push(row);
        if (i < c.index) index++;
      });
      if (index < rows.length) next.current = { rows, title: c.title, index };
    }
    return next;
  }
  return { fresh, check, terms, begin, answer, active, due, focusWords };
})(
  typeof module === "undefined" ? Quiz : require("./core.js"),
  typeof module === "undefined" ? IdiomData : require("./idiom-data.js"),
);
if (typeof module !== "undefined") module.exports = IdiomStudy;
