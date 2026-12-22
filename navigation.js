const pages = [
  { file: 'index.html', label: 'Dashboard', short: 'Budget', accessible: 'Budget dashboard' },
  { file: 'trends.html', label: 'Spending trends', short: 'Trends' },
  { file: 'limits.html', label: 'Spending limits', short: 'Limits' },
  { file: 'report.html', label: 'Monthly report', short: 'Report' },
  { file: 'recurring.html', label: 'Recurring expenses', short: 'Recurring' }
];

const currentPage = window.location.pathname.split('/').pop() || 'index.html';

const style = document.createElement('style');
style.textContent = `
  .budget-nav {
    background: #102f28;
    border-bottom: 1px solid #426353;
  }

  .budget-nav-inner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 10px;
    width: min(1100px, calc(100% - 32px));
    margin-inline: auto;
    padding-block: 9px;
  }

  .budget-nav a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 6px 12px;
    border-radius: 8px;
    color: #e7f3ed;
    font-size: 0.9rem;
    font-weight: 650;
    text-decoration: none;
  }

  .budget-nav a:hover {
    background: #285345;
  }

  .budget-nav a[aria-current="page"] {
    background: #dff2e7;
    color: #102f28;
  }

  .budget-nav a:focus-visible {
    outline: 3px solid #94efce;
    outline-offset: 2px;
  }

  .budget-nav .tab-label {
    display: none;
  }

  @media screen and (max-width: 600px) {
    body {
      --budget-tab-clearance: calc(70px + env(safe-area-inset-bottom, 0px));
      padding-bottom: var(--budget-tab-clearance);
    }

    .budget-nav {
      position: fixed;
      inset: auto 0 0;
      z-index: 20;
      border-top: 1px solid #426353;
      border-bottom: 0;
    }

    .budget-nav .budget-nav-inner {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      width: 100%;
      gap: 4px;
      padding: 8px 8px calc(8px + env(safe-area-inset-bottom, 0px));
      overflow: visible;
    }

    .budget-nav a {
      justify-content: center;
      min-width: 0;
      padding: 6px 2px;
      font-size: 0.75rem;
      line-height: 1.2;
      text-align: center;
      white-space: normal;
      overflow-wrap: anywhere;
    }

    .budget-nav .desktop-label {
      display: none;
    }

    .budget-nav .tab-label {
      display: inline;
    }

    .undo-bar {
      bottom: calc(var(--budget-tab-clearance) + 8px);
    }
  }

  @media print {
    .budget-nav {
      display: none;
    }
  }
`;

document.head.append(style);

const nav = document.createElement('nav');
nav.className = 'budget-nav';
nav.setAttribute('aria-label', 'Spending dashboard navigation');

const inner = document.createElement('div');
inner.className = 'budget-nav-inner';

for (const page of pages) {
  const link = document.createElement('a');
  link.href = './' + page.file;
  link.setAttribute('aria-label', page.accessible ?? page.label);

  const desktopLabel = document.createElement('span');
  desktopLabel.className = 'desktop-label';
  desktopLabel.textContent = page.label;

  const tabLabel = document.createElement('span');
  tabLabel.className = 'tab-label';
  tabLabel.textContent = page.short;

  link.append(desktopLabel, tabLabel);

  if (page.file === currentPage) {
    link.setAttribute('aria-current', 'page');
  }

  inner.append(link);
}

nav.append(inner);

const header = document.querySelector('header');

if (header) {
  header.before(nav);

  if (currentPage !== 'index.html') {
    header.querySelector('a[href="./index.html"]')?.remove();
  }
} else {
  document.querySelector('main').before(nav);
  document.querySelector('main > nav')?.remove();
}

if (currentPage === 'index.html') {
  for (const page of pages.slice(1)) {
    const link = document.querySelector('main > p > a[href="./' + page.file + '"]');

    if (link?.parentElement.childElementCount === 1) {
      link.parentElement.remove();
    }
  }
}

const navigationUrl = document.currentScript.src;

if (currentPage !== 'index.html') {
  const appearanceUrl = new URL('./appearance.js', navigationUrl);

  import(appearanceUrl.href).catch(function (error) {
    console.error('Could not load the shared appearance:', error);
  });
}

if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  const workerUrl = new URL('./sw.js', navigationUrl);

  navigator.serviceWorker.register(workerUrl).catch(function (error) {
    console.error('Offline setup failed:', error);
  });
}