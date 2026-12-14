"use strict";
const Quiz = (() => {
  const types = { single: "单选题", multiple: "多选题", judge: "判断题" };
  const validId = (id) =>
    typeof id === "string" && /^[a-zA-Z0-9][A-Za-z0-9_-]{0,79}$/.test(id) && !(id in Object.prototype);
  const letters = (n) => "ABCDEFGH".slice(0, n);
  const nonempty = (x) => typeof x === "string" && x.trim().length;
  const normalize = (s) => s.normalize("NFKC").replace(/\s+/g, "");
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  function files(manifest) {
    const list = manifest?.files;
    if (
      !Array.isArray(list) ||
      list.some(
        (p) =>
          typeof p !== "string" || !/^question-bank\/(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_-]+\.json$/u.test(p),
      ) ||
      new Set(list).size !== list.length
    )
      throw Error("bank.json 中的题库路径无效或重复");
    return list;
  }
  function validate(bank, demo = false) {
    if (!Array.isArray(bank)) throw Error("题库应为数组");
    const ids = new Set(),
      texts = new Set();
    return bank.map((q, i) => {
      const fail = (msg) => {
        throw Error("第 " + (i + 1) + " 条（" + (q?.id || "缺编号") + "）" + msg);
      };
      if (!validId(q?.id) || ids.has(q.id) || q.id.startsWith("demo-") !== demo) fail("题号无效或重复");
      ids.add(q.id);
      for (const key of ["subject", "chapter", "type", "stem", "analysis"])
        if (!nonempty(q[key])) fail("请检查 " + key);
      for (const key of ["source", "trap", "material", "legalBasis", "createdAt"])
        if (q[key] !== undefined && !nonempty(q[key])) fail("请检查 " + key);
      if (q.tags !== undefined && (!Array.isArray(q.tags) || !q.tags.every(nonempty))) fail("考点标签无效");
      if (q.shuffle !== undefined && typeof q.shuffle !== "boolean") fail("shuffle 必须为布尔值");
      if (!Object.hasOwn(types, q.type)) fail("题型无效");
      const opts = q.options;
      if (!Array.isArray(opts) || opts.length < 2 || opts.length > 8 || !opts.every(nonempty))
        fail("请给出 2 至 8 个选项");
      if (new Set(opts.map(normalize)).size !== opts.length) fail("选项有重复");
      if (q.type === "judge" && opts.join("|") !== "正确|错误") fail("判断题的选项应依次为正确、错误");
      const abc = letters(opts.length);
      if (
        !Array.isArray(q.answer) ||
        !q.answer.length ||
        q.answer.some((x) => typeof x !== "string" || x.length !== 1 || !abc.includes(x)) ||
        new Set(q.answer).size !== q.answer.length
      )
        fail("答案缺失、重复或越界");
      if ((q.type === "multiple") !== q.answer.length > 1) fail("答案个数与题型不符");
      if (
        q.optionAnalysis !== undefined &&
        (!object(q.optionAnalysis) ||
          Object.entries(q.optionAnalysis).some(
            ([k, v]) => k.length !== 1 || !abc.includes(k) || !nonempty(v),
          ))
      )
        fail("逐项解析有误");
      const text = JSON.stringify([
        normalize(q.material || ""),
        normalize(q.stem),
        ...opts.map(normalize).sort(),
      ]);
      if (texts.has(text)) fail("材料、题干和选项与已有题目重复");
      texts.add(text);
      return { ...q, answer: [...q.answer].sort().join("") };
    });
  }
  function shuffled(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function eligible(q) {
    return (
      q.type !== "judge" &&
      q.shuffle !== false &&
      !q.options.some((x) => /以上|上述|均不|均是|均对/.test(x)) &&
      !/以上(?:[各选说叙答几三四五两六七八]|皆|全|均|都)|上述各项|下列各项均|前[两三四]项|[A-H][、和与项]|[选答]项?[A-H]|[A-H]正确|[A-H]错|[A-H][.．、：:]/.test(
        [
          q.stem,
          ...q.options,
          q.analysis,
          q.trap,
          q.legalBasis,
          ...Object.values(q.optionAnalysis || {}),
        ].join("\n"),
      )
    );
  }
  function create(questions, title, mode = "each", shuffle = false) {
    const order = {};
    for (const q of questions) {
      const abc = letters(q.options.length);
      order[q.id] = shuffle && eligible(q) ? shuffled(abc).join("") : abc;
    }
    return {
      ids: questions.map((q) => q.id),
      title,
      mode,
      shuffle,
      order,
      index: 0,
      picks: {},
      grades: {},
      times: {},
    };
  }
  // 选择、判分和历史始终使用题库原始字母。屏幕显示时才按本轮次序映射。
  const display = (order, pick) =>
    [...order].map((key, i) => (pick?.includes(key) ? letters(8)[i] : "")).join("");
  function select(s, q, visible) {
    const key = s.order[q.id]?.[letters(8).indexOf(visible)];
    if (s.finished || s.grades[q.id] || !key) return;
    const pick = s.picks[q.id] || "";
    if (q.type !== "multiple") s.picks[q.id] = key;
    else s.picks[q.id] = pick.includes(key) ? pick.replace(key, "") : [...pick, key].sort().join("");
  }
  const defaults = {
    font: 17,
    theme: "light",
    layout: "one",
    mode: "each",
    shuffle: true,
    split: true,
    streak: 3,
    frequent: 3,
    days: [1, 3, 7, 15],
  };
  function preferences(o = {}) {
    const p = { ...defaults };
    if (!object(o)) return p;
    for (const [k, values] of Object.entries({
      theme: ["light", "dark"],
      layout: ["one", "list"],
      mode: ["each", "all"],
      font: [16, 17, 18, 20],
    }))
      if (values.includes(o[k])) p[k] = o[k];
    for (const k of ["shuffle", "split"]) if (typeof o[k] === "boolean") p[k] = o[k];
    for (const k of ["streak", "frequent"])
      if (Number.isInteger(o[k]) && o[k] >= 1 && o[k] <= 10) p[k] = o[k];
    if (
      Array.isArray(o.days) &&
      o.days.length === 4 &&
      o.days.every((v) => Number.isInteger(v) && v >= 1 && v <= 365)
    )
      p.days = o.days;
    return p;
  }
  function after(days, now = Date.now()) {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + days);
    return +date;
  }
  function master(m, value, prefs, now = Date.now()) {
    m.mastered = value;
    m.due = value ? after(prefs.days[3], now) : 0;
    if (!value) m.streak = 0;
  }
  function grade(state, q, now = Date.now()) {
    const s = state.current,
      id = q.id,
      pick = s.picks[id];
    if (s.finished || !pick || s.grades[id]) return;
    const right = pick === q.answer;
    s.grades[id] = { pick, answer: q.answer, right };
    record((state.marks[id] ||= {}), right, state.prefs, now);
  }
  function record(m, right, p, now = Date.now()) {
    m.attempts = (m.attempts || 0) + 1;
    m.wrong = (m.wrong || 0) + Number(!right);
    m.streak = right ? (m.streak || 0) + 1 : 0;
    m.mastered = right && (!!m.mastered || m.streak >= p.streak);
    m.due = after(p.days[m.mastered ? 3 : Math.min(2, m.streak)], now);
    m.last = now;
  }
  function finish(state, byId) {
    const s = state.current;
    if (!s || s.finished) return;
    for (const id of s.ids) grade(state, byId.get(id));
    s.finished = Date.now();
    state.history.unshift(s);
    state.current = null;
    return s;
  }
  function summary(s) {
    const right = s.ids.filter((id) => s.grades[id]?.right);
    const wrong = s.ids.filter((id) => s.grades[id]?.right === false);
    const skipped = s.ids.filter((id) => !s.grades[id]);
    const ms = s.ids.reduce((n, id) => n + (s.times[id] || 0), 0);
    const count = right.length + wrong.length;
    return {
      right,
      wrong,
      skipped,
      ms,
      percent: count ? Math.round((right.length * 100) / count) + "%" : "—",
    };
  }
  function previous(history, id) {
    const past = history.map((s) => s.grades[id]).filter(Boolean);
    return { pick: past[0]?.pick, wrong: past.filter((g) => !g.right).length, count: past.length };
  }
  function checkedState(raw, kind) {
    const bad = () => {
      throw Error("记录格式或题库类型不匹配，无法读取。");
    };
    const number = (x) => Number.isSafeInteger(x) && x >= 0 && x < 8640000000000000;
    if (raw?.version !== 1 || raw.kind !== kind || !object(raw.marks) || !Array.isArray(raw.history)) bad();
    const marks = {};
    for (const [id, m] of Object.entries(raw.marks)) {
      if (!validId(id) || !object(m) || typeof (m.note ?? "") !== "string") bad();
      const clean = (marks[id] = { note: m.note || "", star: !!m.star, mastered: !!m.mastered });
      for (const k of ["wrong", "attempts", "last", "due", "streak"]) {
        if (!number(m[k] ?? 0)) bad();
        clean[k] = m[k] || 0;
      }
      if (clean.wrong > clean.attempts || clean.streak > clean.attempts) bad();
    }
    function readSession(s, done) {
      if (
        !object(s) ||
        !Array.isArray(s.ids) ||
        !s.ids.length ||
        !s.ids.every(validId) ||
        new Set(s.ids).size !== s.ids.length ||
        !["all", "each"].includes(s.mode) ||
        !nonempty(s.title) ||
        !Number.isInteger(s.index) ||
        s.index < 0 ||
        s.index >= s.ids.length ||
        !object(s.grades) ||
        !object(s.times) ||
        !object(s.picks) ||
        !object(s.order)
      )
        bad();
      const copy = create([], s.title, s.mode, !!s.shuffle);
      copy.ids = s.ids;
      copy.index = s.index;
      if (done) {
        if (!number(s.finished) || !s.finished) bad();
        copy.finished = s.finished;
      }
      for (const id of s.ids) {
        const time = s.times[id] ?? 0,
          pick = s.picks[id] ?? "",
          g = s.grades[id],
          order = s.order[id];
        if (
          typeof order !== "string" ||
          order.length < 2 ||
          [...order].sort().join("") !== letters(order.length)
        )
          bad();
        const valid = (val) =>
          typeof val === "string" &&
          [...letters(order.length)].filter((x) => val.includes(x)).join("") === val;
        if (!Number.isFinite(time) || time < 0 || !valid(pick)) bad();
        copy.times[id] = time;
        copy.picks[id] = pick;
        copy.order[id] = order;
        if (g) {
          if (!pick || g.pick !== pick || !g.answer || !valid(g.answer)) bad();
          copy.grades[id] = { pick, answer: g.answer, right: pick === g.answer };
        } else if (done && pick) bad();
      }
      return copy;
    }
    return {
      version: 1,
      kind,
      marks,
      prefs: preferences(raw.prefs),
      current: raw.current ? readSession(raw.current, false) : null,
      history: raw.history.map((s) => readSession(s, true)),
    };
  }
  return {
    types,
    letters,
    files,
    validate,
    shuffled,
    eligible,
    display,
    create,
    select,
    grade,
    record,
    finish,
    summary,
    previous,
    checkedState,
    preferences,
    master,
    after,
  };
})();
if (typeof module !== "undefined") module.exports = Quiz;
