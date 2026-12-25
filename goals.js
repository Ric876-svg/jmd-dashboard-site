/* Debt and savings planner: progress only; no transactions are added to monthly spending. */
(function () {
  'use strict';
  const KEY = 'jmd-spending-dashboard:v2';
  const debt = document.body.dataset.goalKind === 'debt';
  const field = debt ? 'debts' : 'savingsGoals';
  const term = debt ? 'debt' : 'goal';
  const action = debt ? 'repayment' : 'contribution';
  const fmt = cents => window.BudgetCurrency.format(cents);
  const get = id => document.getElementById(id);
  const form = get('goal-form');
  const name = get('goal-name'), target = get('goal-target'), start = get('goal-start'), due = get('goal-date');
  const save = get('goal-save'), cancel = get('goal-cancel'), title = get('goal-form-title');
  const list = get('goal-list'), message = get('goal-message');
  let editing = null;
  const createDetails = debt ? null : get('savings-create-details');
  const addPanel = debt ? null : get('savings-contribution-panel');
  const addButton = debt ? null : get('savings-add');
  const addForm = debt ? null : get('savings-contribution-form');
  const goalSelect = debt ? null : get('savings-goal-select');
  const addAmount = debt ? null : get('savings-add-amount');
  const expandedGoals = new Set();

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function id() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, value => value.toString(16).padStart(2, '0')).join('');
  }
  function amount(raw, optional = false) {
    const value = raw.trim();
    if (optional && value === '') return 0;
    if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(value)) throw Error('Enter an amount with no more than two decimal places.');
    const [whole, decimals=''] = value.split('.');
    const cents = Number(whole) * 100 + Number(decimals.padEnd(2,'0'));
    if (!Number.isSafeInteger(cents) || cents < (optional ? 0 : 1)) throw Error('Enter a valid positive amount.');
    return cents;
  }
  function validDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date;
  }
  function sum(values) {
    const n = values.reduce((a,b) => a+b, 0);
    if (!Number.isSafeInteger(n) || n < 0) throw Error('Saved amounts exceed the supported range.');
    return n;
  }
  function progress(goal) {
    return sum([goal.initialProgressCents, ...goal.transactions.map(t => t.cents)]);
  }
  function validate(goal) {
    return goal && typeof goal.id === 'string' && typeof goal.name === 'string' &&
      goal.name.trim() && Number.isSafeInteger(goal.targetCents) && goal.targetCents > 0 &&
      Number.isSafeInteger(goal.initialProgressCents) && goal.initialProgressCents >= 0 &&
      (goal.deadline === '' || validDate(goal.deadline)) && Array.isArray(goal.transactions) &&
      goal.transactions.every(t => t && typeof t.id === 'string' && Number.isSafeInteger(t.cents) && t.cents > 0 && validDate(t.date)) &&
      new Set(goal.transactions.map(t => t.id)).size === goal.transactions.length &&
      progress(goal) <= goal.targetCents;
  }
  function read() {
    const raw = localStorage.getItem(KEY);
    const month=today().slice(0,7);
    const legacy=raw===null?JSON.parse(localStorage.getItem('jmd-spending-dashboard:v1')||'null'):null;
    const data=raw===null?{selectedMonth:month,months:legacy?{[month]:legacy}:{}}:JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.months || typeof data.months !== 'object' || Array.isArray(data.months))
      throw Error('Saved budget data could not be read. Restore a valid backup before editing.');
    if (data[field] === undefined) data[field] = [];
    if (!Array.isArray(data[field]) || !data[field].every(validate) || new Set(data[field].map(g=>g.id)).size !== data[field].length)
      throw Error('Saved planner data could not be read. Your data was not changed.');
    return data;
  }
  function mutate(change) {
    const state = read();
    change(state[field]);
    if (!state[field].every(validate)) throw Error('The change would create an invalid planner entry.');
    // Verify totals before saving and preserve all other root fields.
    sum(state[field].map(g=>g.targetCents));
    sum(state[field].map(progress));
    window.BudgetCurrency.assertCurrent();
    localStorage.setItem(KEY, JSON.stringify(state));
    window.dispatchEvent(new Event('budget:updated'));
  }
  function notify(text, error=false) {
    message.textContent = text;
    message.dataset.error = String(error);
  }
  function safe(fn) {
    try { fn(); }
    catch(error) { notify(error.message || 'The change could not be saved.',true); }
  }
  function element(tag, cls, text) {
    const item = document.createElement(tag);
    if (cls) item.className=cls;
    if (text !== undefined) item.textContent=text;
    return item;
  }
  function button(text, fn, cls='') {
    const b=element('button',cls,text);
    b.type='button'; b.addEventListener('click',()=>safe(fn));
    return b;
  }
  function dlPair(dl,label,value) {
    const block=element('div');
    block.append(element('dt','',label),element('dd','',value));
    dl.append(block);
  }
  function find(goals, goalId) {
    const i=goals.findIndex(g=>g.id===goalId);
    if(i<0) throw Error('This entry was removed. Refresh the page.');
    return i;
  }
  function resetForm() {
    editing=null;
    form.reset();
    cancel.hidden=true;
    title.textContent=debt?'Add a debt':'Create a saving goal';
    save.textContent=debt?'Add debt':'Add goal';
    if(createDetails)createDetails.open=false;
  }
  function edit(goal) {
    // Read fresh record rather than trust the displayed card.
    const goals=read()[field], item=goals[find(goals,goal.id)];
    editing={ id:item.id, original:JSON.stringify(item) };
    name.value=item.name; target.value=(item.targetCents/100).toFixed(2);
    start.value=item.initialProgressCents ? (item.initialProgressCents/100).toFixed(2) : '';
    due.value=item.deadline;
    title.textContent=debt?'Edit debt':'Edit saving goal'; save.textContent='Save changes'; cancel.hidden=false;
    if(createDetails)createDetails.open=true;
    name.focus(); form.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  function remove(goal) {
    if(!window.confirm('Remove '+goal.name+' and its progress history? This will not modify monthly spending.')) return;
    mutate(goals=>goals.splice(find(goals,goal.id),1));
    if(editing?.id===goal.id) resetForm();
    render(); notify((debt?'Debt':'Goal')+' removed.');
  }
  function dateLabel(date) {
    return new Intl.DateTimeFormat('en-JM',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})
      .format(new Date(date+'T00:00:00Z'));
  }
  function recordProgress(goalId, raw) {
    const cents=amount(raw);
    mutate(goals=>{
      const item=goals[find(goals,goalId)];
      if(cents>item.targetCents-progress(item))throw Error('This amount exceeds the remaining '+(debt?'balance.':'target.')+' Edit the '+term+' to adjust its amount.');
      item.transactions.push({id:id(),cents,date:today()});
    });
  }
  function closeContribution(focus=false) {
    if(!addPanel)return;
    addPanel.hidden=true;addButton.setAttribute('aria-expanded','false');addForm.reset();
    if(focus)addButton.focus();
  }
  function refreshContributionLimit() {
    if(!goalSelect||!goalSelect.value)return;
    const item=read()[field].find(g=>g.id===goalSelect.value);
    if(item)addAmount.max=((item.targetCents-progress(item))/100).toFixed(2);
  }
  function renderSavings(goals,total,done) {
    if(!addButton)return;
    const percent=total?Math.round(done/total*100):0;
    get('savings-percent').textContent=total?percent+'%':'No target yet';
    get('savings-meter').value=percent;
    get('savings-meter').setAttribute('aria-valuetext',total?percent+' percent':'No savings target set');
    const month=today().slice(0,7);
    get('savings-month-total').textContent=fmt(sum(goals.flatMap(g=>g.transactions.filter(t=>t.date.slice(0,7)===month).map(t=>t.cents))));
    const available=goals.filter(g=>progress(g)<g.targetCents),previous=goalSelect.value;
    goalSelect.replaceChildren(...available.map(g=>{const opt=element('option','',g.name);opt.value=g.id;return opt}));
    if(available.some(g=>g.id===previous))goalSelect.value=previous;
    addButton.textContent=available.length?'+ Add savings':'+ Create savings goal';
    if(!available.length)closeContribution();
    refreshContributionLimit();
  }
  if(addButton) {
    addButton.addEventListener('click',()=>safe(()=>{
      if(!goalSelect.options.length){createDetails.open=true;name.focus();return}
      if(!addPanel.hidden){closeContribution(true);return}
      addPanel.hidden=false;addButton.setAttribute('aria-expanded','true');refreshContributionLimit();goalSelect.focus();
    }));
    get('savings-close').addEventListener('click',()=>closeContribution(true));
    goalSelect.addEventListener('change',()=>safe(refreshContributionLimit));
    addForm.addEventListener('submit',event=>{
      event.preventDefault();
      safe(()=>{
        if(!goalSelect.value)throw Error('Choose a savings goal.');
        recordProgress(goalSelect.value,addAmount.value);closeContribution();render();notify('Contribution recorded. Monthly spending is unchanged.');addButton.focus();
      });
    });
  }
  function makeCard(goal) {
    const done=progress(goal), left=goal.targetCents-done, percentage=Math.round(done/goal.targetCents*100);
    const card=element('article','goal-card');
    const heading=element('div','goal-heading');
    heading.append(element('h3','',goal.name));
    if(left===0) heading.append(element('span','goal-tag',debt?'Paid off':'Goal reached'));
    else if(goal.deadline && goal.deadline<today()) heading.append(element('span','goal-tag overdue','Past deadline'));
    if(debt)card.append(heading);
    if(goal.deadline) card.append(element('div','goal-muted',(debt?'Payoff deadline: ':'Target date: ')+dateLabel(goal.deadline)));
    const amounts=element('dl','goal-amounts');
    dlPair(amounts,debt?'Outstanding':'Saved',fmt(debt?left:done));
    dlPair(amounts,debt?'Repaid':'Still to save',fmt(debt?done:left));
    card.append(amounts,element('div','goal-muted',(debt?'Original balance: ':'Target: ')+fmt(goal.targetCents)));
    const bar=element('div','goal-progress');
    const meter=element('progress');
    meter.max=goal.targetCents; meter.value=done;
    meter.textContent=percentage+'%';
    meter.setAttribute('aria-label',goal.name+' progress: '+percentage+' percent');
    bar.append(meter,element('div','goal-muted',percentage+'% '+(debt?'repaid':'saved')));
    if(debt)card.append(bar);
    if(left>0) {
      const record=element('form','goal-record'), group=element('div');
      const input=element('input'); input.type='number'; input.inputMode='decimal'; input.required=true;
      input.min='0.01'; input.step='0.01'; input.max=(left/100).toFixed(2); input.id='amount-'+goal.id;
      const label=element('label','',debt?'Repayment amount':'Contribution amount'); label.htmlFor=input.id;
      group.append(label,input);
      const submit=element('button','primary',debt?'Record repayment':'Record contribution'); submit.type='submit';
      record.append(group,submit);
      record.addEventListener('submit',event=>{
        event.preventDefault();
        safe(()=>{
          recordProgress(goal.id,input.value);
          render(); notify((debt?'Repayment':'Contribution')+' recorded. Monthly spending is unchanged.');
        });
      });
      card.append(record);
    }
    if(goal.transactions.length>0) {
      const history=element('details','goal-history');
      history.append(element('summary','',goal.transactions.length+' recorded '+action+(goal.transactions.length===1?'':'s')));
      const entries=element('ul');
      [...goal.transactions].reverse().forEach(transaction=>{
        const row=element('li');
        row.append(element('span','',dateLabel(transaction.date)+' / '+fmt(transaction.cents)+' '));
        const undo=button('Remove',()=>{
          if(!window.confirm('Remove this '+action+' from progress history? Monthly spending will not change.')) return;
          mutate(goals=>{
            const item=goals[find(goals,goal.id)];
            const index=item.transactions.findIndex(t=>t.id===transaction.id);
            if(index<0) throw Error('This '+action+' was already removed.');
            item.transactions.splice(index,1);
          });
          render(); notify('Progress history updated.');
        });
        undo.setAttribute('aria-label','Remove '+fmt(transaction.cents)+' '+action+' on '+dateLabel(transaction.date));
        row.append(undo); entries.append(row);
      });
      history.append(entries); card.append(history);
    }
    const actions=element('div','goal-actions');
    actions.append(button('Edit',()=>edit(goal)),button('Remove',()=>remove(goal)));
    card.append(actions);
    if(!debt) {
      card.classList.add('savings-bucket');
      const disclosure=element('details','savings-bucket-details');
      disclosure.open=expandedGoals.has(goal.id);
      const summary=element('summary','savings-bucket-summary');
      const ring=element('span','savings-bucket-ring');
      ring.style.setProperty('--bucket-progress',percentage+'%');
      ring.setAttribute('aria-label',percentage+' percent saved');
      ring.append(element('span','savings-ring-center',percentage+'%'));
      const copy=element('span','savings-bucket-copy');
      copy.append(element('strong','',goal.name),element('span','savings-bucket-amount',fmt(done)+' / '+fmt(goal.targetCents)));
      if(left===0)copy.append(element('span','goal-tag','Goal reached'));
      else if(goal.deadline&&goal.deadline<today())copy.append(element('span','goal-tag overdue','Past deadline'));
      const chevron=element('span','savings-chevron','›');chevron.setAttribute('aria-hidden','true');
      summary.append(ring,copy,chevron);
      const body=element('div','savings-bucket-body');
      while(card.firstChild)body.append(card.firstChild);
      disclosure.append(summary,body);
      disclosure.addEventListener('toggle',()=>{if(disclosure.open)expandedGoals.add(goal.id);else expandedGoals.delete(goal.id)});
      card.append(disclosure);
    }
    return card;
  }
  function render() {
    const goals=read()[field];
    const total=sum(goals.map(g=>g.targetCents)), done=sum(goals.map(progress));
    get('goal-primary-total').textContent=fmt(debt?total-done:done);
    get('goal-secondary-total').textContent=fmt(debt?done:total);
    get('goal-tertiary-total').textContent=fmt(debt?total:total-done);
    renderSavings(goals,total,done);
    const cards=goals.map(makeCard);
    list.replaceChildren(...cards);
    get('goal-empty').hidden=cards.length>0;
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    safe(()=>{
      const values={name:name.value.trim(),targetCents:amount(target.value),initialProgressCents:amount(start.value,true),deadline:due.value};
      if(!values.name) throw Error('Enter a name.');
      if(values.deadline && !validDate(values.deadline)) throw Error('Enter a valid deadline.');
      mutate(goals=>{
        if(editing) {
          const i=find(goals,editing.id);
          if(JSON.stringify(goals[i])!==editing.original) throw Error('This entry changed since you started editing. Cancel and reopen it.');
          const updated={...goals[i],...values};
          if(progress(updated)>updated.targetCents) throw Error('Amount already recorded exceeds the new '+(debt?'balance.':'target.'));
          goals[i]=updated;
        } else {
          if(values.initialProgressCents>values.targetCents) throw Error('Already recorded progress must not exceed the target amount.');
          goals.push({id:id(),...values,transactions:[]});
        }
      });
      const wasEditing=Boolean(editing);
      resetForm(); render(); notify(wasEditing?'Changes saved.':(debt?'Debt added.':'Goal added.'));
    });
  });
  cancel.addEventListener('click',()=>{resetForm(); notify('Edit cancelled.');});
  window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)safe(render);});
  window.addEventListener('pageshow',event=>{if(event.persisted)safe(render);});
  safe(render);
})();
