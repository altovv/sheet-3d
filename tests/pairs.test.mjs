/* Row pairs: unrelated rows should almost never produce a proposition, and a planted relation should be found. */
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const window={},css={getPropertyValue:()=>''};vm.runInNewContext(fs.readFileSync(new URL('../skills/sheet-3d/assets/viewer.js',import.meta.url),'utf8'),{window,document:{documentElement:{lang:'en'}},getComputedStyle:()=>css,matchMedia:()=>({matches:true})});
const {findPairs,slice,trendRows}=window.Sheet3DViewer._stat;let x=12345;const rnd=()=>(x=(x*48271)%2147483647)/2147483647,g=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
const S=rows=>{const n=rows[0].length;return slice({dates:Array.from({length:n},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10)),rows:rows.map((values,i)=>({label:'r'+i,values}))},n);};
const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)),T=200;
const falseRate=(n,row)=>many(T,()=>findPairs(S(many(8,()=>row(n)))).pairs.length>0).filter(Boolean).length/T;
for(const n of [14,30,90]){
  test(`noise, 8 rows, ${n} days: under 8% of tables show any pair`,()=>assert.ok(falseRate(n,k=>many(k,()=>100+10*g()))<.08));
  test(`random walks, 8 rows, ${n} days: under 8%`,()=>assert.ok(falseRate(n,k=>{let v=100;return many(k,()=>v+=g());})<.08));
}
test('shared weekend dips and shared growth alone are not a pair',()=>assert.ok(falseRate(60,k=>many(k,i=>100*(i%7>4?.5:1)+8*g()+i*.5))<.08));
test('a two-day delay is found, with the right delay',()=>{let hit=0;for(let k=0;k<100;k++){const a=many(45,()=>100+10*g()),b=a.map((_,i)=>(i>1?a[i-2]:100)*2+12*g());const p=findPairs(S([a,b])).pairs[0];if(p&&p.a===0&&p.b===1&&p.lag===2&&p.same)hit++;}assert.ok(hit>=90,`${hit}/100`);});
test('trend verdict: falling, flat, rising',()=>{const r=trendRows(S([many(30,i=>100-i),many(30,()=>100),many(30,i=>50+i*2)])).rows.map(r=>r.st);assert.deepEqual([...r],[0,1,2]);});
test('a positive metric never falls by more than 100% a week, and rates read as real changes',()=>{const r=trendRows(S([many(30,i=>i===16?5000:0),many(30,i=>i<20?1000:10),many(30,i=>100*1.1**(i/7))])).rows.map(r=>r.wk);assert.ok(r[0]>=-1&&r[1]>=-1,String(r));assert.ok(Math.abs(r[2]-.1)<.01,String(r[2]));});
