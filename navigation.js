(function () {
  const pages = [
    { file: 'index.html', label: 'Dashboard', short: 'Budget', primary:true, accessible:'Budget dashboard' },
    { file: 'trends.html', label: 'Spending trends', short: 'Trends', primary:true },
    { file: 'bills.html', label: 'Bills calendar', short: 'Bills', primary:true },
    { file: 'limits.html', label: 'Spending targets', short: 'Targets', primary:true },
    { file: 'debts.html', label: 'Debt tracker', short: 'Debts' },
    { file: 'savings.html', label: 'Savings goals', short: 'Savings' },
    { file: 'report.html', label: 'Monthly report', short: 'Report' },
    { file: 'recurring.html', label: 'Recurring expenses', short: 'Recurring' },
    { file: 'settings.html', label: 'Settings', short: 'Settings' }
  ];
  const iconPaths = {"index.html":"<path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>","trends.html":"<path d=\"M4 19V5m0 14h16M7 15l5-5 3 3 5-7\"/>","bills.html":"<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"2\"/><path d=\"M8 3v4m8-4v4M4 10h16\"/>","limits.html":"<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"12\" cy=\"12\" r=\"4\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>","debts.html":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 10h18m-14 5h4\"/>","savings.html":"<path d=\"M4 9h16v11H4zm2 0V5h12v4M8 5l4-3 4 3m-4 8v4\"/>","report.html":"<path d=\"M6 3h9l3 3v15H6zM15 3v4h4M9 12h6m-6 4h6\"/>","recurring.html":"<path d=\"M20 8a8 8 0 0 0-14-2L3 9m0 0V4m0 5h5m-4 7a8 8 0 0 0 14 2l3-3m0 0v5m0-5h-5\"/>","settings.html":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2\"/>","more":"<circle cx=\"5\" cy=\"12\" r=\"1\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/>"};
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','tab-icon');svg.setAttribute('aria-hidden','true');svg.innerHTML=iconPaths[name]||iconPaths.more;return svg;
  }
  const currentPage=window.location.pathname.split('/').pop()||'index.html';
  let payMode='monthly';try{payMode=JSON.parse(localStorage.getItem('jmd-spending-dashboard:v2'))?.payCycle?.mode||'monthly'}catch{}
  const monthlyPage=pages[0];const fortnightly=payMode==='fortnightly';
  if(fortnightly){pages[0]={file:'paydays.html',label:'Fortnightly budget',short:'Budget',primary:true};pages.splice(4,0,{...monthlyPage,label:'Monthly dashboard',short:'Monthly',primary:false,href:'./index.html?view=monthly'});}else{pages.splice(4,0,{file:'paydays.html',label:payMode==='payday'?'Payday planner':'Pay periods',short:'Paydays',href:payMode==='payday'?'./paydays.html?view=planner':'./paydays.html'});}
  iconPaths['paydays.html']=iconPaths['bills.html'];
  const navigationUrl=document.currentScript.src;
  const style=document.createElement('style');
  style.textContent=`
    .budget-nav { background:#22202e; border-bottom:1px solid #373747; }
    .budget-nav-inner { display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;width:min(1100px,calc(100% - 32px)); margin-inline:auto;padding-block:9px; }
    .budget-nav a { display:inline-flex;align-items:center;min-height:44px;padding:6px 12px;border-radius:8px;color:#f6f4fb;font-size:.9rem;font-weight:650;text-decoration:none; }
    .budget-nav a:hover { background:#392c56; }
    .budget-nav a[aria-current="page"] { background:#ede4fa;color:#22202e; }
    .budget-nav :is(a,button):focus-visible { outline:3px solid #c5a5ff;outline-offset:2px; }
    .budget-nav .tab-label,.budget-nav .nav-more { display:none; }
    .budget-nav .nav-secondary { display:contents; }
    @media screen and (min-width:1000px) {
      body:is(.budget-home,.budget-subpage) .budget-nav { overflow-y:auto; }
    }
    @media screen and (max-width:600px) {
      body { --budget-tab-clearance:calc(84px + env(safe-area-inset-bottom,0px));padding-bottom:var(--budget-tab-clearance); }
      .budget-nav { position:fixed;inset:auto 0 0;z-index:20;border-top:1px solid #373747;border-bottom:0; }
      .budget-nav .budget-nav-inner { display:grid;grid-template-columns:repeat(5,minmax(0,1fr));width:100%;gap:4px;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));overflow:visible; }
      .budget-nav .budget-nav-inner > :is(a,.nav-more) { justify-content:center;flex-direction:column;gap:4px;min-width:0;padding:6px 2px;font-size:.72rem;line-height:1.2;text-align:center;white-space:normal;overflow-wrap:anywhere; }
      .budget-nav .budget-nav-inner > :is(a,.nav-more) .tab-icon {margin-right:0;width:21px;height:21px;}
      .budget-nav .budget-nav-inner > a .desktop-label { display:none; }
      .budget-nav .budget-nav-inner > a .tab-label { display:inline; }
      body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more { display:inline-flex;align-items:center;min-height:44px;border:0;border-radius:8px;background:transparent;color:#f6f4fb;font-weight:650;cursor:pointer; }
      body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more[data-active="true"],body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more[aria-expanded="true"] { background:#392c56;color:#e8d9ff; }
      .budget-nav .nav-secondary { display:none;position:absolute;bottom:100%;right:8px;left:8px;padding:8px;background:#22222d;border:1px solid #373747;border-radius:14px;box-shadow:0 8px 25px #100b1866;gap:4px; }
      .budget-nav .nav-secondary[data-open="true"] { display:grid;grid-template-columns:repeat(2,minmax(0,1fr)); }
      .budget-nav .nav-secondary a { min-width:0;white-space:normal;overflow-wrap:anywhere;text-align:left; }
      .undo-bar { bottom:calc(var(--budget-tab-clearance) + 8px); }
    }
    @media print { .budget-nav { display:none; } }
  `;
  document.head.append(style);
  const nav=document.createElement('nav');
  nav.className='budget-nav';nav.dataset.brand=(window.BudgetCurrency?.getBase?.()||'JMD')+' / SPENDING';nav.setAttribute('aria-label','Spending dashboard navigation');
  const inner=document.createElement('div');inner.className='budget-nav-inner';
  const secondary=document.createElement('div');secondary.className='nav-secondary';secondary.id='more-navigation';
  const more=document.createElement('button');more.type='button';more.className='nav-more';more.append(icon('more'),document.createTextNode('More'));more.setAttribute('aria-controls',secondary.id);more.setAttribute('aria-expanded','false');
  for(const page of pages){
    const link=document.createElement('a');link.href=page.href||('./'+page.file);link.setAttribute('aria-label',page.accessible||page.label);
    const desktopLabel=document.createElement('span');desktopLabel.className='desktop-label';desktopLabel.textContent=page.label;
    const tabLabel=document.createElement('span');tabLabel.className='tab-label';tabLabel.textContent=page.short;
    link.append(icon(page.file),desktopLabel,tabLabel);
    if(page.file===currentPage){link.setAttribute('aria-current','page');if(!page.primary)more.dataset.active='true';}
    (page.primary?inner:secondary).append(link);
  }
  function setOpen(open,focus){more.setAttribute('aria-expanded',String(open));secondary.dataset.open=String(open);if(focus)more.focus();}
  more.addEventListener('click',()=>setOpen(more.getAttribute('aria-expanded')!=='true'));
  document.addEventListener('click',event=>{if(!nav.contains(event.target))setOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&more.getAttribute('aria-expanded')==='true')setOpen(false,true);});
  inner.append(more,secondary);nav.append(inner);
  const header=document.querySelector('header');
  if(header){header.before(nav);if(currentPage!=='index.html')header.querySelector('a[href="./index.html"]')?.remove();}
  else {document.querySelector('main').before(nav);document.querySelector('main > nav')?.remove();}
  if(currentPage==='index.html'){
    for(const page of pages.slice(1)){const link=document.querySelector('main > p > a[href="./'+page.file+'"]');if(link?.parentElement.childElementCount===1)link.parentElement.remove();}
  }
  if('serviceWorker' in navigator && window.location.protocol==='https:'){
    navigator.serviceWorker.register(new URL('./sw.js',navigationUrl)).catch(error=>console.error('Offline setup failed:',error));
  }
})();
