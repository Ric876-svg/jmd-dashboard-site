/* One base currency for all budget records. Stored units are always 1/100. */
(function () {
  'use strict';
  const KEY='jmd-spending-dashboard:v2', LEGACY='jmd-spending-dashboard:v1';
  const BACKUP='jmd-spending-dashboard:currency-migration-backup';
  const fallback='AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLF CLP CNY COP CRC CUC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XOF XPF YER ZAR ZMW ZWG'.split(' ');
  const codes=Array.from(new Set([...fallback,...(typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('currency'):[])])).sort();
  const isSupported=code=>typeof code==='string'&&codes.includes(code);
  const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
  function rawState(){
    const raw=localStorage.getItem(KEY);
    const legacy=raw===null?localStorage.getItem(LEGACY):null;
    if(raw!==null) return {raw,legacy,data:JSON.parse(raw)};
    return {raw,legacy,data:{selectedMonth:monthNow(),months:legacy===null?{}:{[monthNow()]:JSON.parse(legacy)}}};
  }
  function base(data){
    const code=data && Object.prototype.hasOwnProperty.call(data,'baseCurrency') ? data.baseCurrency : 'JMD';
    if(!isSupported(code))throw Error('Invalid saved base currency. Restore a valid backup.');
    return code;
  }
  function getBase(){const raw=localStorage.getItem(KEY);return raw===null?'JMD':base(JSON.parse(raw))}
  const initialBase=getBase();
  function assertCurrent(){
    if(getBase()!==initialBase)throw Error('Currency changed in another tab. Reload before saving.');
  }
  const formatters=new Map();
  function format(cents,code=getBase()){
    if(!isSupported(code))throw Error('Unrecognized currency code.');
    if(!formatters.has(code))formatters.set(code,new Intl.NumberFormat('en-JM',{style:'currency',currency:code,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}));
    return formatters.get(code).format(cents/100);
  }
  window.BudgetCurrency=Object.freeze({getBase,format,isSupported,assertCurrent});
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const list=v=>Array.isArray(v);
  const fail=()=>{throw Error('Saved budget has unsupported or invalid amounts. Currency was not changed.')};
  function cents(v,positive=false){if(!Number.isSafeInteger(v)||v<(positive?1:0))fail();return v}
  function incomeCents(v){
    if(typeof v!=='string'||!v.trim())fail();
    const n=Number(v);
    if(!Number.isFinite(n)||n<0)fail();
    const c=Math.round(n*100);
    if(Math.abs(n-c/100)>1e-8)fail();
    return cents(c);
  }
  function sum(values){return cents(values.reduce((a,b)=>a+b,0))}
  function validate(data){
    if(!record(data)||!record(data.months)||!isSupported(base(data)))fail();
    if(data.payCycle!==undefined && !window.BudgetPayCycle?.validConfig(data.payCycle))fail();
    for(const budget of Object.values(data.months)){
      if(!record(budget)||!list(budget.expenses)||typeof budget.income!=='string')fail();
      if(budget.income!=='')incomeCents(budget.income);
      budget.expenses.forEach(x=>{if(!record(x))fail();cents(x.cents,true)});
      sum(budget.expenses.map(x=>x.cents));
      if(budget.limits!==undefined){if(!record(budget.limits))fail();sum(Object.values(budget.limits).map(v=>cents(v)))}
    }
    for(const field of ['recurring','bills']){
      if(data[field]===undefined)continue;
      if(!list(data[field]))fail();
      sum(data[field].map(x=>{if(!record(x))fail();return cents(x.cents,true)}));
    }
    for(const field of ['debts','savingsGoals']){
      if(data[field]===undefined)continue;
      if(!list(data[field]))fail();
      for(const goal of data[field]){
        if(!record(goal)||!list(goal.transactions))fail();
        cents(goal.targetCents,true);
        const paid=sum([cents(goal.initialProgressCents),...goal.transactions.map(x=>{if(!record(x))fail();return cents(x.cents,true)})]);
        if(paid>goal.targetCents)fail();
      }
      sum(data[field].map(x=>x.targetCents));
    }
  }
  function hasAmounts(data){
    validate(data);
    return Object.values(data.months).some(m=>m.income!==''||m.expenses.length||Object.keys(m.limits??{}).length)||
      ['recurring','bills','debts','savingsGoals'].some(k=>data[k]?.length)||Boolean(data.payCycle?.expectedCents||data.payCycle?.receipts.length);
  }
  function rate(raw){
    if(!/^(?:\d{1,12}(?:\.\d{1,12})?|\.\d{1,12})$/.test(raw))throw Error('Enter a positive decimal rate with up to 12 decimal places.');
    const [whole,frac='']=raw.split('.');
    const numerator=BigInt((whole||'0')+frac), denominator=10n**BigInt(frac.length);
    if(numerator<=0n)throw Error('Rate must be greater than zero.');
    return {numerator,denominator};
  }
  function scaled(value,r){
    const n=BigInt(cents(value))*r.numerator;
    return (n*2n+r.denominator)/(2n*r.denominator);
  }
  function safeNumber(n){
    if(n>BigInt(Number.MAX_SAFE_INTEGER)||n<0n)throw Error('Converted amount exceeds the supported range.');
    return Number(n);
  }
  function convertOne(v,r){
    const converted=safeNumber(scaled(v,r));
    if(v>0&&converted===0)throw Error('A positive amount would round to zero at this rate. Currency was not changed.');
    return converted;
  }
  // Largest remainder rounding: preserve the converted aggregate precisely.
  function allocate(values,r){
    const aggregate=sum(values), total=scaled(aggregate,r);
    safeNumber(total);
    const rows=values.map((v,index)=>{
      const n=BigInt(v)*r.numerator;
      return {index,floor:n/r.denominator,remainder:n%r.denominator};
    });
    let extras=total-rows.reduce((a,x)=>a+x.floor,0n);
    const sorted=[...rows].sort((a,b)=>a.remainder===b.remainder?a.index-b.index:(a.remainder>b.remainder?-1:1));
    for(const row of sorted){if(extras<=0n)break;row.floor++;extras--;}
    return rows.map((x,i)=>{
      const value=safeNumber(x.floor);
      if(values[i]>0&&value===0)throw Error('A positive amount would round to zero at this rate. Currency was not changed.');
      return value;
    });
  }
  function summary(data){
    const months=Object.values(data.months);
    const totals=[
      ['Recorded income',sum(months.filter(x=>x.income!=='').map(x=>incomeCents(x.income)))],
      ['Logged spending',sum(months.map(x=>sum(x.expenses.map(e=>e.cents))))],
      ['Expected pay per fortnight',data.payCycle?.expectedCents??0],
      ['Pay receipts (separate from monthly income)',sum((data.payCycle?.receipts??[]).map(x=>x.cents))],
      ['Upcoming unpaid bills',sum((data.bills??[]).filter(x=>!x.paid).map(x=>x.cents))],
      ['Outstanding debt',sum((data.debts??[]).map(g=>g.targetCents-g.initialProgressCents-sum(g.transactions.map(x=>x.cents))))],
      ['Savings tracked',sum((data.savingsGoals??[]).map(g=>g.initialProgressCents+sum(g.transactions.map(x=>x.cents))))]
    ];
    return totals;
  }
  function migrate(data,nextCode,r){
    validate(data);
    if(!isSupported(nextCode))throw Error('Choose a recognized currency.');
    const result=JSON.parse(JSON.stringify(data));
    if(hasAmounts(data)){
      if(!r)throw Error('Enter the conversion rate first.');
      // Block unknown top-level schema rather than accidentally relabel unknown money.
      if(Object.keys(result).some(k=>!['selectedMonth','months','recurring','bills','debts','savingsGoals','baseCurrency','payCycle'].includes(k)))fail();
      for(const budget of Object.values(result.months)){
        if(budget.income!=='')budget.income=(convertOne(incomeCents(budget.income),r)/100).toFixed(2);
        const expenses=allocate(budget.expenses.map(x=>x.cents),r);
        budget.expenses.forEach((x,i)=>x.cents=expenses[i]);
        if(budget.limits!==undefined){
          const keys=Object.keys(budget.limits), values=allocate(keys.map(k=>budget.limits[k]),r);
          keys.forEach((k,i)=>budget.limits[k]=values[i]);
        }
      }
      if(result.payCycle){result.payCycle.expectedCents=convertOne(result.payCycle.expectedCents,r);const converted=allocate(result.payCycle.receipts.map(x=>x.cents),r);result.payCycle.receipts.forEach((x,i)=>x.cents=converted[i]);}
      if(result.recurring!==undefined)result.recurring.forEach(x=>x.cents=convertOne(x.cents,r));
      if(result.bills!==undefined){
        for(const paid of [false,true]){
          const items=result.bills.filter(x=>x.paid===paid);
          const values=allocate(items.map(x=>x.cents),r);
          items.forEach((x,i)=>x.cents=values[i]);
        }
        if(result.bills.some(x=>typeof x.paid!=='boolean'))fail();
      }
      for(const field of ['debts','savingsGoals']){
        for(const g of result[field]??[]){
          const progress=[g.initialProgressCents,...g.transactions.map(x=>x.cents)];
          const remaining=g.targetCents-sum(progress);
          const v=allocate([...progress,remaining],r);
          g.initialProgressCents=v[0];g.transactions.forEach((x,i)=>x.cents=v[i+1]);g.targetCents=sum(v);
        }
      }
    }
    result.baseCurrency=nextCode;
    validate(result);summary(result);
    return result;
  }
  function download(json){
    const blob=new Blob([json],{type:'application/json'});
    const url=URL.createObjectURL(blob), link=document.createElement('a');
    link.href=url;link.download='budget-before-currency-change.json';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function updateLabels(){
    // Static labels use explicit data attributes, avoiding changes to user-entered text.
    const code=getBase();
    for(const el of document.querySelectorAll('[data-base-label]'))el.textContent=el.dataset.baseLabel.replaceAll('{currency}',code);
    document.title=document.title.replace('JMD Spending Dashboard','Spending Dashboard');
  }
  function init(){
    updateLabels();
    if(!document.body.classList.contains('budget-settings'))return;
    const main=document.querySelector('main');if(!main)return;
    const mount=document.getElementById('base-currency-settings');
    const section=mount??document.createElement('section');if(!mount){section.className='panel';section.id='base-currency-settings';}
    section.style.marginTop='16px';section.style.minWidth='0';section.setAttribute('aria-labelledby','base-currency-title');
    section.innerHTML='<h2 id="base-currency-title">Budget currency</h2><p>Set the currency for all budget records. Existing amounts will be converted at a rate you enter, never just relabeled. Amounts are stored to 2 decimal places.</p><form id="currency-form"><div><label for="base-currency-select">Base currency</label><select id="base-currency-select"></select></div><div id="currency-rate-wrap" hidden><label for="currency-rate" id="currency-rate-label"></label><input id="currency-rate" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 0.0065"></div><div class="form-actions"><button type="submit">Preview change</button><button type="button" id="currency-apply" hidden>Apply change</button><button type="button" id="currency-cancel" hidden>Cancel</button></div></form><p id="currency-preview" role="status" style="white-space:pre-line"></p><button type="button" id="currency-backup" hidden>Download pre-change backup</button>';
    if(!mount)main.append(section);
    const get=id=>document.getElementById(id);
    const select=get('base-currency-select'),rateInput=get('currency-rate'),rateWrap=get('currency-rate-wrap');
    const preview=get('currency-preview'),apply=get('currency-apply'),cancel=get('currency-cancel'),backup=get('currency-backup');
    const names=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'currency'}):null;
    codes.forEach(code=>{const o=document.createElement('option');o.value=code;o.textContent=code+(names?' — '+names.of(code):'');select.append(o)});
    select.value=initialBase;select.style.width='100%';select.style.maxWidth='100%';rateInput.style.width='100%';rateInput.style.maxWidth='100%';
    let pending=null;
    backup.hidden=!localStorage.getItem(BACKUP);
    backup.addEventListener('click',()=>{const value=localStorage.getItem(BACKUP);if(value)download(value)});
    function clear(){
      pending=null;apply.hidden=true;cancel.hidden=true;preview.textContent='';
    }
    function update(){
      clear();
      try{
        const state=rawState(),current=base(state.data);
        rateWrap.hidden=select.value===current||!hasAmounts(state.data);
        get('currency-rate-label').textContent='1 '+current+' equals how many '+select.value+'?';
      }catch(e){preview.textContent=e.message;rateWrap.hidden=true;}
    }
    select.addEventListener('change',()=>{rateInput.value='';update()});
    rateInput.addEventListener('input',clear);
    cancel.addEventListener('click',()=>{select.value=getBase();rateInput.value='';update();preview.textContent='Currency change cancelled.'});
    get('currency-form').addEventListener('submit',e=>{
      e.preventDefault();clear();
      try{
        assertCurrent();const state=rawState(),current=base(state.data),next=select.value;
        if(next===current){preview.textContent='This is already your budget currency.';return}
        const requiresRate=hasAmounts(state.data), converted=migrate(state.data,next,requiresRate?rate(rateInput.value.trim()):null);
        const oldTotals=summary(state.data),newTotals=summary(converted);
        const lines=oldTotals.map(([label,value],i)=>label+': '+format(value,current)+' → '+format(newTotals[i][1],next));
        preview.textContent='Change '+current+' → '+next+(requiresRate?' using 1 '+current+' = '+rateInput.value.trim()+' '+next:' (no existing amounts)')+'.\n'+lines.join('\n')+'\nEach group is rounded to the nearest hundredth; the prior data will be retained as a backup.';
        pending={...state,converted,requiresRate,current,next};apply.hidden=false;cancel.hidden=false;
      }catch(e){preview.textContent=e.message;}
    });
    apply.addEventListener('click',()=>{
      if(!pending)return;
      try{
        assertCurrent();
        const latest=rawState();
        if(latest.raw!==pending.raw||latest.legacy!==pending.legacy)throw Error('Budget data changed. Preview the conversion again.');
        if(!window.confirm('Change your entire budget from '+pending.current+' to '+pending.next+'? Your previous budget will be retained as a downloadable backup.'))return;
        const before={app:'jmd-spending-dashboard',version:1,data:pending.data};
        // The original is retained before the single replacement write. A quota error
        // prevents migration instead of proceeding without a backup.
        localStorage.setItem(BACKUP,JSON.stringify(before,null,2));
        localStorage.setItem(KEY,JSON.stringify(pending.converted));
        location.reload();
      }catch(e){preview.textContent=e.message;pending=null;apply.hidden=true;}
    });
    update();
  }
  window.addEventListener('storage',event=>{
    if(event.key===KEY||event.key===null){
      try{
        if(getBase()!==initialBase){window.alert('Budget currency changed in another tab. Reloading to use the new currency.');location.reload();}
      }catch(e){window.alert(e.message);}
    }
  });
  window.addEventListener('pageshow',event=>{if(event.persisted&&getBase()!==initialBase)location.reload()});
  document.addEventListener('DOMContentLoaded',init,{once:true});
})();
