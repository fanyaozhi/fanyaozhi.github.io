"use strict";

function createIdiomBook({
  $,
  esc,
  attr,
  icon,
  button,
  popup,
  close,
  toast,
  go,
  render,
  fail,
  date,
  read,
  dialog,
  prefs,
  page,
}) {
  const S = IdiomStudy;
  let library = [],
    pack = IdiomData.empty(),
    state = S.fresh(),
    db,
    error = "";
  let groups = [],
    byId = new Map(),
    selected,
    summary,
    dailyOffset = 0;
  const filters = { query: "", category: "", tab: "all" };
  let subset = [],
    candidate,
    proposal;
  const originals = (g) => pack.originals.filter((r) => r.groupId === g.id);
  const mark = (g) => state.marks[g.id] || {};
  const due = (g) => S.due(state, g);
  const idAttr = (g) => attr("id", g.id);
  const title = (g) => S.terms(g).map(esc).join("、");
  const startOfDay = () => Quiz.after(0);

  function index() {
    groups = pack.groups.concat(library);
    byId = new Map(groups.map((g) => [g.id, g]));
    dailyOffset = 0;
  }
  function canOpen(target, id) {
    if (target === "compare") {
      selected = byId.get(id);
      return !!selected;
    }
    if (target === "summary") return !!summary;
    if (target === "drill") return !!state.current;
    return true;
  }
  async function load(storage) {
    try {
      library = IdiomData.validateGroups(await read("idioms.json"));
    } catch {
      error = "成语词库读取失败，请刷新页面重试。";
      return;
    }
    db = storage;
    if (db) {
      try {
        const store = db.transaction("profiles").objectStore("profiles");
        const get = (key) =>
          new Promise((resolve, reject) => {
            const req = store.get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });
        const [saved, savedPack] = await Promise.all([get("idiom-study"), get("idiom-pack")]);
        if (savedPack) pack = IdiomData.restore(library, savedPack);
        if (saved) state = S.check(saved, library.concat(pack.groups));
      } catch {
        db = null;
        error = "读取成语记录失败，未覆盖原数据。请检查词库版本或浏览器存储后重试。";
        fail(error);
      }
    }
    index();
    bind();
  }
  // 仅在导入或恢复时写入截图，日常答题和笔记只更新进度。
  function write(next, nextPack) {
    return new Promise((resolve, reject) => {
      if (!db) return reject(Error("本地存储不可用"));
      const tx = db.transaction("profiles", "readwrite");
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      const store = tx.objectStore("profiles");
      store.put(next, "idiom-study");
      if (nextPack) store.put(nextPack, "idiom-pack");
      tx.commit?.();
    });
  }
  function save() {
    if (db) write(state).catch(() => fail("成语记录保存失败，请在成语本的「私人资料」中导出备份。"));
  }
  function counts() {
    return {
      terms: new Set(groups.flatMap(S.terms)).size,
      total: groups.length,
      unavailable: !!error,
      done: groups.filter((g) => mark(g).last >= startOfDay() && !due(g)).length,
      due: groups.filter(due).length,
      current: !!state.current,
      progress: state.current
        ? "上次已答 " +
          state.current.rows.filter((r) => r.pick).length +
          "/" +
          state.current.rows.length +
          " 题"
        : "",
    };
  }
  function spotlight() {
    if (error) return `<p>${esc(error)}</p>`;
    if (!groups.length)
      return `<div class="pair">成语本还是空的</div>
      <p>收录成语后，这里每天会展示一组易混成语和它们的区别。</p>
      ${button("idioms", "打开成语本" + icon("forward", 17), "detail-link")}`;
    const g = groups[(Math.floor(startOfDay() / 86400000) + dailyOffset) % groups.length];
    return `<div class="pair">${S.terms(g).slice(0, 2).map(esc).join("<i>·</i>")}</div>
      <p>${esc(g.contrast)}</p>
      ${button("i-open", "查看详解" + icon("forward", 17), "detail-link", idAttr(g))}`;
  }
  const tabs = {
    all: "全部",
    due: "待练",
    wrong: "错题",
    star: "收藏",
    note: "有笔记",
    original: "有原题",
    mastered: "已掌握",
  };
  function matches(g) {
    const m = mark(g);
    const visible = {
      all: true,
      due: due(g),
      wrong: m.wrong,
      star: m.star,
      note: m.note,
      original: originals(g).length,
      mastered: m.mastered,
    };
    const kw = filters.query.toLowerCase().trim();
    return (
      visible[filters.tab] &&
      (!filters.category || filters.category === g.category) &&
      (!kw ||
        [
          g.contrast,
          g.category,
          m.note,
          ...g.words.flatMap((w) => Object.values(w)),
          ...originals(g).map((o) => o.text),
        ].some((t) => t?.toLowerCase().includes(kw)))
    );
  }
  function star(g) {
    const starred = !!mark(g).star;
    return button(
      "i-star",
      icon("star", 19),
      "icon-only " + (starred ? "starred" : ""),
      idAttr(g) +
        ` aria-pressed="${starred}" aria-label="${starred ? "取消收藏" : "收藏"}${title(g)}" title="${starred ? "取消收藏" : "收藏本组"}"`,
    );
  }
  function results() {
    subset = groups.filter(matches);
    return `<div class="spread result-label"><small>共 ${subset.length} 组</small>
      ${button("i-filtered", icon("play", 15) + "练习所选范围", "quiet", subset.length ? "" : "disabled")}</div>
      <div class="word-grid">${subset
        .map((g) => {
          const m = mark(g);
          return `<article class="word-tile">
          <header class="spread"><small>${esc(g.category)}</small>${star(g)}</header>
          ${button(
            "i-open",
            `<strong>${S.terms(g)
              .map((t) => "<span>" + esc(t) + "</span>")
              .join("<i>·</i>")}</strong>
          <span class="word-brief">${esc(g.contrast)}</span>`,
            "tile-link",
            idAttr(g),
          )}
          <footer class="row">
            <small class="${m.mastered ? "green" : ""}">${m.mastered ? "已掌握" : !m.attempts ? "未练习" : due(g) ? "待复习" : "巩固中"}</small>
            ${originals(g).length ? icon("lock", 15) : ""}${m.note ? icon("note", 15) : ""}
            ${button("i-single", "练一题" + icon("right", 14), "quiet", idAttr(g))}
          </footer>
        </article>`;
        })
        .join(
          "",
        )}</div>${subset.length ? "" : `<div class="no-match">没有符合条件的成语组。${button("i-clear", "查看全部", "blue")}</div>`}`;
  }
  function shelf() {
    if (!groups.length)
      return `<section class="book-intro card">
      <h1>成语本</h1><p>还没有收录成语。</p>
      <div class="row">${button("i-data", icon("lock", 17) + "私人资料与导入", "btn jade")}</div>
    </section>`;
    const c = counts(),
      cur = state.current;
    return `<section class="book-intro card spread"><div><h1>成语本</h1>
      <p>${cur ? c.progress : "已收录 " + c.terms + " 个成语"}　·　${c.due ? "待复习 " + c.due + " 组" : "今日复习已完成"}</p>
      <div class="row">${button("i-review", icon("play", 16) + (cur ? "继续练习" : c.due ? "开始复习" : "自由练习"), "btn jade")}
      ${button("i-data", icon("lock", 17) + "私人资料", "btn plain")}</div></div></section>
      <section class="card panel bookshelf">
      <div class="row filters"><label class="search">${icon("search")}<input type="search" id="i-search" aria-label="搜索成语" placeholder="搜成语、释义、原题或笔记" value="${esc(filters.query)}"></label>
      <select id="i-category" aria-label="选择分类"><option value="">全部分类</option>
      ${[...new Set(groups.map((g) => g.category))].map((c) => `<option ${filters.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
      <div class="row filter-tabs">${Object.entries(tabs)
        .map(([key, label]) =>
          button("i-tab", label, key === filters.tab ? "selected" : "", attr("tab", key)),
        )
        .join("")}</div>
      <div id="i-results">${results()}</div>
      </section>`;
  }
  function privateRows(g) {
    const list = originals(g);
    if (!list.length) return "";
    return `<details class="private-items"><summary>${icon("lock", 16)}回看私人原题（${list.length}）${icon("down", 16)}</summary>
      ${list
        .map(
          (o, i) => `<div class="source-question"><small>原题 ${i + 1} · 仅本机可见</small>
        ${o.text ? `<p class="prose">${esc(o.text)}</p>` : ""}
        ${o.image ? `<img loading="lazy" src="${o.image}" alt="第 ${i + 1} 道原题截图">` : ""}
        <p>${o.answer ? "正确答案　" + esc(o.answer) : ""}${o.picked ? "　当时选择　" + esc(o.picked) : ""}</p></div>`,
        )
        .join("")}
      </details>`;
  }
  function details(g) {
    const m = mark(g),
      focus = S.focusWords(pack, g.id);
    const wrongs = state.history.filter((h) => h.id === g.id && h.answer !== h.pick);
    return `<section class="card panel comparison">
      <header class="spread"><h2>${esc(g.category)} · 易混辨析</h2>
        <div class="row qtools">${star(g)}${button("i-note", icon("note", 16) + (m.note ? "编辑笔记" : "笔记"), "quiet", idAttr(g))}</div>
      </header>
      <p class="contrast">${esc(g.contrast)}</p>
      ${privateRows(g)}
      ${m.note ? `<p class="prose local-note">我的笔记　${esc(m.note)}</p>` : ""}
      <div class="meanings">${g.words
        .map(
          (
            w,
          ) => `<article><div class="row"><h3>${esc(w.term)}</h3>${focus.includes(w.term) ? '<small class="green">重点</small>' : ""}</div>
      <p>${esc(w.meaning)}</p>
      <dl>${[
        ["色彩", w.tone],
        ["语境", w.usage],
        ["搭配", w.collocation],
        ["例句", w.example],
        ["易错点", w.trap],
      ]
        .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`)
        .join("")}</dl></article>`,
        )
        .join("")}</div>
      <footer class="spread"><small>练习 ${m.attempts || 0} 次 · 答错 ${m.wrong || 0} 次${m.due ? " · " + (due(g) ? "待复习" : new Date(m.due).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) + " 复习") : ""}</small>
        ${button("i-master", icon("tick", 16) + (m.mastered ? "已掌握" : "标为掌握"), m.mastered ? "green" : "quiet", idAttr(g))}</footer>
      ${
        wrongs.length
          ? `<details class="private-items"><summary>历史错题（${wrongs.length}）${icon("down", 16)}</summary>
        ${wrongs.map((h) => `<div class="source-question"><small>${date(h.time)}</small><p>${esc(h.sentence)}</p><p>误选 ${esc(h.pick)}　答案 ${esc(h.answer)}</p><p>${esc(h.reason)}</p></div>`).join("")}</details>`
          : ""
      }
    </section>`;
  }
  const back = () => button("idioms", icon("back", 19) + "成语本", "book-back");
  function compare() {
    return `<div class="reading"><header class="spread page-title">${back()}
      ${button("i-single", icon("play", 16) + "练习这组", "btn jade", idAttr(selected))}</header>${details(selected)}</div>`;
  }
  function drill() {
    const c = state.current,
      r = S.active(state),
      g = byId.get(r.id);
    const right = r.answer === r.pick;
    const choices = r.options
      .map((t, i) => {
        const mine = r.pick === t,
          correct = t === r.answer;
        return button(
          "i-answer",
          `<span class="letter">${"ABCDEFGH"[i]}</span><span class="option-text">${esc(t)}</span>${mine || correct ? '<span class="sign">' + icon(correct ? "check" : "close") + "</span>" : ""}`,
          "option " + (correct ? "correct" : mine ? "wrong" : "") + (mine ? " mine" : ""),
          attr("index", i) + (r.pick ? " disabled" : ""),
        );
      })
      .join("");
    return `<div class="reading"><header class="spread page-title">${back()}<small>${esc(c.title)}　${c.index + 1} / ${c.rows.length}</small></header>
      <section class="card panel drill-paper"><div class="spread"><h2>语境填空</h2><small>选择最恰当的成语</small></div>
        <div class="track"><div style="width:${(100 * (c.index + Number(!!r.pick))) / c.rows.length}%"></div></div>
        <p class="stem">${esc(r.sentence)}</p>
        <div class="options">${choices}</div>
        ${
          r.pick
            ? `<div class="feedback" aria-live="polite"><strong class="${right ? "green" : "red"}">${right ? "回答正确" : "正确答案是「" + esc(r.answer) + "」"}</strong>
          <p>${esc(r.reason)}</p>
          ${button("i-next", (c.index + 1 === c.rows.length ? "查看结果" : "下一题") + icon("forward", 17), "btn jade")}</div>`
            : ""
        }
      </section>
      ${r.pick ? details(g) : ""}</div>`;
  }
  function report() {
    const mistakes = summary.filter((r) => r.pick !== r.answer);
    return `<div class="reading"><header class="spread page-title">${back()}</header>
      <section class="card panel"><h1>本轮练习完成</h1>
      <p class="summary-score">答对 ${summary.length - mistakes.length} / ${summary.length} 题</p>
      ${summary
        .map((r) =>
          button(
            "i-open",
            icon(r.pick === r.answer ? "tick" : "close", 18) +
              `<span>${esc(r.sentence)}<small>我的选择　${esc(r.pick)}　·　正确答案　${esc(r.answer)}</small></span>` +
              icon("right", 17),
            "review-row " + (r.pick === r.answer ? "green" : "red"),
            attr("id", r.id),
          ),
        )
        .join("")}
      <footer class="row end">${button("idioms", "返回成语本", "btn plain")}${mistakes.length ? button("i-retry", "再练错词", "btn jade") : ""}</footer></section></div>`;
  }
  function view(target) {
    if (error) return `<p class="notice">${esc(error)}</p>`;
    return { idioms: shelf, compare, drill, summary: report }[target]();
  }
  function start(list, name) {
    if (!list.length) return toast("没有可练习的成语组");
    if (state.current) {
      proposal = { list, name };
      return popup(
        "开始新练习？",
        `<p>已作答的题目会保留记录，上一轮未答的题目将退出本轮练习。</p>
        <footer class="row end">${button("close", "取消", "btn plain")}${button("i-replace", "开始新练习", "btn jade")}</footer>`,
      );
    }
    S.begin(state, pack, list, name);
    save();
    go("drill");
  }
  function data() {
    if (error) return popup("成语本暂时不可用", `<p>${esc(error)}</p>`);
    popup(
      "成语本 · 私人资料",
      `<p>把原题截图或文字发给 Codex，说明当时选了哪一项。收到私人资料包后，在这里导入。</p>
      <div hidden id="prompt">请把这些成语题整理成「我的自习室」的私人资料包。按网站 IDIOMS.md 的规则保留完整原题，核对释义和答案，收录全部选项，重点练习正确项和我的误选项。我特别标注的范围优先。请附易混辨析和新的语境填空题。原题、截图和个人选择只放在私人文件中，给我可直接导入的 JSON 文件。</div>
      ${button("copy", icon("copy", 16) + "复制给 Codex 的收录说明", "blue pack-copy")}
      <div class="notice">${icon("lock", 16)}　本机有 ${pack.originals.length} 道原题、${pack.groups.length} 组私人词条和 ${state.history.length} 条练习记录。</div>
      <p class="hint">导入会合并新资料并跳过重复项。原题和记录仅保存在当前浏览器，换设备前请导出备份。</p>
      <input type="file" id="i-file" accept=".json,application/json" hidden>
      ${button("i-import", icon("upload", 17) + "导入私人资料包", "btn jade block", db ? "" : "disabled")}
      <footer class="spread">${button("i-restore", "恢复备份", "btn plain", db ? "" : "disabled")}${button("i-export", icon("download", 17) + "导出备份", "btn plain")}</footer>
      <p class="hint">备份包含原题、截图、作答、笔记和收藏。文件未经加密，请妥善保管。</p>`,
    );
  }
  function download() {
    const backup = { version: 1, kind: "idiom-backup", study: state, pack };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "成语本-私人备份-" + Date.now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function readFile(input) {
    const file = input.files[0];
    if (!file) return;
    const restore = input.dataset.mode === "i-restore";
    try {
      const raw = JSON.parse(await file.text());
      if (!dialog.open || !input.isConnected) return;
      if (restore && (raw?.version !== 1 || raw.kind !== "idiom-backup"))
        throw Error("请选择成语本导出的完整备份。");
      const merged = restore ? IdiomData.restore(library, raw.pack) : IdiomData.merge(library, pack, raw);
      const next = restore ? S.check(raw.study, library.concat(merged.groups)) : state;
      const newGroups = merged.groups.length - pack.groups.length,
        newItems = merged.originals.length - pack.originals.length;
      if (!restore && !newGroups && !newItems) {
        input.value = "";
        return popup(
          "无需重复导入",
          `<p>这份资料已经收录，原有记录未改变。</p>${button("close", "知道了", "btn jade")}`,
        );
      }
      const msg = restore
        ? `备份有 ${merged.originals.length} 道私人原题和 ${next.history.length} 条练习记录。恢复会替换当前成语本全部私人资料和记录，行测不受影响。`
        : `将新增 ${newGroups} 组成语和 ${newItems} 道私人原题，原有进度、收藏和笔记都会保留。`;
      candidate = { next, merged, restore };
      popup(
        restore ? "恢复成语本备份" : "导入私人资料",
        `<p>${msg}</p>
        ${restore ? button("i-export", "先导出当前备份", "blue") : ""}
        <footer class="row end">${button("close", "取消", "btn plain")}${button("i-confirm", restore ? "确认替换" : "确认导入", "btn jade")}</footer>`,
      );
    } catch (e) {
      if (!dialog.open || !input.isConnected) return;
      popup(
        "未导入资料",
        `<p>${e instanceof SyntaxError ? "文件无法解析，请选择有效的 JSON 文件。" : esc(e.message)}</p><p class="hint">当前资料没有改变。</p>${button("i-data", "重新选择", "btn plain")}`,
      );
    }
  }
  async function confirmImport(b) {
    if (!candidate || !db) return;
    const { next, merged, restore } = candidate;
    candidate = null;
    b.disabled = true;
    try {
      await write(next, merged);
    } catch {
      return popup(
        "保存失败",
        `<p>请检查浏览器存储空间和权限，原有资料未改变。</p>${button("i-data", "返回", "btn plain")}`,
      );
    }
    const originalsOnly =
      merged.groups.length === pack.groups.length && merged.originals.length > pack.originals.length;
    pack = merged;
    state = next;
    summary = null;
    index();
    Object.assign(filters, { category: "", tab: !restore && originalsOnly ? "original" : "all", query: "" });
    go("idioms");
    toast(restore ? "备份已恢复" : "资料已导入");
  }
  function note(g) {
    popup(
      "辨析笔记",
      `<p>${title(g)}</p>
      <textarea id="i-text" maxlength="15000" placeholder="记下这组词容易混淆的地方…">${esc(mark(g).note)}</textarea>
      <footer class="spread"><small>仅保存在当前浏览器</small>${button("i-save", "保存笔记", "btn jade", idAttr(g))}</footer>`,
    );
    $("#i-text").focus();
  }
  function handle(b) {
    if (error) return popup("成语本暂时不可用", `<p>${esc(error)}</p>`);
    const d = b.dataset,
      g = byId.get(d.id),
      cur = state.current;
    switch (d.action) {
      case "i-review": {
        if (cur) return go("drill");
        const ready = groups.filter(due);
        const priority = (g) => (originals(g).length ? 0 : mark(g).attempts ? 1 : 2);
        const sorted = Quiz.shuffled(ready).sort(
          (a, b) => priority(a) - priority(b) || (mark(a).due || 0) - (mark(b).due || 0),
        );
        return start(ready.length ? sorted : Quiz.shuffled(groups), ready.length ? "今日复习" : "自由练习");
      }
      case "i-single":
        return start([g], "单组练习");
      case "i-filtered":
        return start(Quiz.shuffled(subset), "专项练习");
      case "i-retry":
        return start(
          summary.filter((r) => r.pick !== r.answer).map((r) => byId.get(r.id)),
          "错词重练",
        );
      case "i-replace":
        if (!proposal) return;
        state.current = null;
        return start(proposal.list, proposal.name);
      case "i-open":
        selected = g;
        return go("compare", g.id);
      case "i-switch":
        if (!groups.length) return;
        dailyOffset = (dailyOffset + 1) % groups.length;
        return render();
      case "i-answer": {
        const r = S.active(state);
        if (!r || r.pick) return;
        S.answer(state, byId.get(r.id), r.options[+d.index], prefs());
        save();
        render();
        if ($(".feedback")?.getBoundingClientRect().bottom > innerHeight)
          $(".feedback").scrollIntoView({ block: "nearest" });
        return;
      }
      case "i-next":
        if (!S.active(state)?.pick) return;
        if (cur.index + 1 < cur.rows.length) {
          cur.index++;
          save();
          return render(true);
        }
        summary = cur.rows;
        state.current = null;
        save();
        return go("summary");
      case "i-tab":
        filters.tab = d.tab;
        return render();
      case "i-clear":
        Object.assign(filters, { category: "", query: "", tab: "all" });
        return render();
      case "i-note":
        return note(g);
      case "i-star":
      case "i-master":
      case "i-save": {
        const m = (state.marks[g.id] ||= {});
        if (d.action === "i-star") m.star = !m.star;
        if (d.action === "i-master") Quiz.master(m, !m.mastered, prefs());
        if (d.action === "i-save") {
          m.note = $("#i-text").value.trim();
          close();
        }
        save();
        return render();
      }
      case "i-data":
        return data();
      case "i-export":
        return download();
      case "i-import":
      case "i-restore":
        $("#i-file").dataset.mode = d.action;
        return $("#i-file").click();
      case "i-confirm":
        return confirmImport(b);
    }
  }
  function bind() {
    dialog.addEventListener("close", () => {
      candidate = null;
      proposal = null;
    });
    document.addEventListener("input", (e) => {
      if (e.target.id === "i-search") {
        filters.query = e.target.value;
        $("#i-results").innerHTML = results();
      }
    });
    document.addEventListener("change", (e) => {
      if (e.target.id === "i-category") {
        filters.category = e.target.value;
        $("#i-results").innerHTML = results();
      }
      if (e.target.id === "i-file") readFile(e.target);
    });
    document.addEventListener("keydown", (e) => {
      if (
        page() !== "drill" ||
        dialog.open ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.isComposing
      )
        return;
      if (/^[a-h]$/i.test(e.key)) {
        const button =
          document.querySelectorAll(".drill-paper .option")["ABCDEFGH".indexOf(e.key.toUpperCase())];
        button?.click();
      } else if (e.key === "Enter" && !e.target.closest("button")) {
        e.preventDefault();
        $(".feedback button")?.click();
      }
    });
  }
  return { load, view, handle, counts, canOpen, spotlight, times: () => state.history.map((r) => r.time) };
}
