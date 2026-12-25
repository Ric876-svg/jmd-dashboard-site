/* Copy only monthly income and spending targets. Expenses and pay receipts stay untouched. */
const storageKey = 'jmd-spending-dashboard:v2';
const panel = document.getElementById('copy-budget-panel');

panel.innerHTML = `
  <h2 id="copy-budget-title">Copy budget setup</h2>
  <p class="muted">Reuse income and spending targets from another month. Expenses, pay receipts and planning records are not copied.</p>
  <form id="copy-budget-form">
    <label for="copy-budget-target-month">Copy to month</label>
    <input id="copy-budget-target-month" type="month" required>
    <label for="copy-budget-source">Copy from month</label>
    <select id="copy-budget-source" required></select>
    <div class="form-actions"><button class="primary" type="submit">Copy income and limits</button></div>
  </form>
  <p id="copy-budget-message" role="status"></p>
`;
const form = document.querySelector('#copy-budget-form');
const sourceInput = document.querySelector('#copy-budget-source');
const targetInput = document.querySelector('#copy-budget-target-month');
const message = document.querySelector('#copy-budget-message');
const submitButton = form.querySelector('button');
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthFormat = new Intl.DateTimeFormat('en-JM', { month:'long',year:'numeric',timeZone:'UTC' });
function monthName(month) {return monthFormat.format(new Date(month+'-01T00:00:00Z'))}
function readBudgets() {
  const raw=localStorage.getItem(storageKey);
  const data=window.BudgetPayCycle.read();
  return {raw,data};
}
function updateSources() {
  const prior=sourceInput.value;
  sourceInput.replaceChildren();
  submitButton.disabled=true;
  try {
    const {data}=readBudgets();
    const target=targetInput.value;
    if (!monthPattern.test(target)) {
      sourceInput.add(new Option('Choose a destination month first',''));
      return;
    }
    const sources=Object.keys(data.months).filter(month=>monthPattern.test(month)&&month!==target&&
      (data.months[month].income!==''||Object.keys(data.months[month].limits??{}).length>0)).sort().reverse();
    if(!sources.length){sourceInput.add(new Option('No other months with a budget setup',''));return}
    sourceInput.add(new Option('Choose a source month',''));
    for(const source of sources)sourceInput.add(new Option(monthName(source),source));
    if(sources.includes(prior))sourceInput.value=prior;
    submitButton.disabled=false;
  }catch{message.textContent='Could not load your saved months.'}
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  try{
    const {raw,data}=readBudgets(), sourceMonth=sourceInput.value, targetMonth=targetInput.value;
    if(!monthPattern.test(sourceMonth)||!monthPattern.test(targetMonth)||sourceMonth===targetMonth)return;
    const source=data.months[sourceMonth];if(!source)return;
    const target=data.months[targetMonth]??{income:'',expenses:[]};
    const hasSetup=target.income!==''||Object.keys(target.limits??{}).length>0;
    if(hasSetup&&!window.confirm('Replace income and spending targets for '+monthName(targetMonth)+'? Expenses and pay receipts will not change.')){message.textContent='Copy cancelled.';return}
    window.BudgetCurrency.assertCurrent();
    if(localStorage.getItem(storageKey)!==raw)throw Error('Budget changed in another tab. Please try again.');
    data.months[targetMonth]={...target,income:source.income,limits:{...source.limits}};
    localStorage.setItem(storageKey,JSON.stringify(data));
    window.dispatchEvent(new Event('budget:updated'));
    message.textContent='Copied income and spending targets from '+monthName(sourceMonth)+' to '+monthName(targetMonth)+'. Expenses and other records were preserved.';
    updateSources();
  }catch(error){message.textContent=error.message||'Could not copy the budget setup.'}
});
targetInput.addEventListener('change',()=>{message.textContent='';updateSources()});
window.addEventListener('storage',e=>{if(e.key===storageKey)updateSources()});
try{
  const {data}=readBudgets();
  targetInput.value=monthPattern.test(data.selectedMonth)?data.selectedMonth:window.BudgetPayCycle.today().slice(0,7);
}catch{targetInput.value=window.BudgetPayCycle.today().slice(0,7)}
updateSources();
