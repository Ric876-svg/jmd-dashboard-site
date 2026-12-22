(function(){
  'use strict';
  const key='jmd-spending-dashboard:v2';
  const byId=id=>document.getElementById(id);
  const validCents=n=>Number.isSafeInteger(n)&&n>=0;
  const total=(items,field)=>items.reduce((sum,item)=>sum+(validCents(item[field])?item[field]:0),0);
  function paint(type,value,target){
    const label=byId('plan-'+type+'-label'),bar=byId('plan-'+type+'-progress');
    if(!label||!bar)return;
    const valid=Number.isSafeInteger(target)&&target>0&&Number.isSafeInteger(value)&&value>=0;
    const percent=valid?Math.min(100,Math.round(value/target*100)):0;
    label.textContent=valid?percent+'%':'Not set';
    bar.value=percent;
    bar.setAttribute('aria-valuetext',valid?percent+' percent':'No target set');
  }
  function goals(items){
    if(!Array.isArray(items))return [0,0];
    const target=total(items,'targetCents');
    const done=items.reduce((sum,goal)=>{
      if(!goal||!validCents(goal.targetCents)||!validCents(goal.initialProgressCents))return sum;
      const progress=goal.initialProgressCents+total(Array.isArray(goal.transactions)?goal.transactions:[],'cents');
      return sum+Math.min(goal.targetCents,progress);
    },0);
    return [done,target];
  }
  function render(){
    try{
      const data=JSON.parse(localStorage.getItem(key)||'{}');
      const month=byId('budget-month').value;
      const bills=(Array.isArray(data.bills)?data.bills:[]).filter(b=>b&&typeof b.due==='string'&&b.due.startsWith(month+'-'));
      paint('bills',total(bills.filter(b=>b.paid===true),'cents'),total(bills,'cents'));
      paint('savings',...goals(data.savingsGoals));paint('debts',...goals(data.debts));
    }catch{for(const type of ['bills','savings','debts'])paint(type,0,0);}
  }
  render();
  byId('budget-month').addEventListener('change',render);
  window.addEventListener('budget:updated',render);
  window.addEventListener('storage',event=>{if(event.key===key)render();});
  window.addEventListener('pageshow',render);
})();
