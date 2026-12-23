"use strict";
const Highlights = (() => {
  function model({ meta, sourceText, isFull, read, save }) {
    const key = isFull ? "pins.original.1" : "pins.outline.1";
    const pointsKey = "pins.topics.1";
    const data = (key, valid) => {
      const stored = read(key, []);
      const unique = new Map();
      if (Array.isArray(stored))
        for (const entry of stored) {
          if (
            Array.isArray(entry) &&
            entry.every(Number.isInteger) &&
            entry[0] > 0 &&
            entry[0] <= meta.length &&
            valid(entry)
          )
            unique.set(entry.join(":"), entry);
        }
      return [...unique.values()];
    };
    let ranges = data(
      key,
      (entry) =>
        entry.length === 3 &&
        entry[1] >= 0 &&
        entry[1] < entry[2] &&
        entry[2] <= sourceText[entry[0] - 1].length,
    );
    let topics = data(
      pointsKey,
      (entry) => entry.length === 2 && entry[1] >= 0 && entry[1] < meta[entry[0] - 1].items.length,
    );
    const has = (n, k) => topics.some(([row, item]) => row === n && k === item);
    function toggle(entry) {
      const point = entry.length === 2;
      const list = point ? topics : ranges;
      const hit = list.findIndex((v) => v.every((x, i) => x === entry[i]));
      if (hit < 0) list.push(entry);
      else list.splice(hit, 1);
      save(point ? pointsKey : key, list);
      return hit < 0;
    }
    function position([n, k, end]) {
      if (end != null) return k;
      const r = meta[n - 1],
        parts = r.text ? r.lens : r.memo.map((t) => t.length);
      const [p, start] = (r.text ? r.spans : r.marks).find((s) => s[3] === k);
      return parts.slice(0, p).reduce((a, b) => a + b, 0) + start;
    }
    const list = () =>
      [...topics, ...ranges].sort((a, b) => a[0] - b[0] || position(a) - position(b) || a.length - b.length);
    return {
      has,
      toggle,
      list,
      ranges: (n) => ranges.filter(([id]) => n === id),
      count: () => ranges.length + topics.length,
    };
  }

  function create(options) {
    const {
      meta,
      rows,
      sourceText,
      isFull,
      escape: e,
      heading,
      writable,
      returnTo,
      prepare,
      redraw,
      refresh,
    } = options;
    const db = model(options);
    const $ = (id) => document.getElementById(id);
    const view = $("pinned"),
      book = document.querySelector(".book"),
      notice = $("pinNotice"),
      cards = $("pinCards");
    const on = () => !view.hidden;
    const key = (entry) => entry.join(":");
    const shown = new Set();
    let quiz = false,
      oldY = 0,
      noticeTimer,
      returnHash = "";
    function button(n, k) {
      return (
        '<button class="pointPin pin-action" type="button" data-point-pin="' +
        n +
        ":" +
        k +
        '" aria-pressed="' +
        db.has(n, k) +
        '">' +
        (db.has(n, k) ? "★ 已标星" : "☆ 标星") +
        "</button>"
      );
    }
    function update() {
      $("pinCount").textContent = db.count();
      for (const btn of document.querySelectorAll("[data-point-pin]")) {
        const marked = db.has(...btn.dataset.pointPin.split(":").map(Number));
        btn.setAttribute("aria-pressed", String(marked));
        btn.textContent = marked ? "★ 已标星" : "☆ 标星";
      }
      rows.forEach((row, i) => {
        for (const term of row.querySelectorAll(".term"))
          term.classList.toggle("pinTerm", db.has(i + 1, +term.dataset.pair));
        for (const tab of row.querySelectorAll("[data-tab]"))
          tab.classList.toggle("pinTab", db.has(i + 1, +tab.dataset.tab));
      });
    }
    function notify(message, entry) {
      clearTimeout(noticeTimer);
      const dialog = $("modal");
      (dialog.open ? dialog : book.hidden ? $("quick") : book).append(notice);
      notice.hidden = false;
      notice.querySelector("span").textContent = message + (writable() ? "" : " · 仅本页有效");
      notice.querySelector("button").onclick = () => {
        notice.hidden = true;
        toggle(entry, true);
      };
      noticeTimer = setTimeout(() => (notice.hidden = true), 3400);
    }
    function toggle(entry, undo = false) {
      const added = db.toggle(entry);
      shown.delete(key(entry));
      update();
      if (entry.length === 3) redraw(entry[0] - 1);
      if (on()) render();
      if (!undo) notify(added ? "已加入星标重点" : "已取消星标", entry);
    }
    function starRange(i, a, b) {
      toggle([i + 1, a, b]);
    }
    function extract([n, a, b], blank = "") {
      const text = sourceText[n - 1],
        r = meta[n - 1];
      const parts = r.text ? r.lens : r.memo.map((t) => t.length);
      let start = a,
        out = "";
      for (const [p, l, h, pair, task] of r.text ? r.spans : r.marks) {
        const offset = parts.slice(0, p).reduce((x, y) => x + y, 0),
          from = Math.max(a, offset + l),
          to = Math.min(b, offset + h);
        if (from >= to) continue;
        out += e(text.slice(start, from));
        const point = r.items[pair];
        const keepCue = point.duty && task === 1 && r.spans.some(([part, x, y, k, job]) =>
          part === p && k === pair && job === 0 && offset + x < b && offset + y > a);
        out += blank && !keepCue ? blank : focusText(text.slice(from, to),
          r.text || task === 0 || point.duty ? point.words : [], e);
        start = to;
      }
      // 自选片段不含预设关键词时，整段遮住，以本节主题作提示。
      if (blank && start === a) return blank;
      return out + e(text.slice(start, b));
    }
    function content(entry) {
      const [n, k] = entry,
        r = meta[n - 1],
        point = entry.length === 2 ? r.items[k] : null;
      const hidden = quiz && !shown.has(key(entry));
      const blank = '<span class="pinBlank">点此揭晓</span>';
      if (quiz) {
        const text = point
          ? hidden
            ? e(point.title)+"　"+point.good.replace(/<b>.*?<\/b>/g, blank)
            : e(point.title)+"　"+point.good
          : extract(entry, hidden ? blank : "");
        return (
          '<button class="pinAnswer" data-answer="' +
          key(entry) +
          '" aria-expanded="' +
          !hidden +
          '">' +
          text +
          "</button>"
        );
      }
      if (!point) return '<p class="pinExcerpt">' + extract(entry) + "</p>";
      if (!point.words.length) return '<p class="pinGood">'+e(point.title)+'　'+point.good+'</p>';
      return (
        '<p class="pinGood">' +
        e(point.title)+"　"+point.good +
        '</p><details class="pinDetail"><summary>查看陷阱与解析</summary>' +
        '<div class="rewrite bad"><i>✗</i><p>' +
        point.bad +
        '</p></div>' +
        (options.explainPoint
          ? options.explainPoint(point, e)
          : '<p class="why"><strong>为什么</strong>' + e(point.why) +
            '</p><p class="tip"><strong>记住　</strong>' + point.tip + "</p>") +
        "</details>"
      );
    }
    function render() {
      const list = db.list();
      $("pinTotal").textContent = list.length;
      $("testPins").hidden = !list.length;
      $("testPins").textContent = quiz ? "看重点" : "遮词自测";
      $("testPins").setAttribute("aria-pressed", String(quiz));
      view.querySelector(".pin-tools").hidden = !quiz || !list.length;
      $("pinProgress").textContent = "已揭晓 " + shown.size + " / " + list.length + " 条";
      $("revealPins").textContent = shown.size === list.length ? "重新遮住" : "揭晓全部";
      cards.innerHTML =
        list
          .map((entry) => {
            const [n, k] = entry,
              r = meta[n - 1];
            const title =
              entry.length === 2
                ? quiz
                  ? "旁批考点"
                  : e(r.items[k].short)
                : quiz
                  ? e(r.title)
                  : r.text
                      ? "自选原文"
                      : "自选提要";
            return (
              '<article class="pinCard" data-pin-id="' +
              key(entry) +
              '"><div class="pinHead"><h3>' +
              heading(r) +
              " · " +
              title +
              '</h3><button class="pin-action pointPin" aria-pressed="true" data-unpin="' +
              key(entry) +
              '">★ 取消标星</button></div>' +
              content(entry) +
              '<button class="linkbtn pinLocate" data-locate="' +
              key(entry) +
              '">' +
              (r.text ? "回到原文" : "回到提要") +
              " ›</button></article>"
            );
          })
          .join("") ||
        '<div class="pinEmpty"><h3>还没有星标重点</h3><p>点开红字，在辨析下方点「☆ 标星」。要收藏自己的选段，打开「更多」里的「☆ 标星」，再点首字和末字。</p><button class="action" data-exit>返回精读，添加星标</button></div>';
    }
    function enter(fromHash = false) {
      if (on()) return;
      oldY = window.scrollY;
      returnHash = fromHash ? "" : location.hash;
      prepare();
      notice.hidden = true;
      if (!fromHash) history.pushState(null, "", "#starred");
      quiz = false;
      shown.clear();
      view.hidden = false;
      book.classList.add("only-pins");
      $("onlyStars").setAttribute("aria-pressed", "true");
      render();
      window.scrollTo(0, 0);
    }
    function exit(entry = null) {
      if (!on()) return;
      notice.hidden = true;
      view.hidden = true;
      cards.replaceChildren();
      book.classList.remove("only-pins");
      $("onlyStars").setAttribute("aria-pressed", "false");
      if (location.hash === "#starred")
        history.replaceState(
          null,
          "",
          location.pathname + location.search + (entry ? "#" + rows[entry[0] - 1].id : returnHash),
        );
      refresh();
      if (entry) returnTo(entry);
      else window.scrollTo(0, oldY);
    }
    function sync() {
      if (location.hash === "#starred") enter(true);
      else if (on()) exit();
    }
    document.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-point-pin]");
      if (btn) toggle(btn.dataset.pointPin.split(":").map(Number));
    });
    cards.onclick = (ev) => {
      const btn = ev.target.closest("button");
      if (!btn) return;
      const { unpin, locate, answer } = btn.dataset;
      if (unpin) toggle(unpin.split(":").map(Number));
      else if (locate) exit(locate.split(":").map(Number));
      else if (answer) {
        const pos = btn.getBoundingClientRect().top;
        if (shown.has(answer)) shown.delete(answer);
        else shown.add(answer);
        render();
        const target = cards.querySelector('[data-answer="' + answer + '"]');
        target.focus({ preventScroll: true });
        window.scrollBy(0, target.getBoundingClientRect().top - pos);
      } else if (btn.hasAttribute("data-exit")) exit();
    };
    $("onlyStars").onclick = () => enter();
    $("pinOffline").hidden = isFull;
    $("closePins").onclick = () => exit();
    $("testPins").onclick = () => {
      quiz = !quiz;
      shown.clear();
      render();
      window.scrollTo(0, 0);
    };
    $("revealPins").onclick = () => {
      if (shown.size === db.count()) shown.clear();
      else db.list().forEach((entry) => shown.add(key(entry)));
      render();
    };
    window.addEventListener("hashchange", sync);
    return { button, update, starRange, active: on, ranges: db.ranges, sync };
  }
  return { model, create };
})();
if (typeof module !== "undefined") module.exports = Highlights;
