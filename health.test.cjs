"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {bank} = require("./check-questions.cjs");
const {meta,core,tests,refs,footnote} = require("./health/study.json");
const {hash,parse} = require("./health/source.js");
const read = file => fs.readFileSync(require.resolve(file),"utf8");

test("健康中国的五段正文与篇末原注分别校验，只有七组核心考点配旁批",()=>{
  assert.deepEqual(meta.map(r=>r.id), [1,2,3,4,5]);
  assert.deepEqual(meta.map(r=>r.lens[0]), [70,373,442,252,116]);
  assert.equal(footnote.lens[0],71);
  const grouped=[];
  for(const r of meta){
    assert.equal(r.text,undefined);
    assert.equal(r.digest.length,1);
    let end=0;
    for(const [lo,hi,k] of r.groups){
      assert.ok(lo>=end && hi>lo && hi<=r.lens[0]);
      end=hi;
      const it=r.items[k];
      assert.ok(it.words.length && it.brief && it.why && it.trap && it.tip);
      assert.ok(it.examples.every(([ref])=>refs[ref]));
      assert.ok(r.spans.some(([_,a,b,index])=>index===k && lo<=a && b<=hi));
      grouped.push([r.id,k]);
    }
    for(const [p,a,b,k] of r.spans) {
      assert.equal(p,0);
      assert.ok(r.groups.some(([lo,hi,j])=>k===j && lo<=a && a<b && b<=hi));
    }
    for(const [p,a,b,k] of r.marks)assert.ok(r.items[k] && a>=0 && a<b && b<=r.memo[p].length);
  }
  assert.equal(grouped.length,7);
  assert.deepEqual(grouped,core.recall.map(row=>row.slice(0,2)));
  assert.deepEqual(meta[4].items,[]);
  assert.deepEqual(meta[4].groups,[]);
});

test("健康中国的提取校验拒绝错段、漏段及缺失的官网篇末原注",()=>{
  const part = text=>({lens:[text.length],digest:[hash(text)]});
  const sample={meta:[{id:1,...part("开篇")},{id:2,...part("结语")}],footnote:part("原注")};
  assert.deepEqual(parse("标题\n开 篇\n图片说明\n结语\n原注",sample,true),{paras:["开篇","结语"],note:"原注"});
  assert.throws(()=>parse("开篇\n结语",sample,true),/篇末/);
  assert.throws(()=>parse("开篇\n错误\n原注",sample),/第2段/);
  assert.throws(()=>parse("结语\n开篇\n原注",sample),/第2段/);
});

test("三个精读专题同栏，第七题选项按原题顺序回到对应考点",()=>{
  const home=read("./app.js").split('id="political-reading"')[1].split('</section>')[0];
  for(const path of ["zhengji/","emergency/","health/","health/#quiz","health/#read"])
    assert.ok(home.includes('href="./'+path+'"'));
  const q=bank.find(r=>r.id==="GX-38d42b8a907922e1");
  assert.deepEqual(tests[0].slice(1,4),[q.stem,q.options,"ABCD".indexOf(q.answer)]);
  const links=Array.from(read("./politics.js").matchAll(/health\/#point(\d+)">([A-D])/g));
  assert.deepEqual(links.map(([,i,c])=>[c,+i]),[["A",4],["B",3],["C",2],["D",5]]);
  assert.deepEqual(tests[0][5],links.map(([,i])=>+i));
  assert.equal(tests.length,10);
  for(const [n,,opts,key,,points] of tests){
    assert.ok(meta[n-1] && opts.length===4 && opts[key]);
    assert.ok(points.every(i=>core.recall[i-1]));
  }
});
