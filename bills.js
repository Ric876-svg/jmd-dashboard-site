(function () {
  'use strict';
  const key = 'jmd-spending-dashboard:v2';
  const $ = id => document.getElementById(id);
  const money = cents => new Intl.NumberFormat('en-JM',{style:'currency',currency:'JMD',currencyDisplay:'code'}).format(cents/100);
  const pad = n => String(n).padStart(2,'0');
  const today = () => {const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());};
  const validMonth = value => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  function validDate(date) {
    return typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date+'T00:00:00Z')) &&
      new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
  }
  function validBills(items) {
    return Array.isArray(items) && items.every(b=>b && typeof b.id==='string' && b.id.length>0 &&
      typeof b.name==='string' && b.name.trim() && Number.isSafeInteger(b.cents) && b.cents>0 &&
      validDate(b.due) && typeof b.paid==='boolean') &&
      new Set(items.map(b=>b.id)).size===items.length &&
      Number.isSafeInteger(items.reduce((total,b)=>total+b.cents,0));
  }
  function read() {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    const legacy = saved ? null : JSON.parse(localStorage.getItem('jmd-spending-dashboard:v1') || 'null');
    const month = today().slice(0,7);
    const data=saved || {selectedMonth:month, months:legacy?{[month]:legacy}:{}};
    if (!data.months || typeof data.months !== 'object' || !validMonth(data.selectedMonth)) throw new Error('Invalid budget');
    if (data.bills !== undefined && !validBills(data.bills)) throw new Error('Invalid bills');
    return data;
  }
  function update(change) {
    const data=read();
    data.bills ??= [];
    change(data.bills);
    if(!validBills(data.bills))throw new Error('Invalid bills');
    localStorage.setItem(key,JSON.stringify(data));
    window.dispatchEvent(new Event('budget:updated'));
    render();
  }
  function message(text){$('bill-message').textContent=text;}
  const form=$('bill-form'), name=$('bill-name'), amount=$('bill-amount'), due=$('bill-date'), month=$('bill-month'), list=$('bill-list');
  let editing=null;
  const overdue = bill => !bill.paid && bill.due < today();
  const sum = items => items.reduce((total,bill)=>total+bill.cents,0);
  const status = bill => bill.paid?'Paid':overdue(bill)?'Overdue':bill.due===today()?'Due today':'Upcoming';
  function reset(){editing=null;form.reset();due.value=month.value===today().slice(0,7)?today():month.value+'-01';$('bill-form-title').textContent='Schedule a bill';$('bill-save').textContent='Add bill';$('bill-cancel').hidden=true;}
  function makeButton(text, label, handler){const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.addEventListener('click',handler);return b;}
  function renderCalendar(items){
    const grid=$('bill-calendar');grid.replaceChildren();
    for(const day of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']){const h=document.createElement('span');h.className='bill-weekday';h.textContent=day;grid.append(h);}
    const [y,m]=month.value.split('-').map(Number);
    const start=new Date(y,m-1,1).getDay(), days=new Date(y,m,0).getDate();
    for(let i=0;i<start;i++)grid.append(document.createElement('span'));
    for(let d=1;d<=days;d++){
      const date=month.value+'-'+pad(d);
      const entries=items.filter(bill=>bill.due===date);
      const b=makeButton(String(d),date+', '+entries.length+' scheduled bills',()=>{
        if(editing!==null && !confirm('Discard the current bill edit?'))return;
        reset();due.value=date;name.focus();
      });
      if(date===today())b.classList.add('today');
      if(entries.length){const count=document.createElement('span');count.className='bill-count'+(entries.some(overdue)?' late':'');count.textContent=entries.length;b.append(count);}
      grid.append(b);
    }
  }
  function render(){
    const all=read().bills || [];
    const monthly=all.filter(b=>b.due.startsWith(month.value+'-'));
    const total=sum(monthly), paid=sum(monthly.filter(b=>b.paid)), past=all.filter(overdue);
    $('bill-due').textContent=money(total);$('bill-paid').textContent=money(paid);$('bill-outstanding').textContent=money(total-paid);$('bill-overdue').textContent=money(sum(past));
    const pct=total?Math.round(paid/total*100):0;
    $('bill-progress').value=pct;
    $('bill-progress-text').textContent=total?pct+'% of scheduled amount paid • '+monthly.filter(b=>b.paid).length+' of '+monthly.length+' bills':'No bills scheduled';
    renderCalendar(monthly);
    const filter=$('bill-filter').value;
    const visible=(filter==='all'?all:filter==='overdue'?past:monthly).slice().sort((a,b)=>a.due.localeCompare(b.due)||a.name.localeCompare(b.name));
    list.replaceChildren();$('bill-empty').hidden=visible.length>0;
    for(const bill of visible){
      const row=document.createElement('li'), info=document.createElement('div'), title=document.createElement('strong'), detail=document.createElement('small'), badge=document.createElement('span'), actions=document.createElement('div');
      info.className='bill-info';title.textContent=bill.name;detail.textContent=money(bill.cents)+' • Due '+bill.due;badge.className='bill-status '+(bill.paid?'paid':overdue(bill)?'late':'pending');badge.textContent=status(bill);info.append(title,detail,badge);
      actions.className='bill-row-actions';
      const validAction = fn => {try{fn();}catch{message('Could not update the bill. No changes were saved.');}};
      const toggle=makeButton(bill.paid?'Mark unpaid':'Mark paid',(bill.paid?'Mark unpaid: ':'Mark paid: ')+bill.name,()=>validAction(()=>{
        update(items=>{const item=items.find(b=>b.id===bill.id);if(!item)throw new Error();item.paid=!item.paid;});
        if(editing===bill.id)reset();
        message('Bill status updated. Dashboard expenses were not changed.');
      }));
      if(!bill.paid)toggle.className='primary';
      actions.append(toggle,makeButton('Edit','Edit '+bill.name,()=>{
        editing=bill.id;name.value=bill.name;amount.value=(bill.cents/100).toFixed(2);due.value=bill.due;$('bill-form-title').textContent='Edit bill';$('bill-save').textContent='Save changes';$('bill-cancel').hidden=false;name.focus();
      }),makeButton('Remove','Remove '+bill.name,()=>{if(!confirm('Remove '+bill.name+' from the bills calendar? Logged expenses will be kept.'))return;validAction(()=>{update(items=>{const i=items.findIndex(b=>b.id===bill.id);if(i<0)throw new Error();items.splice(i,1);});if(editing===bill.id)reset();message('Bill removed.');});}));
      row.append(info,actions);list.append(row);
    }
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const label=name.value.trim(), cents=Math.round(amount.valueAsNumber*100), date=due.value;
    if(!label||!Number.isSafeInteger(cents)||cents<=0||!validDate(date)){message('Enter a bill name, positive amount and valid due date.');return;}
    try{
      const wasEditing=editing!==null;
      update(items=>{
        if(wasEditing){const item=items.find(b=>b.id===editing);if(!item)throw new Error();Object.assign(item,{name:label,cents,due:date});}
        else items.push({id:Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join(''),name:label,cents,due:date,paid:false});
      });
      month.value=date.slice(0,7);$('bill-filter').value='month';reset();render();message(wasEditing?'Bill updated.':'Bill scheduled.');name.focus();
    }catch{message('Could not save the bill. Check your saved budget and try again.');}
  });
  $('bill-cancel').addEventListener('click',reset);
  month.addEventListener('change',()=>{if(!validMonth(month.value)){month.value=today().slice(0,7);}if(editing===null)reset();render();});
  $('bill-filter').addEventListener('change',render);
  window.addEventListener('storage',event=>{if(event.key===key){try{render();}catch{message('Saved data could not be loaded.');}}});
  try {month.value=read().selectedMonth;reset();render();} catch {message('Saved budgets could not be loaded. Your existing data has not been changed.');form.querySelector('button[type=submit]').disabled=true;}
})();
