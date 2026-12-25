const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compute}=require('../spending-insight.js');
const data=Object.fromEntries([22000,30000,25000,40000,35000,31000].map((x,i)=>['2026-'+String(i+7).padStart(2,'0'),{expenses:[{cents:x*100}]}]));
test('six-month calendar trend, selected and previous totals and average',()=>{
 const p=compute({months:data},'2026-12');
 assert.equal(p.current.total,3100000);
 assert.equal(p.previous.total,3500000);
 assert.equal(p.average,3050000);
 assert.equal(p.comparison,'lower');
 assert.equal(p.percent.toFixed(1),'-11.4');
 assert.equal(p.months[0].key,'2026-07');
});
test('year boundary, missing data and empty months never manufacture a comparison',()=>{
 const p=compute({months:{'2027-01':{expenses:[{cents:600}]} }},'2027-01');
 assert.equal(p.months[0].key,'2026-08');
 assert.equal(p.months[4].key,'2026-12');
 assert.equal(p.previous.hasEntries,false);
 assert.equal(p.average,100);
 assert.equal(p.comparison,'no-previous');
 assert.equal(p.percent,null);
 const noCurrent=compute({months:{'2026-12':{expenses:[]},'2026-11':{expenses:[{cents:1000}]}}},'2026-12');
 assert.equal(noCurrent.comparison,'no-current');
 assert.equal(noCurrent.percent,null);
});
test('zero previous, unchanged and higher totals are handled without division by zero',()=>{
 const model=(previous,current)=>compute({months:{'2026-11':{expenses:[{cents:previous}]},'2026-12':{expenses:[{cents:current}]} }},'2026-12');
 assert.equal(model(0,100).comparison,'from-zero');
 assert.equal(model(0,100).percent,null);
 assert.equal(model(0,0).comparison,'unchanged');
 assert.equal(model(100,100).comparison,'unchanged');
 assert.equal(model(100,200).comparison,'higher');
 assert.equal(model(100,200).percent,100);
});