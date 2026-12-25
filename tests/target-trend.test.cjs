const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compare}=require('../target-trend.js');
const data={months:{
 '2026-08':{limits:{Food:10000},expenses:[{category:'Food',cents:7000},{category:'Other',cents:9000}]},
 '2026-09':{expenses:[{category:'Food',cents:5000}]},
 '2026-10':{limits:{Food:10000,Transport:5000},expenses:[{category:'Food',cents:12000},{category:'Transport',cents:6000}]},
 '2026-11':{limits:{Food:0},expenses:[{category:'Food',cents:1000}]},
 '2026-12':{limits:{Food:15000},expenses:[]},
 '2027-01':{limits:{Food:20000,Bills:10000},expenses:[{category:'Food',cents:17000},{category:'Bills',cents:10000},{category:'Transport',cents:9000}]}
}};
test('six calendar months, targeted categories only, missing data gap and real zero target',()=>{
 const rows=compare(data,'2027-01','all');
 assert.deepEqual(rows.map(r=>r.month),['2026-08','2026-09','2026-10','2026-11','2026-12','2027-01']);
 assert.deepEqual(rows.map(r=>r.actual),[7000,null,18000,1000,0,27000]);
 assert.deepEqual(rows.map(r=>r.target),[10000,null,15000,0,15000,30000]);
 assert.deepEqual(rows.map(r=>r.count),[1,0,2,1,1,2]);
});
test('single category compares only configured months; unknown and unconfigured categories stay blank',()=>{
 assert.deepEqual(compare(data,'2027-01','Food').map(r=>r.actual),[7000,null,12000,1000,0,17000]);
 assert.deepEqual(compare(data,'2027-01','Transport').map(r=>r.actual),[null,null,6000,null,null,null]);
 assert.ok(compare(data,'2027-01','Personal').every(r=>r.target===null&&r.actual===null));
 assert.equal(compare(data,'2027-13','all').length,0);
});
test('does not invent a target when input is missing, invalid or exceeds safe precision',()=>{
 const invalid={months:{'2027-01':{limits:{Food:-1,Transport:1.5,Bills:'100'},expenses:[]}}};
 assert.ok(compare(invalid,'2027-01','all').every(r=>r.target===null));
 const huge={months:{'2027-01':{limits:{Food:Number.MAX_SAFE_INTEGER,Transport:1},expenses:[]}}};
 assert.equal(compare(huge,'2027-01','all').at(-1).target,null);
});
