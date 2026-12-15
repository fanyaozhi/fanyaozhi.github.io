"use strict";

function dashboardView({ state, bank, book, group, icon, button, answered }) {
  const now = new Date(),
    hour = now.getHours(),
    today = Quiz.after(0);
  const greeting =
    hour < 6 ? "夜深了" : hour < 11 ? "早上好" : hour < 13 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
  const calendar = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  const week = ["一", "二", "三", "四", "五", "六", "日"];
  const monday = -((now.getDay() + 6) % 7);
  const days = new Set(
    [
      ...state.history.filter((s) => Object.keys(s.grades).length).map((s) => s.finished),
      ...Object.values(state.marks).map((m) => m.last),
      ...book.times(),
    ]
      .filter(Boolean)
      .map((t) => Quiz.after(0, t)),
  );
  const activity = week
    .map((day, i) => {
      const d = Quiz.after(monday + i),
        date = new Date(d),
        done = days.has(d);
      const title = calendar.format(date) + (done ? " · 有练习记录" : d > today ? "" : " · 暂无练习记录");
      return `<span class="${d === today ? "today" : ""} ${done ? "studied" : ""}" title="${title}" aria-label="${title}"><small>${day}</small><b>${date.getDate()}</b></span>`;
    })
    .join("");
  const course = (kind, title, detail, label, link) => `
    <button class="course ${kind}" data-action="${link}">
      <span class="course-name">${title}</span>
      <span class="course-detail">${detail}</span>
      <span class="course-go">${label}${icon("forward", 18)}</span>
    </button>`;
  const count = book.counts(),
    subjects = new Set(bank.map((q) => q.subject)).size;
  const progress = state.current;
  const tasks = [
    {
      title: "行测错题",
      unavailable: state.kind === "unavailable",
      empty: !bank.length,
      add: "help",
      label: "如何加题",
      icon: "checkbook",
      tone: 0,
      unit: "题",
      done: bank.filter((q) => state.marks[q.id]?.last >= today && state.marks[q.id].due > Date.now()).length,
      left: group("due").length,
      action: progress ? "resume" : "start",
      resume: !!progress,
      info: progress && `上次已答 ${answered(progress)}/${progress.ids.length} 题`,
    },
    {
      title: "成语辨析",
      unavailable: count.unavailable,
      empty: !count.total,
      add: "i-data",
      label: "导入资料",
      icon: "book",
      tone: 2,
      unit: "组",
      done: count.done,
      left: count.due,
      action: "i-review",
      resume: count.current,
      info: count.current && count.progress,
    },
  ];
  const active = tasks.filter((t) => !t.unavailable && !t.empty);
  const review = tasks
    .map((t) => {
      if (t.unavailable)
        return `<div class="review-task row"><h3>${t.title}</h3><small>暂时无法读取，请刷新重试</small></div>`;
      if (t.empty)
        return `<div class="review-task row">
        <span class="tint tone${t.tone}">${icon(t.icon, 23)}</span>
        <div class="task-body"><h3>${t.title}</h3><small>尚未收录</small></div>
        ${button(t.add, t.label + icon("right", 15), "task-go tone" + t.tone)}
      </div>`;
      const total = t.left + t.done;
      const complete = !t.left && !t.resume;
      return `<div class="review-task row">
      <span class="tint tone${t.tone}">${icon(t.icon, 23)}</span>
      <div class="task-body">
        <div class="spread"><h3>${t.title}</h3><small>${t.info || (total ? t.done + " / " + total + " " + t.unit : "今日无需复习")}</small></div>
        <div class="task-track"><div class="tone${t.tone}" style="width:${total ? (100 * t.done) / total : 100}%"></div></div>
      </div>
      ${complete ? '<span class="green task-done">' + icon("check", 17) + " 已完成</span>" : button(t.action, (t.resume ? "继续" : "开始") + "复习" + icon("right", 15), "task-go tone" + t.tone, 'data-group="due"')}
    </div>`;
    })
    .join("");
  return `<section class="welcome spread">
    <div>
      <h1 class="row">${greeting}<img alt="" width="36" height="36" src="./${hour >= 18 || hour < 6 ? "moon" : "sun"}.svg"></h1>
      <p>${calendar.format(now).replace("日", "日　")}</p>
    </div>
    <div class="study-week" aria-label="本周练习日历">${activity}</div>
    </section>
    <section class="courses" aria-label="学习板块">
      ${course("exam", "行测", state.kind === "unavailable" ? "题库暂时无法读取" : subjects + " 个科目　·　" + bank.length + " 道题", "进入行测", "home")}
      ${course("literary", "成语本", count.unavailable ? "词库暂时无法读取" : count.terms + " 个成语　·　" + count.total + " 组辨析", "进入成语本", "idioms")}
    </section>
    <div class="daily-grid">
      <section class="card today-panel">
        <header class="spread"><h2 class="row">${icon("calendar", 21)}今日复习</h2>${active.length ? `<small>已完成 ${active.filter((t) => !t.left && !t.resume).length} / ${active.length} 项</small>` : ""}</header>
        ${review}
      </section>
      <section class="card spotlight">
        <header class="spread"><h2 class="row">${icon("bulb", 22)}每日辨析</h2>
        ${count.total > 1 && !count.unavailable ? button("i-switch", icon("cycle", 16) + "换一组", "quiet") : ""}</header>
        ${book.spotlight()}
      </section>
    </div>`;
}
