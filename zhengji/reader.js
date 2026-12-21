"use strict";
async function boot() {
  const res = await fetch("./study.json?v=1");
  if (!res.ok) throw Error("无法打开精读材料");
  const data = await res.json();
  const source = await ReadingSource.get(data.meta);
  startReader27(data, source);
}
function startReader27(data, source) {
  const { meta: M, refs: R, tests: Q } = data;
  const userSource = source.sections;
  const isFull = !!userSource;
  const root = document;
  const num = (k) => String(k).padStart(2, "0");
  const e = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  function node(s, cls = "") {
    const p = document.createElement(s);
    p.className = cls;
    return p;
  }
  const one = (s, parent = root) => parent.querySelector(s),
    all = (s, parent = root) => Array.from(parent.querySelectorAll(s));
  const $ = (s) => root.getElementById(s);
  const book = one(".book"),
    bar = one(".bar"),
    modal = $("modal"),
    panel = one(".panel"),
    small = matchMedia("(max-width:760px)");
  const pressed = (b, on) => b.setAttribute("aria-pressed", String(on));
  const link = (k, label) =>
    '<a target="_blank" rel="noopener noreferrer" href="' +
    e(R[k][1]) +
    '">' +
    e(label || R[k][0]) +
    " ↗</a>";
  const jumpLink = (n, label) =>
    '<button class="jumper" data-go="' + n + '">' + (label || "第" + M[n - 1].n + "则") + "</button>";
  const memKey = "zhengji27.v2.";
  let writable = true;
  function read(k, d) {
    try {
      return JSON.parse(localStorage.getItem(memKey + k)) ?? d;
    } catch (x) {
      writable = false;
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(memKey + k, JSON.stringify(v));
    } catch (x) {
      writable = false;
    }
  }
  const stars = new Set(read("stars", []).filter((n) => n > 0 && n < 28));
  let picks = read("picks", []),
    current = 1,
    lastPractice = 0;
  let mode = new URLSearchParams(location.search).get("mode") === "quiz" ? "quiz" : "mark",
    kind = 0,
    visible = new Set(),
    terms = [],
    rows = [],
    tick = 0;
  // 恢复星标时需要先确认每一则的正文长度。
  const paragraphs = M.map((r, i) => (isFull ? userSource[i].paras : r.memo));
  const sourceText = paragraphs.map((parts) => parts.join(""));
  function heading(r) {
    return "第" + r.n + "则";
  }
  const gradeTitle = (r, k) =>
    r.id === 20 && k < 2 ? "国考第 1 题③ · 分句" : r.id === 23 && k === 0 ? "据国考第 1 题②改写" : "自拟变式";
  const pins = Highlights.create({
    meta: M,
    rows,
    sourceText,
    isFull,
    read,
    save,
    escape: e,
    heading,
    writable: () => writable,
    redraw: (i) => ink.draw(i),
    prepare: () => {
      if (modal.open) close();
      if (ink.active()) ink.finish();
    },
    refresh: resize,
    returnTo: ([n, k, end]) => {
      if (mode !== "mark") {
        mode = "mark";
        visible.clear();
        render();
      }
      go(n);
      const row = rows[n - 1];
      if (end == null) {
        focusNote(row, k, true);
        if (small.matches) mobileNotes(M[n - 1], k);
      } else {
        const target = row.querySelector('[data-pin-start="' + k + '"]');
        if (target) target.scrollIntoView({ block: "center" });
      }
    },
  });
  function comment(r, k) {
    const it = r.items[k];
    return (
      '<div class="comment" data-item="' +
      k +
      '"><div class="kicker"><h3>' +
      e(it.title) +
      "</h3><small>" +
      gradeTitle(r, k) +
      "</small>" +
      pins.button(r.id, k) +
      "</div>" +
      '<div class="rewrite bad"><i aria-label="错误">✗</i><p>' +
      it.bad +
      "</p></div>" +
      '<div class="rewrite good"><i aria-label="正确">✓</i><p>' +
      it.good +
      "</p></div>" +
      '<p class="why"><strong>为什么</strong>' +
      e(it.why) +
      '</p><p class="tip"><strong>记住　</strong>' +
      it.tip +
      "</p></div>"
    );
  }
  function notes(r, k) {
    let n = r.items.length,
      cols = n === 2 ? 2 : n === 4 || n === 8 || n > 9 ? 4 : 3;
    return (
      '<div class="annotate"><div class="note-nav" style="--cols:' +
      cols +
      '" role="group" aria-label="切换辨析">' +
      r.items
        .map(
          (v, i) =>
            '<button data-tab="' + i + '" aria-pressed="' + (i === k) + '">' + e(v.short) + "</button>",
        )
        .join("") +
      '</div><div class="activecomm">' +
      comment(r, k) +
      "</div>" +
      '<div class="extras">对照 ' +
      r.also.map((n) => jumpLink(n)).join("") +
      '<button class="compact allcomm">全部 ' +
      n +
      " 组</button></div></div>"
    );
  }
  function bridge(r) {
    return (
      '<div class="bridge"><strong>' +
      e(r.extraTitle) +
      "</strong>" +
      e(r.extra) +
      (r.refs.length ? '<div class="cite">' + r.refs.map((k) => link(k)).join("") + "</div>" : "") +
      "</div>"
    );
  }
  $("retrySource").onclick = () => location.reload();
  $("byline").textContent = "习近平　·　《求是》2026 年第 7 期　·　全 27 则";
  $("primary").innerHTML = link("qs", "阅读《求是》全文");
  $("sources").innerHTML = Object.keys(R)
    .map((k) => link(k))
    .join("");
  one(".offline").hidden = isFull;
  if (!isFull) {
    one("[data-mode=plain]").textContent = "纯文本";
    one('[data-kind="0"]').textContent = "背要点";
  }
  if (source.manual) {
    $("primary").insertAdjacentHTML("beforeend", '　<button id="forget" class="compact">移除导入</button>');
    $("forget").onclick = () => {
      try {
        localStorage.removeItem(ReadingSource.key);
      } catch (x) {}
      location.reload();
    };
  }
  function term(target, story, i, j, pair, task, r) {
    const w = node("span", "term"),
      em = node("em");
    const s = story.slice(i, j);
    em.textContent = s;
    w.dataset.pair = pair;
    w.dataset.task = task;
    w.dataset.term = terms.length;
    em.style.whiteSpace = s.length <= 7 ? "nowrap" : "normal";
    w.append(em);
    target.append(w);
    terms.push({ w, em, task, r, s });
  }
  function markup(p, r, part, story, spans) {
    p.className = "passage";
    p.removeAttribute("style");
    const temp = document.createDocumentFragment();
    let last = 0;
    for (const [i, a, b, pair, task] of spans) {
      if (i !== part) continue;
      temp.append(document.createTextNode(story.slice(last, a)));
      term(temp, story, a, b, pair, task, r);
      last = b;
    }
    temp.append(document.createTextNode(story.slice(last)));
    p.replaceChildren(temp);
    if (p.textContent !== story) throw Error("标注校验未通过");
  }
  function paint89(p, r) {
    let nodes = Array.from(p.childNodes);
    if (r.id === 9) {
      const intro = node("span", "linelead");
      intro.textContent = nodes[0].textContent.slice(0, -2);
      p.replaceChildren(intro);
      for (let i = 0; i < 4; i++) {
        const c = node("span", "clause");
        c.append("不做", nodes[1 + 4 * i], nodes[2 + 4 * i], nodes[3 + 4 * i], i === 3 ? "。" : "，");
        p.append(c);
      }
    }
    if (r.id === 8) {
      const a = node("span", "clause"),
        b = node("span", "clause");
      let lead = nodes[0].textContent;
      a.append(lead.slice(-1), nodes[1], nodes[2], nodes[3], nodes[4]);
      b.append(nodes[5], nodes[6], nodes[7], nodes[8].textContent.slice(0, 1));
      p.replaceChildren(lead.slice(0, -1), a, b, nodes[8].textContent.slice(1), ...nodes.slice(9));
    }
  }
  function bind(r) {
    const row = node("section", "spread");
    row.id = "p" + r.id;
    row.dataset.ix = r.id;
    row.dataset.focus = r.focus;
    const a = node("article"),
      aside = node("aside");
    row.setAttribute("aria-labelledby", "title" + r.id);
    const full = isFull;
    const original = paragraphs[r.id - 1];
    a.innerHTML =
      '<div class="line"><h2 id="title' +
      r.id +
      '">' +
      heading(r) +
      '</h2><span class="topic">' +
      e(r.title) +
      "</span><small>" +
      (full ? "完整原文" : "背诵提要") +
      "</small></div>";
    original.forEach((story, i) => {
      const p = node("p");
      markup(p, r, i, story, full ? r.spans : r.marks);
      if (full && (r.id === 8 || r.id === 9)) paint89(p, r);
      if (p.textContent !== story) throw Error("段落校验失败 " + r.id);
      a.append(p);
    });
    const origin = node("p");
    origin.className = "origin";
    origin.removeAttribute("style");
    origin.textContent = userSource ? userSource[r.id - 1].date : "原文日期　" + r.date;
    a.append(origin);
    const lower = node("div", "minifoot");
    lower.innerHTML =
      '<button class="fav" aria-pressed="false">＋ 待复习</button><div class="quizonly"><span class="quizcount"></span><button class="compact oneShow"></button></div>' +
      '<div class="markonly"><button class="compact moresec">拓展与考法 ＋</button></div>';
    a.append(lower);
    const extension = node("div", "moresec");
    extension.hidden = true;
    extension.innerHTML = bridge(r);
    a.append(extension);
    const tog = node("button", "toggler");
    tog.setAttribute("aria-expanded", "false");
    tog.textContent = "查看 " + r.items.length + " 组辨析与解析";
    a.append(tog);
    aside.setAttribute("aria-label", heading(r) + "旁批");
    aside.innerHTML = notes(r, r.focus);
    row.append(a, aside);
    $("sheets").append(row);
    rows.push(row);
    one(".fav", row).onclick = () => {
      if (stars.has(r.id)) stars.delete(r.id);
      else stars.add(r.id);
      updateStars();
      save("stars", [...stars]);
    };
    one("button.moresec", row).onclick = (b) => {
      extension.hidden = !extension.hidden;
      b.currentTarget.textContent = "拓展与考法 " + (extension.hidden ? "＋" : "−");
      b.currentTarget.setAttribute("aria-expanded", String(!extension.hidden));
    };
    tog.onclick = () => {
      row.classList.toggle("show");
      const opened = row.classList.contains("show");
      tog.setAttribute("aria-expanded", String(opened));
      tog.textContent = (opened ? "收起" : "查看") + " " + r.items.length + " 组辨析与解析";
      if (opened && aside.getBoundingClientRect().top > innerHeight - 245)
        aside.scrollIntoView({ block: "center" });
    };
    one(".allcomm", aside).onclick = () => allComments(r);
    one(".oneShow", row).onclick = () => toggleRow(r.id);
  }
  M.forEach(bind);
  // If a term is repeated in the same passage, hide the repetition with the same blank.
  function connectRepeatedTerms() {
    for (const row of rows) {
      const ids = all(".term", row)
        .map((t) => +t.dataset.term)
        .sort((a, b) => terms[b].s.length - terms[a].s.length);
      for (const i of ids) {
        const a = terms[i];
        a.echo = [];
        if (a.s.length < 2) continue;
        const textNodes = [];
        all(".passage", row).forEach((p) => {
          const it = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = it.nextNode()))
            if (n.data.includes(a.s) && !n.parentElement.closest(".term,.echo")) textNodes.push(n);
        });
        for (const n of textNodes) {
          const bits = n.data.split(a.s),
            frag = document.createDocumentFragment();
          for (let j = 0; j < bits.length; j++) {
            if (j) {
              const b = node("span", "echo");
              b.textContent = a.s;
              b.onclick = () => {
                if (b.dataset.hidden === "yes") a.w.click();
              };
              b.onkeydown = (ev) => {
                if ((ev.key === " " || ev.key === "Enter") && b.dataset.hidden === "yes") {
                  ev.preventDefault();
                  a.w.click();
                }
              };
              a.echo.push(b);
              frag.append(b);
            }
            frag.append(document.createTextNode(bits[j]));
          }
          n.replaceWith(frag);
        }
      }
    }
  }
  connectRepeatedTerms();

  $("tail").textContent = isFull
    ? "收录时段　2012 年 12 月至 2026 年 2 月"
    : "提要按原刊顺序编排。原话请以《求是》刊页为准。";
  function updateStars() {
    $("nf").textContent = stars.size;
    rows.forEach((row, i) => {
      const b = one(".fav", row),
        added = stars.has(i + 1);
      pressed(b, added);
      b.textContent = added ? "✓ 已加入待复习" : "＋ 待复习";
    });
  }
  function focusNote(row, k, move = false) {
    const r = M[+row.dataset.ix - 1];
    row.dataset.focus = k;
    const aside = one("aside", row);
    all("button[data-tab]", aside).forEach((b) => pressed(b, +b.dataset.tab === k));
    one(".activecomm", aside).innerHTML = comment(r, k);
    all(".term", row).forEach((w) => {
      const active = mode === "mark" && +w.dataset.pair === k;
      w.classList.toggle("active", active);
      if (mode === "mark") pressed(w, active);
      else w.removeAttribute("aria-pressed");
    });
    if (move) {
      const active = one(".term.active", row);
      if (!active) return;
      const b = active.getBoundingClientRect();
      if (b.top < bar.offsetHeight || b.bottom > innerHeight - 35) active.scrollIntoView({ block: "center" });
    }
  }
  function openPop(title, html, cl = "") {
    modal.className = cl;
    one(".modalhead h2").textContent = title;
    panel.innerHTML = html;
    if (!modal.open) {
      modal.showModal();
      document.documentElement.style.overflow = "hidden";
    }
    modal.scrollTop = 0;
  }
  function close() {
    modal.close();
    document.documentElement.style.removeProperty("overflow");
  }
  modal.onclose = () => {
    document.documentElement.style.removeProperty("overflow");
  };
  one(".close").onclick = close;
  modal.onclick = (ev) => {
    if (ev.target === modal) {
      let b = modal.getBoundingClientRect();
      if (ev.clientX < b.left || ev.clientX > b.right || ev.clientY < b.top || ev.clientY > b.bottom) close();
    }
  };
  function allComments(r) {
    openPop(
      heading(r) + " · " + r.title,
      '<p class="subdued">' +
        e(r.cue) +
        "</p>" +
        r.items.map((x, k) => comment(r, k)).join("") +
        bridge(r) +
        '<div class="miniNav">对照 ' +
        r.also.map((n) => jumpLink(n)).join("") +
        "</div>",
    );
  }
  function mobileNotes(r, k) {
    openPop(
      heading(r) + " · " + r.title,
      notes(r, k) +
        '<div class="miniNav"><button class="compact allhere">全部 ' +
        r.items.length +
        " 组</button>" +
        r.also.map((n) => jumpLink(n)).join("") +
        "</div>",
      "notes",
    );
    one(".allhere", panel).onclick = () => allComments(r);
    all("button[data-tab]", panel).forEach(
      (b) =>
        (b.onclick = () => {
          focusNote(rows[r.id - 1], +b.dataset.tab);
          mobileNotes(r, +b.dataset.tab);
        }),
    );
  }
  rows.forEach((row) => {
    all("[data-tab]", row).forEach((b) => (b.onclick = () => focusNote(row, +b.dataset.tab, !small.matches)));
  });
  function setTerm(i) {
    const { w, em, s, task, r } = terms[i],
      test = mode === "quiz" && (kind === 2 || task === kind);
    w.removeAttribute("data-open");
    w.removeAttribute("aria-label");
    w.removeAttribute("aria-pressed");
    w.classList.remove("active");
    if (w.firstChild !== em) w.replaceChildren(em);
    if (mode === "mark" || test) {
      w.setAttribute("role", "button");
      w.tabIndex = 0;
    } else {
      w.removeAttribute("role");
      w.removeAttribute("tabindex");
    }
    const shade = test && !visible.has(i);
    for (const b of terms[i].echo) {
      b.dataset.hidden = shade ? "yes" : "no";
      b.textContent = shade ? "同" + String(w.dataset.blank).padStart(2, "0") : s;
      if (shade) {
        b.setAttribute("role", "button");
        b.tabIndex = 0;
        b.setAttribute("aria-label", "同第" + w.dataset.blank + "空，点击揭晓");
      } else {
        b.removeAttribute("role");
        b.removeAttribute("tabindex");
        b.removeAttribute("aria-label");
      }
    }
    if (!test) return;
    const open = visible.has(i);
    w.dataset.open = String(open);
    if (open) w.setAttribute("aria-label", s + "，点按重新遮住");
    else {
      w.textContent = String(w.dataset.blank).padStart(2, "0");
      w.setAttribute("aria-label", heading(r) + "，揭晓第" + w.dataset.blank + "空");
    }
  }
  let pool = [],
    perRow = [];
  function count() {
    $("count").textContent = (small.matches ? "" : "已揭晓 ") + visible.size + " / " + pool.length;
    $("reveal").textContent = visible.size === pool.length ? "重遮全部" : "揭晓全部";
    rows.forEach((row, j) => {
      const ids = perRow[j],
        n = ids.filter((i) => visible.has(i)).length;
      one(".quizcount", row).textContent = n + " / " + ids.length + " 空";
      one(".oneShow", row).textContent = n === ids.length ? "重遮本则" : "揭晓本则";
    });
  }
  const ink = Markers.create({
    pins,
    rows,
    sourceText,
    isFull,
    read,
    save,
    mode: () => mode,
    openPop,
    close,
    escape: e,
    go,
    resize,
    writable: () => writable,
  });
  function render() {
    ink.beforeRender();
    book.dataset.mode = mode;
    all("nav [data-mode]").forEach((b) => pressed(b, b.dataset.mode === mode));
    all("[data-kind]").forEach((b) => pressed(b, +b.dataset.kind === kind));
    pool = [];
    perRow = M.map(() => []);
    terms.forEach(({ w, r, task }, i) => {
      if (kind === 2 || task === kind) {
        pool.push(i);
        perRow[r.id - 1].push(i);
        w.dataset.blank = perRow[r.id - 1].length;
      }
      setTerm(i);
    });
    rows.forEach((row) => focusNote(row, +row.dataset.focus));
    count();
    updateStars();
    setOptions();
    ink.afterRender();
    pins.update();
    resize();
  }
  terms.forEach(({ w, r }, i) => {
    w.onclick = () => {
      if (ink.active() || window.getSelection()?.isCollapsed === false) return;
      const row = rows[r.id - 1];
      const k = +w.dataset.pair;
      if (mode === "mark") {
        focusNote(row, k);
        if (small.matches) mobileNotes(r, k);
        else {
          const panel = one(".activecomm", row).getBoundingClientRect();
          if (panel.top > innerHeight - 85) row.scrollIntoView({ block: "start" });
        }
      } else if (mode === "quiz" && w.hasAttribute("data-open")) {
        const y = w.getBoundingClientRect().top;
        if (visible.has(i)) visible.delete(i);
        else visible.add(i);
        setTerm(i);
        count();
        const delta = w.getBoundingClientRect().top - y;
        if (Math.abs(delta) > 9) window.scrollBy(0, delta);
      }
    };
    w.onkeydown = (ev) => {
      if (w.hasAttribute("role") && ["Enter", " "].includes(ev.key)) {
        ev.preventDefault();
        w.click();
      }
    };
  });
  function toggleRow(id) {
    const indices = perRow[id - 1],
      hide = indices.every((i) => visible.has(i));
    indices.forEach((i) => {
      if (hide) visible.delete(i);
      else visible.add(i);
      setTerm(i);
    });
    count();
  }
  function measure() {
    let y = bar.getBoundingClientRect().bottom + 30;
    let i = rows.findIndex((row) => row.getBoundingClientRect().bottom > y);
    return i < 0 ? 27 : i + 1;
  }
  function preserve(fn) {
    const at = measure(),
      begun = scrollY > 35;
    fn();
    if (begun) go(at);
    else window.scrollTo(0, 0);
  }
  all("nav button").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.mode !== mode)
          preserve(() => {
            mode = b.dataset.mode;
            visible.clear();
            render();
          });
      }),
  );
  all("button[data-kind]").forEach(
    (b) =>
      (b.onclick = () =>
        preserve(() => {
          kind = Number(b.dataset.kind);
          visible.clear();
          render();
        })),
  );
  $("reveal").onclick = () =>
    preserve(() => {
      visible = visible.size === pool.length ? new Set() : new Set(pool);
      pool.forEach(setTerm);
      count();
    });
  function setOptions() {
    const select = $("which");
    select.innerHTML = M.map(
      (r) =>
        '<option value="' +
        r.id +
        '">' +
        num(r.id) +
        " / 27　" +
        (mode === "mark" ? e(r.title) : heading(r)) +
        "</option>",
    ).join("");
    select.value = current;
  }
  function setCurrent(i) {
    if (current !== i) {
      save("last", i);
    }
    current = i;
    $("which").value = current;
    $("chapterName").textContent = heading(M[i - 1]) + "　";
    $("chapterIndex").textContent = num(i) + " / 27";
    $("prev").disabled = current === 1;
    $("next").disabled = current === 27;
    one(".meter i").style.width = (100 * i) / 27 + "%";
  }
  function resize() {
    book.style.setProperty("--barheight", bar.offsetHeight + "px");
  }
  function go(i) {
    if (modal.open) close();
    if (!Number.isInteger(i) || i > 27 || i < 1) return;
    ink.cancel();
    resize();
    setCurrent(i);
    rows[i - 1].scrollIntoView({ block: "start" });
  }
  root.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-go]");
    if (b) {
      const n = Number(b.dataset.go);
      go(n);
    }
  });
  $("prev").onclick = () => go(current - 1);
  $("next").onclick = () => go(current + 1);
  $("which").onchange = (ev) => go(+ev.target.value);
  $("fromTop").onclick = $("top2").onclick = () => window.scrollTo(0, 0);
  window.addEventListener(
    "scroll",
    () => {
      if (tick) return;
      tick = requestAnimationFrame(() => {
        tick = 0;
        if (!modal.open && !pins.active()) setCurrent(measure());
      });
    },
    { passive: true },
  );
  window.addEventListener("resize", () => {
    resize();
    count();
  });
  if (window.ResizeObserver) new ResizeObserver(resize).observe(bar);
  function toc(favs = false) {
    openPop(
      favs ? "待复习 · " + stars.size + " 则" : "目录与搜索",
      '<input type="search" placeholder="输入则数、考点或正文关键词" aria-label="搜索各则">' +
        '<div class="miniNav"><button class="compact" id="allidx">全部 27 则</button><button class="compact" id="favidx">待复习</button><button class="compact" id="examidx">国考第 1 题关联</button><button class="compact" id="commonidx">易混搭配</button></div><div class="contents"></div>',
    );
    let subset = favs ? "fav" : "all";
    const input = one("input", panel),
      list = one(".contents", panel);
    function filter() {
      const q = input.value.replace(/\s/g, "").toLowerCase();
      list.innerHTML =
        M.map((r, i) => {
          if (
            (subset === "fav" && !stars.has(r.id)) ||
            (subset === "exam" && ![20, 23, 25, 26].includes(r.id)) ||
            (subset === "common" &&
              ![2, 3, 6, 7, 8, 9, 11, 15, 16, 19, 20, 21, 23, 24, 25, 26, 27].includes(r.id))
          )
            return "";
          let index = (
            r.n +
            heading(r) +
            r.title +
            r.cue +
            r.extra +
            sourceText[i] +
            r.items.map((v) => v.short + v.good + v.why + v.title + v.tip).join(" ")
          )
            .replace(/\s|<[^>]+>/g, "")
            .toLowerCase();
          if (q && !(Number(q) === r.id || (index.includes(q) && !/^\d{1,2}$/.test(q)))) return "";
          return (
            '<button class="indexrow" data-go="' +
            r.id +
            '"><b>' +
            num(r.id) +
            (stars.has(r.id) ? " ✓" : "") +
            "</b>" +
            e(r.title) +
            "<small>" +
            r.items.length +
            " 组　·　" +
            e(
              r.items
                .map((v) => v.short)
                .slice(0, 4)
                .join(" / "),
            ) +
            "</small></button>"
          );
        }).join("") ||
        '<p class="subdued">' +
          (subset === "fav" && !stars.size
            ? "点一则下方的“＋ 待复习”可收下整则。只想记一句话或一个考点时，请用“☆ 标星”。"
            : "没有匹配结果。可试试“党性”或“高质量发展”。") +
          "</p>";
      all(".miniNav button", panel).forEach((b) => {
        let on = b.id === subset + "idx";
        pressed(b, on);
        b.style.background = on ? "#18594f" : "";
        b.style.color = on ? "white" : "";
      });
    }
    all(".miniNav button", panel).forEach(
      (b) =>
        (b.onclick = () => {
          subset = b.id.replace("idx", "");
          input.value = "";
          filter();
        }),
    );
    input.oninput = filter;
    filter();
    if (!small.matches) input.focus();
  }
  $("toc").onclick = () => toc();
  $("stars").onclick = () => toc(true);
  const total = () => picks.filter((k) => Number.isInteger(k)).length,
    right = () => Q.filter((q, i) => q[3] === picks[i]).length;
  function practiceCount() {
    $("practiceCount").textContent = total()
      ? "已做 " + total() + " / " + Q.length + "，答对 " + right() + " 题"
      : "";
  }
  function exercise(i = 0) {
    lastPractice = i;
    const [n, stem, opts, key, explain] = Q[i];
    let chosen = picks[i],
      done = Number.isInteger(chosen);
    const source =
      i === 0 ? "2027 国考行政执法卷 · 第 1 题 · 粉笔网友回忆版" : "广西备考 · 自拟变式 " + i + " / 12";
    const links = i === 0 ? [25, 23, 20, 26] : i === 3 ? [3, 15, 20] : i === 10 ? [25, 27] : [n];
    const stat = "已做 " + total() + " / " + Q.length + "　答对 " + right() + " 题";
    openPop(
      "跨则联练　" + num(i + 1) + " / " + Q.length,
      '<div class="subdued">' +
        source +
        '</div><p class="examstem">' +
        e(stem) +
        '</p><div class="opts">' +
        opts
          .map(
            (o, j) =>
              '<button class="' +
              (done ? (j === key ? "right" : j === chosen ? "wrong" : "") : "") +
              '" data-pick="' +
              j +
              '" aria-pressed="' +
              (j === chosen) +
              '"><b>' +
              ["A", "B", "C", "D"][j] +
              "</b>　" +
              e(o) +
              (done && key === j ? "　✓" : done && j === chosen ? "　✗" : "") +
              "</button>",
          )
          .join("") +
        "</div>" +
        (done
          ? '<div class="feed"><b class="red">' +
            (chosen === key ? "答对了" : "再辨析一次") +
            "　正确答案 " +
            ["A", "B", "C", "D"][key] +
            "</b><p>" +
            e(explain) +
            '</p><div class="miniNav">回读 ' +
            links.map((k) => jumpLink(k)).join("") +
            (i === 0 ? link("three", "第①项出处") : i === 7 ? link("gx", "广西出处") : "") +
            "</div></div>"
          : "") +
        '<div class="drnav"><button class="compact" id="prevq" ' +
        (!i ? "disabled" : "") +
        '>上一题</button><select aria-label="选择练习题" id="whichq">' +
        Q.map(
          (q, j) =>
            '<option value="' +
            j +
            '" ' +
            (i === j ? "selected" : "") +
            ">" +
            num(j + 1) +
            " " +
            (j === 0 ? "国考第1题" : "自拟 · " + heading(M[q[0] - 1])) +
            (Number.isInteger(picks[j]) ? (picks[j] === q[3] ? " ✓" : " ✗") : "") +
            "</option>",
        ).join("") +
        '</select><button class="action" id="nextq">' +
        (i === Q.length - 1 ? "练习小结" : "下一题") +
        '</button></div><div class="drnav"><span class="subdued">' +
        stat +
        '</span><button class="linkbtn" id="finish">看小结</button></div>',
      "quizQ",
    );
    all("[data-pick]", panel).forEach(
      (b) =>
        (b.onclick = () => {
          if (done) return;
          picks[i] = Number(b.dataset.pick);
          save("picks", picks);
          practiceCount();
          exercise(i);
          one(".feed", panel).scrollIntoView({ block: "nearest" });
        }),
    );
    $("prevq").onclick = () => exercise(i - 1);
    $("nextq").onclick = () => (i === Q.length - 1 ? summary() : exercise(i + 1));
    $("whichq").onchange = (ev) => exercise(+ev.target.value);
    $("finish").onclick = summary;
  }
  function summary() {
    const wrong = Q.map((v, i) => (Number.isInteger(picks[i]) && picks[i] !== v[3] ? i : -1)).filter(
      (i) => i >= 0,
    );
    openPop(
      "联练小结",
      "<h3>答对 " +
        right() +
        " 题，答错 " +
        wrong.length +
        " 题，还有 " +
        (Q.length - total()) +
        ' 题未做</h3><p class="subdued">点题号回看你的答案与解析。蓝色叉号表示这道题需要再练。</p><div class="miniNav">' +
        Q.map(
          (q, i) =>
            '<button class="extra" data-check="' +
            i +
            '">' +
            num(i + 1) +
            (Number.isInteger(picks[i])
              ? picks[i] === q[3]
                ? " ✓"
                : ' <b style="color:var(--blue)">✗</b>'
              : "") +
            "</button>",
        ).join("") +
        '</div><div class="miniNav">' +
        (wrong.length ? '<button id="retry" class="action">重做错题</button>' : "") +
        (total() < Q.length ? '<button id="carry" class="extra">继续作答</button>' : "") +
        '<button id="clearQ" class="compact">重新练习全套</button></div>',
    );
    all("[data-check]", panel).forEach((b) => (b.onclick = () => exercise(+b.dataset.check)));
    if ($("retry"))
      $("retry").onclick = () => {
        wrong.forEach((i) => {
          picks[i] = null;
        });
        save("picks", picks);
        practiceCount();
        exercise(wrong[0]);
      };
    if ($("carry")) $("carry").onclick = () => exercise(Q.findIndex((q, i) => !Number.isInteger(picks[i])));
    $("clearQ").onclick = () => {
      picks = [];
      save("picks", []);
      practiceCount();
      exercise(0);
    };
  }
  $("practice").onclick = $("start").onclick = () =>
    total() === Q.length ? summary() : exercise(lastPractice);
  $("to89").onclick = () => exercise(1);
  if (!isFull)
    $("import").onclick = () => {
      openPop(
        "将自己的全文配上批注",
        '<p>可选择保存的 HTML 或 TXT，也可以粘贴全文。请保留第一至第二十七则的中文序号和每则落款。</p><p class="subdued">' +
          link("qs", "查看《求是》原文") +
          '　只在本机读取。校验通过后会自动应用红字、旁批和遮词。</p><input aria-label="选择文件" type="file" accept=".html,.htm,.txt,text/plain,text/html" id="sourceFile"><textarea id="paste" placeholder="在这里粘贴全文…" aria-label="粘贴原文"></textarea><div class="notice" id="warning" aria-live="polite"></div><button class="action" id="applyText">校验并导入</button>',
      );
      $("sourceFile").onchange = async (ev) => {
        try {
          const f = ev.target.files[0];
          if (!f) return;
          if (f.size > 8 * 1024 * 1024) throw Error("文件较大，请使用纯文本。");
          let text = await f.text();
          if (/\.html?$/i.test(f.name)) {
            text = ReadingSource.extract(text);
          }
          $("paste").value = text;
          $("warning").textContent = "";
        } catch (x) {
          $("warning").textContent = x.message;
        }
      };
      $("applyText").onclick = () => {
        try {
          const text = $("paste").value;
          ReadingSource.parse(text, M);
          localStorage.setItem(ReadingSource.key, text);
          location.reload();
        } catch (err) {
          $("warning").textContent = err.message;
        }
      };
    };
  $("status").textContent =
    source.via +
    (writable ? "　·　星标、标色、待复习和联练进度保存在本机浏览器" : "　·　本次记录仅在本页有效");
  $("loading").remove();
  book.hidden = false;
  document.title = "树立和践行正确政绩观 · " + (isFull ? "27 则原文精读" : "27 则背诵与自测");
  render();
  practiceCount();
  setCurrent(1);
  window.scrollTo(0, 0);
  const selected = location.hash.match(/^#p(\d{1,2})$/);
  if (selected) requestAnimationFrame(() => go(Number(selected[1])));
  else if (read("last", 1) > 1 && read("last", 1) <= 27) {
    const n = read("last", 1);
    const btn = node("button", "compact resume");
    btn.textContent = "上次读到第" + n + "则 ›";
    btn.onclick = () => go(n);
    $("byline").append(btn);
  }
  window.addEventListener("hashchange", () => {
    const id = location.hash.match(/^#p(\d{1,2})$/);
    if (id) go(+id[1]);
  });
  book.dataset.source = isFull ? "source" : "memo";
  pins.sync();
}
boot().catch(() => {
  const loading = document.getElementById("loading");
  if (loading) loading.querySelector("p").innerHTML = '暂时没能打开精读材料。<a href="">重新载入</a>';
});
