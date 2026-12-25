(function(){
'use strict';
const P=window.BudgetPayCycle,$=id=>document.getElementById(id), cash=n=>window.BudgetCurrency.format(n), amount=id=>Math.round($(id).valueAsNumber*100);
const fmt=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-JM',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const label=(id,s)=>$(id).textContent=s, status=s=>label('pay-status',s);
function safe(fn){try{fn()}catch(e){status(e.message||'Unable to update budget.');}}
const mk=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const button=(text,fn)=>{const e=mk('button',text);e.type='button';e.onclick=()=>safe(fn);return e};
function row(list,name,sub,value,actions=[]){const l=mk('li'), desc=mk('div');desc.append(mk('strong',name),mk('small',sub));const money=mk('span',value);money.className='pay-row-amount';l.append(desc,money);if(actions.length){const a=mk('div');a.className='pay-actions';a.append(...actions);l.append(a)}list.append(l)}
function empty(list,s){if(!list.children.length)list.append(mk('li',s))}
let from,editing=null,removed=null,view='period',monthTouched=false, scheduleAnchor;
function data(){const d=P.read();return [d,P.config(d)]}
function bounds(){const last=P.add(from,13);for(const id of ['period-date','receipt-date']){$(id).min=from;$(id).max=last}return last}
function defaultDate(){const t=P.today();return t>=from&&t<=P.add(from,13)?t:from}
function resetExpense(){editing=null;$('period-expense-form').reset();$('period-date').value=defaultDate();label('period-save','Add expense');$('period-cancel').hidden=true}
function resetReceipt(){$('receipt-date').readOnly=false;$('receipt-date').value=from;$('receipt-amount').value=''}
function setPeriod(d){from=d;bounds();resetExpense();resetReceipt();if(!monthTouched)$('pay-month').value=from.slice(0,7);render()}
function same(row,expense){return JSON.stringify(row)===JSON.stringify(expense)}
function render(){
 const [d,c]=data();
 if(scheduleAnchor!==c.anchor){scheduleAnchor=c.anchor;from=P.start(c.anchor,from||P.today());bounds();resetExpense();resetReceipt()}
 const to=P.add(from,14), last=P.add(from,13), rows=P.periodRows(d,from), rec=P.receiptsBetween(c,from,to), income=P.sum(rec), spent=P.sum(rows.map(x=>x.expense));
 label('schedule-note','Payday anchor: '+fmt(c.anchor)+' · repeats every 14 days. Change this in Settings.');
 label('period-title',fmt(from)+' – '+fmt(last));label('period-income',rec.length?cash(income):'Not recorded');label('period-spent',cash(spent));label('period-left',rec.length?cash(income-spent):'—');$('period-left').classList.toggle('negative',rec.length>0&&spent>income);
 label('period-planned',c.expectedCents?'Expected pay: '+cash(c.expectedCents)+' (estimate only)':'Set expected pay in Settings to see your planned income.');
 $('period-progress').value=income?Math.min(100,spent/income*100):0;
 const relevant=[...new Set([from.slice(0,7),last.slice(0,7)])];const undated=relevant.flatMap(m=>P.monthRows(d,m)).filter(e=>!P.dateOk(e.date));
 label('undated-note',undated.length?undated.length+' existing undated expense(s) in the overlapping month(s) are included in monthly totals, not this fortnight. Edit their dates on the monthly dashboard to include them.':'Each dated expense belongs to exactly one pay cycle.');
 const rl=$('receipt-list');rl.replaceChildren();for(const r of rec.sort((a,b)=>a.date.localeCompare(b.date))){row(rl,fmt(r.date),'Pay received',cash(r.cents),[button('Edit',()=>{$('receipt-date').value=r.date;$('receipt-date').readOnly=true;$('receipt-amount').value=(r.cents/100).toFixed(2);$('receipt-amount').focus()}),button('Remove',()=>{if(!confirm('Remove this recorded pay?'))return;P.modify((d,c)=>{const i=c.receipts.findIndex(x=>x.date===r.date&&x.cents===r.cents);if(i<0)throw Error('Pay changed. Reload and try again.');c.receipts.splice(i,1)});resetReceipt();render()})])}empty(rl,'No pay recorded for this cycle.');
 const el=$('period-expenses');el.replaceChildren();for(const r of rows){const e=r.expense;row(el,e.name,e.category+' · '+fmt(e.date),cash(e.cents),[button('Edit',()=>{editing=r;$('period-name').value=e.name;$('period-amount').value=(e.cents/100).toFixed(2);$('period-category').value=e.category;$('period-date').value=e.date;label('period-save','Save changes');$('period-cancel').hidden=false;$('period-name').focus()}),button('Remove',()=>{P.modify(d=>{const arr=d.months[r.month]?.expenses;if(!arr||!same(arr[r.index],e))throw Error('Expense changed. Reload and try again.');arr.splice(r.index,1)});removed=r;$('period-undo').hidden=false;resetExpense();render();status('Expense removed. Undo is available.')})])}empty(el,'No dated expenses for this cycle.');
 for(const el of document.querySelectorAll('.base-label'))el.textContent='('+window.BudgetCurrency.getBase()+')';
 renderMonth(d,c);
}
function renderMonth(d,c){
 const m=$('pay-month').value;if(!m)return;const dates=P.paydays(c.anchor,m), rc=P.receiptsBetween(c,m+'-01',P.monthEnd(m)), recorded=P.sum(rc), spent=P.sum(P.monthRows(d,m)), est=dates.length*c.expectedCents, manual=d.months[m]?.income;
 label('month-scheduled',c.expectedCents?cash(est):'Not set');label('month-recorded',rc.length?cash(recorded):'Not recorded');label('month-spent',cash(spent));
 label('month-detail',dates.length+' paydays · '+(rc.length?'Recorded pay less spending: '+cash(recorded-spent)+'. ':'')+'Monthly dashboard income: '+(manual!==undefined&&manual!==''?cash(Math.round(Number(manual)*100)):'Not set')+'. Actual expenses include all dated and undated spending.');
 $('apply-pay').disabled=!rc.length;
 const cal=$('pay-calendar');cal.replaceChildren();for(const dt of dates){const receipt=rc.find(r=>r.date===dt);row(cal,fmt(dt),receipt?'Recorded pay':'Scheduled payday',receipt?cash(receipt.cents):c.expectedCents?cash(c.expectedCents)+' expected':'Amount not set',[button('Open cycle',()=>{switchView('period');setPeriod(dt);$('period-title').scrollIntoView({block:'center'})})])}
 for(const r of rc.filter(r=>!dates.includes(r.date)))row(cal,fmt(r.date),'Received on other date',cash(r.cents));
 const bills=$('month-bills');bills.replaceChildren();const due=(d.bills||[]).filter(b=>!b.paid&&b.due?.startsWith(m)).sort((a,b)=>a.due.localeCompare(b.due));for(const b of due)row(bills,b.name,'Due '+fmt(b.due)+' · cycle '+fmt(P.start(c.anchor,b.due)),cash(b.cents));empty(bills,'No unpaid bills due this month.');
}
function switchView(v){view=v;$('period-view').hidden=v!=='period';$('period-mode').setAttribute('aria-pressed',String(v==='period'));$('planner-mode').setAttribute('aria-pressed',String(v==='planner'));label('month-summary-title',v==='planner'?'Monthly payday planner':'Monthly summary')}
safe(()=>{const [,c]=data();from=P.start(c.anchor,P.today());scheduleAnchor=c.anchor;$('pay-month').value=P.today().slice(0,7);bounds();resetExpense();resetReceipt();switchView(new URLSearchParams(location.search).get('view')==='planner'||c.mode==='payday'?'planner':'period');render()});
$('period-mode').onclick=()=>switchView('period');$('planner-mode').onclick=()=>switchView('planner');$('previous-period').onclick=()=>safe(()=>setPeriod(P.add(from,-14)));$('next-period').onclick=()=>safe(()=>setPeriod(P.add(from,14)));
$('pay-month').onchange=()=>safe(()=>{monthTouched=true;render()});
$('period-date').onchange=()=>{$('period-date').setCustomValidity('')};
$('period-cancel').onclick=resetExpense;
$('receipt-form').onsubmit=ev=>{ev.preventDefault();safe(()=>{const date=$('receipt-date').value,cents=amount('receipt-amount');if(date<from||date>=P.add(from,14)||!Number.isSafeInteger(cents)||cents<=0)throw Error('Enter valid pay for this period.');P.modify((d,c)=>{const old=c.receipts.find(r=>r.date===date);if(old){if(!confirm('Replace the received pay total on this date?'))throw Error('Pay unchanged.');old.cents=cents}else c.receipts.push({date,cents})});resetReceipt();render();status('Pay recorded.')})};
$('period-expense-form').onsubmit=ev=>{ev.preventDefault();safe(()=>{const name=$('period-name').value.trim(),cents=amount('period-amount'),date=$('period-date').value,category=$('period-category').value;if(!name||!Number.isSafeInteger(cents)||cents<=0||!P.dateOk(date)||date<from||date>=P.add(from,14)||!P.categories.includes(category))throw Error('Enter a valid expense within this pay cycle.');const month=date.slice(0,7);P.modify(d=>{const dest=d.months[month]??={income:'',expenses:[]};const expense={...editing?.expense,name,cents,category,date};if(editing){const arr=d.months[editing.month]?.expenses;if(!arr||!same(arr[editing.index],editing.expense))throw Error('Expense changed in another tab. Reload and try again.');if(editing.month===month)arr[editing.index]=expense;else{arr.splice(editing.index,1);dest.expenses.push(expense)}}else dest.expenses.push(expense)});resetExpense();render();status('Expense saved to both views.')})};
$('period-undo').onclick=()=>safe(()=>{if(!removed)return;P.modify(d=>{const arr=(d.months[removed.month]??={income:'',expenses:[]}).expenses;arr.splice(Math.min(removed.index,arr.length),0,removed.expense)});removed=null;$('period-undo').hidden=true;render();status('Expense restored.')});
$('apply-pay').onclick=()=>safe(()=>{const m=$('pay-month').value;P.modify((d,c)=>{const entries=P.receiptsBetween(c,m+'-01',P.monthEnd(m));if(!entries.length)throw Error('Record actual pay first.');const total=P.sum(entries);const b=d.months[m]??={income:'',expenses:[]};if(!confirm('Replace monthly dashboard income for '+m+' with '+cash(total)+'? Existing income is '+(b.income===''?'not set':cash(Math.round(Number(b.income)*100)))+'. Expenses will not change.'))throw Error('Income unchanged.');b.income=(total/100).toFixed(2)});render();status('Monthly dashboard income updated.')});
window.addEventListener('budget:quick-added',()=>safe(render));
window.addEventListener('storage',e=>{if(e.key===P.key){editing=null;removed=null;$('period-undo').hidden=true;safe(()=>{resetExpense();resetReceipt();render();status('Updated from another tab.')})}});
})();