(function () {
  const pages = [
    { file: 'index.html', label: 'Dashboard', short: 'Budget', primary:true, accessible:'Budget dashboard' },
    { file: 'trends.html', label: 'Spending trends', short: 'Trends', primary:true },
    { file: 'bills.html', label: 'Bills calendar', short: 'Bills', primary:true },
    { file: 'limits.html', label: 'Spending targets', short: 'Targets', primary:true },
    { file: 'debts.html', label: 'Debt tracker', short: 'Debts' },
    { file: 'savings.html', label: 'Savings goals', short: 'Savings' },
    { file: 'report.html', label: 'Monthly report', short: 'Report' },
    { file: 'recurring.html', label: 'Recurring expenses', short: 'Recurring' }
  ];
  const currentPage=window.location.pathname.split('/').pop()||'index.html';
  const navigationUrl=document.currentScript.src;
  const style=document.createElement('style');
  style.textContent=`
    .budget-nav { background:#102f28; border-bottom:1px solid #426353; }
    .budget-nav-inner { display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;width:min(1100px,calc(100% - 32px)); margin-inline:auto;padding-block:9px; }
    .budget-nav a { display:inline-flex;align-items:center;min-height:44px;padding:6px 12px;border-radius:8px;color:#e7f3ed;font-size:.9rem;font-weight:650;text-decoration:none; }
    .budget-nav a:hover { background:#285345; }
    .budget-nav a[aria-current="page"] { background:#dff2e7;color:#102f28; }
    .budget-nav :is(a,button):focus-visible { outline:3px solid #94efce;outline-offset:2px; }
    .budget-nav .tab-label,.budget-nav .nav-more { display:none; }
    .budget-nav .nav-secondary { display:contents; }
    @media screen and (min-width:1000px) {
      body:is(.budget-home,.budget-subpage) .budget-nav { overflow-y:auto; }
    }
    @media screen and (max-width:600px) {
      body { --budget-tab-clearance:calc(70px + env(safe-area-inset-bottom,0px));padding-bottom:var(--budget-tab-clearance); }
      .budget-nav { position:fixed;inset:auto 0 0;z-index:20;border-top:1px solid #426353;border-bottom:0; }
      .budget-nav .budget-nav-inner { display:grid;grid-template-columns:repeat(5,minmax(0,1fr));width:100%;gap:4px;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));overflow:visible; }
      .budget-nav .budget-nav-inner > :is(a,.nav-more) { justify-content:center;min-width:0;padding:6px 2px;font-size:.75rem;line-height:1.2;text-align:center;white-space:normal;overflow-wrap:anywhere; }
      .budget-nav .budget-nav-inner > a .desktop-label { display:none; }
      .budget-nav .budget-nav-inner > a .tab-label { display:inline; }
      body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more { display:inline-flex;align-items:center;min-height:44px;border:0;border-radius:8px;background:transparent;color:#e7f3ed;font-weight:650;cursor:pointer; }
      body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more[data-active="true"],body:is(.budget-home,.budget-subpage) .budget-nav button.nav-more[aria-expanded="true"] { background:#74edb0;color:#082619; }
      .budget-nav .nav-secondary { display:none;position:absolute;bottom:100%;right:8px;left:8px;padding:8px;background:#0b251c;border:1px solid #426353;border-radius:14px;box-shadow:0 8px 25px #06140e66;gap:4px; }
      .budget-nav .nav-secondary[data-open="true"] { display:grid;grid-template-columns:repeat(2,minmax(0,1fr)); }
      .budget-nav .nav-secondary a { min-width:0;white-space:normal;overflow-wrap:anywhere;text-align:left; }
      .undo-bar { bottom:calc(var(--budget-tab-clearance) + 8px); }
    }
    @media print { .budget-nav { display:none; } }
  `;
  document.head.append(style);
  const nav=document.createElement('nav');
  nav.className='budget-nav';nav.setAttribute('aria-label','Spending dashboard navigation');
  const inner=document.createElement('div');inner.className='budget-nav-inner';
  const secondary=document.createElement('div');secondary.className='nav-secondary';secondary.id='more-navigation';
  const more=document.createElement('button');more.type='button';more.className='nav-more';more.textContent='More';more.setAttribute('aria-controls',secondary.id);more.setAttribute('aria-expanded','false');
  for(const page of pages){
    const link=document.createElement('a');link.href='./'+page.file;link.setAttribute('aria-label',page.accessible||page.label);
    const desktopLabel=document.createElement('span');desktopLabel.className='desktop-label';desktopLabel.textContent=page.label;
    const tabLabel=document.createElement('span');tabLabel.className='tab-label';tabLabel.textContent=page.short;
    link.append(desktopLabel,tabLabel);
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
