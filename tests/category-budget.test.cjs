const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../limit-summary.js'),'utf8');
function harness(data,month='2027-01',currency='JMD'){
  function node(){return {hidden:false,textContent:'',max:0,value:0,attrs:{},setAttribute(k,v){this.attrs[k]=v}}}
  const rows=[];
  const empty=node();
  const input={value:month};
  const list={replaceChildren(){rows.length=0},append(row){rows.push(row)}};
  const template={content:{firstElementChild:{cloneNode(){const fields=Object.fromEntries(['h3','path','[data-spent]','[data-budgeted]','[data-percent]','[data-left]','[data-status]','progress'].map(k=>[k,node()]));const classes=new Set();return {fields,classes,querySelector(k){return fields[k]},classList:{toggle(k,active){if(active) classes.add(k)}}}}}}};
  const nodes={'#budget-month': input,'#limit-summary-empty':empty,'#limit-summary-list':list,'#limit-row-template':template};
  const events={};
  vm.runInNewContext(source,{localStorage:{getItem(){return typeof data==='string'?data:JSON.stringify(data)}},document:{querySelector(k){return nodes[k]}},window:{BudgetCurrency:{format(cents){return currency+' '+(cents/100).toFixed(2)}},addEventListener(k,fn){events[k]=fn}},Intl});
  return {rows,empty,input,events};
}
const fictional={months:{'2027-01':{limits:{Food:2000000,Personal:500000,Debt:0,Bills:0,Other:-1},expenses:[{category:'Food',cents:500000},{category:'Food',cents:700000},{category:'Personal',cents:600000},{category:'Debt',cents:1000},{category:'Transport',cents:250000}]},'2027-02':{limits:{Food:100000},expenses:[]}}};
test('category progress preserves cents, currency, ratios and capped over-budget bar',()=>{
  const {rows,empty}=harness(fictional,'2027-01','USD');
  assert.equal(empty.hidden,true);
  const [food,personal,debt,bills,transport]=rows;
  assert.equal(food.fields['[data-spent]'].textContent,'USD 12000.00');
  assert.equal(food.fields['[data-budgeted]'].textContent,' of USD 20000.00');
  assert.equal(food.fields['[data-percent]'].textContent,'60%');
  assert.equal(food.fields['[data-left]'].textContent,'USD 8000.00');
  assert.equal(food.fields.progress.value,1200000);
  assert.equal(personal.fields['[data-percent]'].textContent,'120%');
  assert.equal(personal.fields['[data-left]'].textContent,'USD 1000.00');
  assert.equal(personal.fields['[data-status]'].textContent,'over budget');
  assert.equal(personal.fields.progress.max,500000);
  assert.equal(personal.fields.progress.value,500000);
  assert(personal.classes.has('limit-exceeded'));
  assert.equal(debt.fields['[data-percent]'].textContent,'Zero limit');
  assert.equal(debt.fields.progress.value,1);
  assert(debt.classes.has('limit-exceeded'));
  assert.equal(bills.fields.progress.value,0);
  assert(!bills.classes.has('limit-exceeded'));
  assert.equal(transport.fields['[data-status]'].textContent,'No limit');
  assert(transport.fields.progress.hidden);
  assert(transport.classes.has('limit-unset'));
});
test('selected-month updates and empty or unparseable data have truthful states',()=>{
  const h=harness(fictional);
  h.input.value='2027-02'; h.events['budget:updated']();
  assert.equal(h.rows.length,1);
  assert.equal(h.rows[0].fields['[data-percent]'].textContent,'0%');
  h.input.value='2027-03'; h.events.pageshow();
  assert.equal(h.rows.length,0); assert.equal(h.empty.hidden,false);
  assert.match(harness('broken').empty.textContent,/could not be loaded/);
  const noLimit=harness({months:{'2027-01':{expenses:[{category:'Unknown',cents:300}]}}});
  assert.equal(noLimit.rows.length,1); assert.equal(noLimit.empty.hidden,false);
  assert(noLimit.rows[0].fields.path.attrs.d);
});
