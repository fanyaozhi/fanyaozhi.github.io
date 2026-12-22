"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { bank } = require("./check-questions.cjs");
const data = require("./emergency/study.json");
const { meta, core, tests } = data;
const { model } = require("./emergency/highlights.js");
const source = (name) => fs.readFileSync(require.resolve(name), "utf8");

test("应急管理的 18 节与 10 条速背逐一对应，普通条目无旁批", () => {
  assert.deepEqual(meta.map(r => r.id), Array.from({length: 18}, (_,i) => i+1));
  assert.equal(core.recall.length, 10);
  const expected = new Set(core.recall.map(([n,k]) => n+"."+k));
  assert.equal(expected.size, 10);
  const annotated = new Set();
  const priority = new Set(core.first.flatMap(([n,,ks]) => ks.map(k => n+"."+k)));
  assert.deepEqual(expected, priority);
  for (const row of meta) {
    assert.ok(data.refs[row.ref]);
    assert.equal(row.memo.length, row.items.length);
    assert.equal(row.text, undefined);
    for (const [k,item] of row.items.entries()) {
      const highlighted = !!item.words.length;
      for (const prop of ["brief","why","trap","tip","bad","examples"]) {
        assert.equal(Boolean(item[prop]),highlighted,row.id+"."+k+" "+prop);
      }
      if (!highlighted) continue;
      annotated.add(row.id+"."+k);
      assert.ok(item.words.some(word=>item.answer.includes(word)));
      assert.ok(data.refs[item.documentRef]);
      assert.ok(item.examples.every(([id]) => data.refs[id]));
    }
    for (const [spans, lengths] of [[row.spans,row.lens],[row.marks,row.memo.map(s=>s.length)]]) {
      const ends=lengths.map(()=>0);
      for(const [i,a,b,k,task] of spans) {
        assert.ok(a>=ends[i] && b>a && b<=lengths[i] && row.items[k] && [0,1].includes(task));
        ends[i]=b;
      }
    }
  }
  assert.deepEqual(annotated,expected);
  assert.deepEqual(core.recall.slice(6,8).map(c=>c.slice(2)),[
    ["国家防灾减灾救灾委员会和三个指挥部","加强统筹协调"],
    ["应急管理部","作为牵头部门，靠前发力"],
  ]);
  assert.ok(!JSON.stringify(data).includes("广西加背"));
});

test("行测中的两个专题并列，第 10 题四项与回读位置一致", () => {
  const app=source("./app.js");
  const section=app.slice(app.indexOf('id="political-reading"'),app.indexOf('<div class="home-grid">'));
  for(const url of ["./zhengji/","./emergency/","./emergency/#read","./emergency/#quiz"]) {
    assert.ok(section.includes('href="'+url+'"'));
  }
  const points=[...source("./politics.js").matchAll(/emergency\/#point(\d+)">([A-D])/g)];
  assert.deepEqual(points.map(([,id,letter])=>[letter,...core.recall[id-1].slice(0,2)]),
    [["A",8,3],["B",9,0],["C",5,0],["D",2,2]]);
  const original=bank.find(q=>q.id==="GX-f1247c52a4d168cd");
  assert.deepEqual(tests[0].slice(1,4),[original.stem,original.options,"ABCD".indexOf(original.answer)]);
  assert.equal(tests.length,10);
  for (const [n,,opts,answer] of tests) {
    assert.ok(meta[n-1] && opts.length===4 && opts[answer]);
  }
});

test("精读的星标可按正文位置排序，同一考点再次标星会取消", () => {
  const saved={};
  const options={meta,sourceText:meta.map(r=>r.memo.join("")),isFull:false,
    read:(key,d)=>saved[key]??d,save:(key,val)=>{saved[key]=val}};
  const pins=model(options);
  pins.toggle([6,1]);
  pins.toggle([2,0,4]);
  pins.toggle([6,0]);
  pins.toggle([6,0]);
  assert.deepEqual(model(options).list(),[[2,0,4],[6,1]]);
});
