/* Payday date arithmetic and state validation. Dates are civil calendar days. */
(function(G){
  'use strict';
  const DAY=86400000, key='jmd-spending-dashboard:v2', categories=['Food','Transport','Bills','Debt','Personal','Other'];
  const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  const days=s=>{if(!dateOk(s))throw Error('Choose a valid date.');return Date.parse(s+'T00:00:00Z')/DAY};
  const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
  const add=(s,n)=>iso(days(s)+n);
  const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const start=(anchor,date)=>add(anchor,Math.floor((days(date)-days(anchor))/14)*14);
  const monthValid=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
  function monthEnd(m){if(!monthValid(m))throw Error('Choose a month.');const d=new Date(m+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);return iso(d.getTime()/DAY)}
  function paydays(anchor,month){const first=month+'-01', end=monthEnd(month);let d=start(anchor,first);if(d<first)d=add(d,14);const result=[];while(d<end){result.push(d);d=add(d,14)}return result}
  const centsOk=n=>Number.isSafeInteger(n)&&n>=0;
  const validConfig=x=>!!x&&['monthly','payday','fortnightly'].includes(x.mode)&&dateOk(x.anchor)&&centsOk(x.expectedCents)&&Array.isArray(x.receipts)&&x.receipts.every(r=>r&&dateOk(r.date)&&centsOk(r.cents)&&r.cents>0)&&new Set(x.receipts.map(r=>r.date)).size===x.receipts.length&&centsOk(x.receipts.reduce((s,r)=>s+r.cents,0));
  function defaultConfig(){return {mode:'monthly',anchor:today(),expectedCents:0,receipts:[]}}
  function config(data){if(data.payCycle===undefined)return defaultConfig();if(!validConfig(data.payCycle))throw Error('Saved pay schedule is invalid. Restore a valid backup before editing.');return data.payCycle}
  function read(){const raw=localStorage.getItem(key);if(raw!==null){const d=JSON.parse(raw);if(!d||!d.months||typeof d.months!=='object'||Array.isArray(d.months))throw Error('Saved budget is invalid.');return d}const previous=JSON.parse(localStorage.getItem('jmd-spending-dashboard:v1')||'null');return {selectedMonth:today().slice(0,7),months:previous?{[today().slice(0,7)]:previous}:{}}}
  function modify(fn){G.BudgetCurrency.assertCurrent();const raw=localStorage.getItem(key), data=read();const c=config(data);fn(data,c);if(!validConfig(c))throw Error('Invalid pay schedule. Nothing saved.');data.payCycle=c;if(localStorage.getItem(key)!==raw)throw Error('Budget changed in another tab. Reload and try again.');localStorage.setItem(key,JSON.stringify(data));G.dispatchEvent(new Event('budget:updated'));return data}
  const sum=xs=>xs.reduce((s,x)=>s+x.cents,0);
  function periodRows(data,from){const to=add(from,14),rows=[];for(const [month,b] of Object.entries(data.months)){if(month<from.slice(0,7)||month>add(to,-1).slice(0,7))continue;(b.expenses||[]).forEach((e,index)=>{if(dateOk(e.date)&&e.date>=from&&e.date<to)rows.push({month,index,expense:e})})}return rows.sort((a,b)=>a.expense.date.localeCompare(b.expense.date))}
  const receiptsBetween=(c,from,to)=>c.receipts.filter(r=>r.date>=from&&r.date<to);
  const monthRows=(data,month)=>(data.months[month]?.expenses||[]);
  const api={key,categories,dateOk,days,add,today,start,monthEnd,paydays,validConfig,config,read,modify,sum,periodRows,receiptsBetween,monthRows};
  G.BudgetPayCycle=Object.freeze(api);if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
