(function () {
  'use strict';
  const currentPage=window.location.pathname.split('/').pop()||'index.html';
  let payMode='monthly';try{payMode=JSON.parse(localStorage.getItem('jmd-spending-dashboard:v2'))?.payCycle?.mode||'monthly'}catch{}
  const fortnightly=payMode==='fortnightly';
  const budget=fortnightly?{file:'paydays.html',label:'Fortnightly budget',short:'Budget',accessible:'Budget dashboard'}:{file:'index.html',label:'Dashboard',short:'Budget',accessible:'Budget dashboard'};
  const bills={file:'bills.html',label:'Bills calendar',short:'Bills'};
  const targets={file:'limits.html',label:'Spending targets',short:'Targets'};
  const plan=fortnightly?{file:'index.html',label:'Monthly dashboard',description:'View your calendar-month budget',href:'./index.html?view=monthly'}:{file:'paydays.html',label:payMode==='payday'?'Payday planner':'Pay periods',description:'Plan your budget around paydays',href:payMode==='payday'?'./paydays.html?view=planner':'./paydays.html'};
  const groups=[
    {label:'Plan',pages:[plan,{file:'debts.html',label:'Debt tracker',description:'Track balances and repayments'},{file:'savings.html',label:'Savings goals',description:'Set and track savings targets'}]},
    {label:'Insights',pages:[{file:'trends.html',label:'Spending trends',description:'Explore monthly spending and alerts'},{file:'report.html',label:'Monthly report',description:'Review and export your budget'}]},
    {label:'Manage',pages:[{file:'recurring.html',label:'Recurring expenses',description:'Manage reusable expense templates'},{file:'settings.html',label:'Settings',description:'Appearance, currency and saved data'}]}
  ];
  const allPages=[budget,bills,targets,...groups.flatMap(group=>group.pages)];
  const iconPaths = {"index.html":"<path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>","trends.html":"<path d=\"M4 19V5m0 14h16M7 15l5-5 3 3 5-7\"/>","bills.html":"<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"2\"/><path d=\"M8 3v4m8-4v4M4 10h16\"/>","limits.html":"<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>","debts.html":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 10h18m-14 5h4\"/>","savings.html":"<path d=\"M4 9h16v11H4zm2 0V5h12v4M8 5l4-3 4 3m-4 8v4\"/>","report.html":"<path d=\"M6 3h9l3 3v15H6zM15 3v4h4M9 12h6m-6 4h6\"/>","recurring.html":"<path d=\"M20 8a8 8 0 0 0-14-2L3 9m0 0V4m0 5h5m-4 7a8 8 0 0 0 14 2l3-3m0 0v5m0-5h-5\"/>","settings.html":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2\"/>","more":"<circle cx=\"5\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/>"};
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','tab-icon');svg.setAttribute('aria-hidden','true');svg.innerHTML=iconPaths[name]||iconPaths.more;return svg;
  }

  iconPaths['paydays.html']='<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v4m-2-2h4"/>';
  iconPaths.add='<path d="M12 4v16M4 12h16"/>';
  iconPaths['more.html']=iconPaths.more;
  const navigationUrl=document.currentScript.src;
  const href=page=>page.href||('./'+page.file);
  function navLink(page){
    const link=document.createElement('a');link.href=href(page);link.setAttribute('aria-label',page.accessible||page.label);
    const desktopLabel=document.createElement('span');desktopLabel.className='desktop-label';desktopLabel.textContent=page.label;
    const tabLabel=document.createElement('span');tabLabel.className='tab-label';tabLabel.textContent=page.short||page.label;
    link.append(icon(page.file),desktopLabel,tabLabel);
    if(page.file===currentPage)link.setAttribute('aria-current','page');
    return link;
  }
  const nav=document.createElement('nav');nav.className='budget-nav grouped-nav';nav.dataset.brand=(window.BudgetCurrency?.getBase?.()||'JMD')+' / SPENDING';nav.setAttribute('aria-label','Spending dashboard navigation');
  const inner=document.createElement('div');inner.className='budget-nav-inner';
  const quick=document.createElement('button');quick.type='button';quick.className='nav-quick-add';quick.setAttribute('aria-label','Quick add expense');quick.setAttribute('aria-haspopup','dialog');
  const quickDesktop=document.createElement('span');quickDesktop.className='desktop-label';quickDesktop.textContent='Add expense';
  const quickMobile=document.createElement('span');quickMobile.className='tab-label';quickMobile.textContent='Add';
  quick.append(icon('add'),quickDesktop,quickMobile);
  let loadingQuick=false;
  async function openQuick(trigger){
    if(loadingQuick)return;loadingQuick=true;
    try{const mod=await import(new URL('./quick-expense.js',navigationUrl).href);mod.openQuickExpense(trigger)}
    catch{location.href='./index.html?view=monthly#expense-form'}
    finally{loadingQuick=false}
  }
  quick.addEventListener('click',()=>openQuick(quick));
  const more=navLink({file:'more.html',label:'More tools',short:'More'});more.className='nav-more-link';
  if(groups.some(group=>group.pages.some(page=>page.file===currentPage)))more.dataset.activeGroup='true';
  inner.append(navLink(budget),navLink(bills),quick,navLink(targets),more);
  const secondary=document.createElement('div');secondary.className='nav-groups';
  for(const group of groups){
    const block=document.createElement('div');block.className='nav-group';block.setAttribute('role','group');block.setAttribute('aria-label',group.label);
    const heading=document.createElement('p');heading.className='nav-group-heading';heading.textContent=group.label;
    block.append(heading,...group.pages.map(navLink));secondary.append(block);
  }
  inner.append(secondary);nav.append(inner);
  const header=document.querySelector('header');
  if(header){header.before(nav);if(currentPage!=='index.html')header.querySelector('a[href="./index.html"]')?.remove();}
  else {document.querySelector('main').before(nav);document.querySelector('main > nav')?.remove();}
  document.body.classList.add('has-quick-entry');
  if(currentPage==='index.html'){
    const jump=document.querySelector('.jump-add');if(jump)jump.addEventListener('click',event=>{event.preventDefault();openQuick(jump)});
    for(const page of allPages){const link=document.querySelector('main > p > a[href="./'+page.file+'"]');if(link?.parentElement.childElementCount===1)link.parentElement.remove();}
  }
  const mount=document.getElementById('more-groups');
  if(mount){
    for(const group of groups){
      const section=document.createElement('section');section.className='more-group';
      const heading=document.createElement('h2');heading.textContent=group.label;heading.id='more-'+group.label.toLowerCase();section.setAttribute('aria-labelledby',heading.id);
      const list=document.createElement('ul');list.className='more-tool-list';
      for(const page of group.pages){
        const item=document.createElement('li'),link=document.createElement('a'),copy=document.createElement('span'),title=document.createElement('strong'),desc=document.createElement('small'),chev=document.createElement('span');link.className='more-tool';link.href=href(page);copy.className='more-tool-copy';title.textContent=page.label;desc.textContent=page.description;copy.append(title,desc);chev.className='more-chevron';chev.textContent='›';chev.setAttribute('aria-hidden','true');link.append(icon(page.file),copy,chev);item.append(link);list.append(item);
      }
      section.append(heading,list);mount.append(section);
    }
  }
  if('serviceWorker' in navigator&&window.location.protocol==='https:'){
    navigator.serviceWorker.register(new URL('./sw.js',navigationUrl)).catch(error=>console.error('Offline setup failed:',error));
  }
})();
