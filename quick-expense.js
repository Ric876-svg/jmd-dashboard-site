/* One quick-entry sheet, the same device-local expense ledger. */
const KEY='jmd-spending-dashboard:v2', LEGACY='jmd-spending-dashboard:v1';
const categories=['Food','Transport','Bills','Debt','Personal','Other'];
const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/;
const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
export function appendExpense(data,expense){
  if(!isRecord(data)||!isRecord(data.months)||!monthPattern.test(data.selectedMonth))throw Error('Saved budget is invalid. Nothing was changed.');
  const {name,cents,category,date}=expense;
  if(typeof name!=='string'||!name.trim()||name.length>80||!Number.isSafeInteger(cents)||cents<1||!categories.includes(category)||!validDate(date))throw Error('Enter a valid name, amount, category and date.');
  const month=date.slice(0,7), prior=data.months[month]??{income:'',expenses:[]};
  if(!isRecord(prior)||typeof prior.income!=='string'||!Array.isArray(prior.expenses)||prior.expenses.some(e=>!Number.isSafeInteger(e?.cents)||e.cents<1))throw Error('This month contains invalid saved data. Nothing was changed.');
  const total=prior.expenses.reduce((sum,e)=>sum+e.cents,cents);
  if(!Number.isSafeInteger(total))throw Error('The monthly total is too large to save.');
  return {...data,months:{...data.months,[month]:{...prior,expenses:[...prior.expenses,{name:name.trim(),cents,category,date}]}}};
}
function save(expense){
  window.BudgetCurrency.assertCurrent();
  const raw=localStorage.getItem(KEY),legacy=raw===null?localStorage.getItem(LEGACY):null, month=today().slice(0,7);
  const existing=raw===null?{selectedMonth:month,months:legacy===null?{}:{[month]:JSON.parse(legacy)}}:JSON.parse(raw);
  const result=appendExpense(existing,expense);
  if(localStorage.getItem(KEY)!==raw||(raw===null&&localStorage.getItem(LEGACY)!==legacy))throw Error('Budget changed in another tab. Try again.');
  localStorage.setItem(KEY,JSON.stringify(result));
}
let dialog,returnFocus,saving=false,toast,timer;
const byId=id=>document.getElementById(id);
function toastText(text){
  clearTimeout(timer);toast.hidden=false;toast.textContent=text;timer=setTimeout(()=>{toast.hidden=true;toast.textContent=''},6500);
}
function dateLabel(date){return new Date(date+'T00:00:00Z').toLocaleDateString('en-JM',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}
function build(){
  dialog=document.createElement('dialog');dialog.id='quick-expense-dialog';dialog.className='quick-expense-dialog';dialog.setAttribute('aria-labelledby','quick-expense-title');
  dialog.innerHTML='<div class="quick-sheet-head"><div><p class="quick-kicker">Quick entry</p><h2 id="quick-expense-title" tabindex="-1">Add expense</h2><p class="quick-description">Log spending without leaving this page.</p></div><button id="quick-close" type="button" aria-label="Close add expense">×</button></div><form id="quick-expense-form"><label for="quick-name">Expense name</label><input id="quick-name" maxlength="80" required placeholder="e.g. Groceries"><div class="quick-fields"><div><label for="quick-amount" id="quick-amount-label">Amount</label><input id="quick-amount" type="number" inputmode="decimal" min="0.01" max="999999999999" step="0.01" required placeholder="0.00"></div><div><label for="quick-category">Category</label><select id="quick-category"><option>Food</option><option>Transport</option><option>Bills</option><option>Debt</option><option>Personal</option><option selected>Other</option></select></div></div><label for="quick-date">Expense date</label><input id="quick-date" type="date" min="0001-01-01" max="9999-12-31" required><p class="quick-description" id="quick-date-note"></p><p id="quick-error" role="alert"></p><div class="quick-actions"><button type="button" id="quick-cancel">Cancel</button><button type="submit" id="quick-save">Save expense</button></div></form>';
  document.body.append(dialog);
  toast=document.createElement('div');toast.className='quick-expense-toast';toast.hidden=true;toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');document.body.append(toast);
  const form=byId('quick-expense-form'),date=byId('quick-date');
  const dateNote=()=>{byId('quick-date-note').textContent=validDate(date.value)?'Will be logged on '+dateLabel(date.value)+'. Included in that month and the matching pay cycle.':'Choose the date to assign this expense to a budget month.'};
  date.addEventListener('change',dateNote);
  byId('quick-close').onclick=()=>dialog.close();
  byId('quick-cancel').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{document.body.classList.remove('quick-sheet-open');if(returnFocus?.isConnected)returnFocus.focus();saving=false;byId('quick-save').disabled=false;});
  form.addEventListener('submit',event=>{
    event.preventDefault();if(saving||!dialog.open)return;
    saving=true;byId('quick-save').disabled=true;byId('quick-error').textContent='';
    const expense={name:byId('quick-name').value.trim(),cents:Math.round(byId('quick-amount').valueAsNumber*100),category:byId('quick-category').value,date:date.value};
    try{save(expense);}catch(error){byId('quick-error').textContent=error.message||'Unable to save. Nothing was changed.';saving=false;byId('quick-save').disabled=false;return;}
    dialog.close();
    window.dispatchEvent(new CustomEvent('budget:quick-added',{detail:{month:expense.date.slice(0,7),date:expense.date}}));
    window.dispatchEvent(new Event('budget:updated'));
    toastText('✓ '+window.BudgetCurrency.format(expense.cents)+' saved for '+dateLabel(expense.date)+'.');
  });
  dialog.refreshDateNote=dateNote;
}
export function openQuickExpense(trigger){
  if(!dialog)build();
  if(typeof dialog.showModal!=='function'){location.href='./index.html?view=monthly#expense-form';return}
  if(dialog.open)return;
  returnFocus=trigger;
  byId('quick-expense-form').reset();byId('quick-date').value=today();byId('quick-error').textContent='';
  byId('quick-amount-label').textContent='Amount ('+window.BudgetCurrency.getBase()+')';dialog.refreshDateNote();
  toast.hidden=true;document.body.classList.add('quick-sheet-open');dialog.showModal();
  if(matchMedia('(pointer:coarse), (max-width:600px)').matches)byId('quick-expense-title').focus();else byId('quick-name').focus();
}
