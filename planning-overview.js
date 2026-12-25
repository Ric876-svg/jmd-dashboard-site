/* Your Progress tabs: real bill amounts and goal ledger totals, never estimated data. */
(function(G){
'use strict';
const key='jmd-spending-dashboard:v2',types=['bills','savings','debts'];
const good=n=>Number.isSafeInteger(n)&&n>=0;
function metric(value,target,count,completed){
 const valid=good(value)&&good(target)&&target>0;
 return {value:valid?Math.min(value,target):0,target:valid?target:0,count,completed,percent:valid?Math.min(100,Math.round(value/target*100)):null};
}
function goals(items){
 const list=(Array.isArray(items)?items:[]).filter(g=>g&&good(g.targetCents)&&g.targetCents>0&&good(g.initialProgressCents)&&Array.isArray(g.transactions)&&g.transactions.every(tx=>good(tx?.cents)));
 let target=0,value=0,completed=0;
 for(const g of list){
  const progress=g.initialProgressCents+g.transactions.reduce((sum,tx)=>sum+tx.cents,0);
  if(!good(progress))continue;
  const actual=Math.min(g.targetCents,progress);
  value+=actual;target+=g.targetCents;if(actual===g.targetCents)completed++;
 }
 return metric(value,target,list.length,completed);
}
function compute(data,month){
 const bills=(Array.isArray(data?.bills)?data.bills:[]).filter(b=>b&&typeof b.due==='string'&&b.due.startsWith(month+'-')&&good(b.cents)&&b.cents>0);
 const paid=bills.filter(b=>b.paid===true);
 const sum=items=>items.reduce((s,b)=>s+b.cents,0);
 return {bills:metric(sum(paid),sum(bills),bills.length,paid.length),savings:goals(data?.savingsGoals),debts:goals(data?.debts)};
}
if(typeof module!=='undefined')module.exports={compute};
if(typeof document==='undefined')return;
const byId=id=>document.getElementById(id), list=byId('progress-tab-list');
if(!list)return;
const motion=G.matchMedia('(prefers-reduced-motion: reduce)');
let current='bills',values=compute({},''),animation=0;
try{const prior=sessionStorage.getItem('jmd-spending-dashboard:progress-tab');if(types.includes(prior))current=prior}catch{}
function money(cents){return G.BudgetCurrency.format(cents)}
const text=(id,value)=>{byId(id).textContent=value};
function paint(type,m){
 const id='plan-'+type+'-',valid=m.percent!==null,panel=byId('progress-panel-'+type),ring=byId(id+'ring'),bar=byId(id+'progress');
 panel.dataset.valid=String(valid);panel.dataset.zero=String(!valid||m.percent===0);
 text(id+'label',valid?m.percent+'%':'—');
 text(id+'ring-note',valid?({bills:'Paid',savings:'Saved',debts:'Repaid'}[type]):'Not set');
 text(id+'amount',valid?money(m.value):'No target yet');
 text(id+'target',valid?'of '+money(m.target):'');
 let note;
 if(type==='bills')note=valid?m.completed+' of '+m.count+' bills marked paid · by amount.':'Schedule a bill for this month to track payments.';
 else if(type==='savings')note=valid?m.completed+' of '+m.count+' savings goals complete.':'Create a savings goal to start tracking.';
 else note=valid?money(m.target-m.value)+' outstanding · '+m.completed+' of '+m.count+' debts repaid.':'Add a debt to track payoff progress.';
 text(id+'note',note);
 bar.value=valid?m.percent:0;
 bar.setAttribute('aria-valuetext',valid?m.percent+' percent':'No target set');
 ring.style.strokeDashoffset=String(valid?100-m.percent:100);
}
function update(){
 try{values=compute(JSON.parse(localStorage.getItem(key)||'{}'),byId('budget-month').value)}catch{values=compute({},'')}
 for(const type of types)paint(type,values[type]);
}
function activate(type,focus=false,animate=true){
 if(!types.includes(type))return;
 const previous=current;current=type;
 const index=types.indexOf(type);list.style.setProperty('--progress-active',String(index));
 for(const t of types){const selected=t===type,tab=byId('progress-tab-'+t),panel=byId('progress-panel-'+t);tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;panel.hidden=!selected;}
 if(focus)byId('progress-tab-'+type).focus();
 try{sessionStorage.setItem('jmd-spending-dashboard:progress-tab',type)}catch{}
 if(animate&&!motion.matches&&previous!==type){
   const ring=byId('plan-'+type+'-ring'),m=values[type],token=++animation;
   ring.style.transition='none';ring.style.strokeDashoffset='100';
   G.requestAnimationFrame(()=>G.requestAnimationFrame(()=>{ring.style.transition='';if(token===animation&&current===type)ring.style.strokeDashoffset=String(m.percent===null?100:100-m.percent)}));
 }else{animation++;paint(type,values[type]);}
}
for(const type of types){
 const tab=byId('progress-tab-'+type);
 tab.addEventListener('click',()=>activate(type));
 tab.addEventListener('keydown',e=>{const n=types.indexOf(type);let next;if(e.key==='ArrowRight')next=types[(n+1)%types.length];else if(e.key==='ArrowLeft')next=types[(n+types.length-1)%types.length];else if(e.key==='Home')next=types[0];else if(e.key==='End')next=types[types.length-1];else return;e.preventDefault();activate(next,true)});
}
update();activate(current,false,false);
byId('budget-month').addEventListener('change',update);
G.addEventListener('budget:updated',update);
G.addEventListener('storage',e=>{if(e.key===key||e.key===null)update()});
G.addEventListener('pageshow',update);
})(typeof window==='undefined'?globalThis:window);
