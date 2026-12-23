"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { bank } = require("./check-questions.cjs");
const { meta, core, tests, documents, refs, columns } = require("./economy/study.json");
const { parse, hash } = require("./economy/source.js");
const read = (file) => fs.readFileSync(require.resolve(file), "utf8");

test("原文精读四篇同栏，专题入口与返回路径相通", () => {
  const home = read("./app.js").split('id="political-reading"')[1].split("</section>")[0];
  const titles = [...home.matchAll(/<h3 id="([a-z]+)-title">/g)].map((m) => m[1]);
  assert.deepEqual(titles, ["zhengji", "emergency", "health", "economy"]);
  for (const hash of ["", "#quiz", "#read"]) assert.ok(home.includes('href="./economy/' + hash + '"'));
  const page = read("./economy/index.html");
  for (const hash of ["xingce", "politics/8", "politics/15"])
    assert.ok(page.includes('href="../#' + hash + '"'));
  assert.ok(page.includes("16 道") || page.includes("联练 16 题"));
  assert.ok(page.includes("核心 20 条"));
});

test("四份材料按 33 节和 155 段校验，十张专栏原图与正文分开", () => {
  assert.deepEqual(Object.keys(documents), ["meeting", "demand", "work", "outline"]);
  assert.deepEqual(Object.keys(documents).map(k => meta.filter(r => r.ref === k).length), [6,12,11,4]);
  assert.equal(meta.flatMap(r => r.lens).length, 155);
  assert.equal(columns.length, 10);
  assert.deepEqual(meta.flatMap(r => Object.values(r.columns)), Array.from({length:10}, (_,i)=>i+1));
  assert.deepEqual(meta.filter(r => r.figureNote).map(r => [r.id,r.figureNote.id,r.figureNote.point]), [[25,7,1],[26,8,3]]);
  for (const [i,r] of meta.entries()) {
    assert.equal(r.id, i+1);
    assert.equal(r.lens.length, r.digest.length);
    assert.equal(r.text, undefined);
    assert.ok(r.memo.length);
    if (r.figureNote) assert.ok(Object.values(r.columns).includes(r.figureNote.id));
  }
  const sample = [{ref:"work",id:1,lens:[2,2],digest:[hash("甲乙"),hash("丙丁")]}];
  assert.deepEqual(parse("标题\n甲 乙\n图注\n丙丁",sample), [["甲乙","丙丁"]]);
  for (const raw of ["甲乙","丙丁甲乙","甲乙丙戊"]) assert.throws(()=>parse(raw,sample),/未能匹配/);
});

test("20 组核心都能打开原因、示例和题目辨析，普通段落不附解释", () => {
  const ids = new Set();
  for (const r of meta) {
    assert.equal(r.groups.length, r.items.length);
    let prev = [-1,0];
    for (const [p,start,end,k] of [...r.groups].sort((a,b)=>a[0]-b[0] || a[1]-b[1])) {
      const length = r.lens[p] ?? r.figureNote?.text.length;
      assert.ok(p <= r.lens.length && start >= 0 && start < end && end <= length);
      assert.ok(p !== prev[0] || start >= prev[1]);
      prev = [p,end];
      const item = r.items[k];
      assert.ok(item.brief && item.trap && item.tip && item.words.length);
      assert.ok(item.reason.length >= 3 && item.reason.every(([question,why])=>question && why));
      assert.ok(item.sources.every(id=>refs[id]) && item.examples.every(([id])=>refs[id]));
      assert.ok(r.spans.some(([part,a,b,j,kind])=>part === p && j === k && kind === 0 && start <= a && b <= end));
      ids.add(r.id + ":" + k);
    }
    for (const [p,a,b,k] of r.spans)
      assert.ok(r.groups.some(([part,lo,hi,j])=>p === part && j === k && lo <= a && a < b && b <= hi));
    for (const [p,a,b,k] of r.marks) assert.ok(r.items[k] && a >= 0 && a < b && b <= r.memo[p].length);
  }
  assert.equal(core.recall.length, 20);
  assert.equal(ids.size,20);
  assert.deepEqual(ids,new Set(core.recall.map(([n,k])=>n+":"+k)));
  const [n,k] = core.recall[17];
  assert.equal(meta[n-1].items[k].short,"提高直接税比重");
  assert.match(JSON.stringify(meta[n-1].items[k].reason),/调节收入差距/);
  assert.match(JSON.stringify(meta[n-1].items[k].reason),/超额累进税率/);
  assert.equal(meta[30].items[0].short,"消费税与央地财力");
});

test("联练保留 8、15 题和 14 道自拟题，考点回读与真题匹配", () => {
  assert.equal(tests.length,16);
  const target = [...read("./politics.js").matchAll(/economy\/#point(\d+)">([A-D①②])/g)].map(m=>[m[2],+m[1]]);
  assert.deepEqual(target,[["A",10],["B",13],["C",11],["D",12],["①",15],["②",14]]);
  for (const [i,id] of ["GX-ec6e0db319d0e1b8","GX-cb31b31807e7121e"].entries()) {
    const q = bank.find(item=>item.id===id);
    assert.deepEqual(tests[i].slice(1,4),[q.stem,q.options,"ABCD".indexOf(q.answer)]);
  }
  assert.deepEqual(tests[0][5],target.slice(0,4).map(([,i])=>i));
  assert.deepEqual(new Set(tests[1][5]),new Set(target.slice(4).map(([,i])=>i)));
  for (const [n,stem,opts,key,why,points] of tests) {
    assert.ok(stem && opts.length===4 && opts[key] && why && points.length);
    assert.equal(n,core.recall[points[0]-1][0]);
    assert.ok(points.every(i=>core.recall[i-1]));
  }
  assert.equal(new Set(tests.flatMap(t=>t[5])).size,20);
});
