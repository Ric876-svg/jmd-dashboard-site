const pages = [
  { file: 'index.html', label: 'Dashboard' },
  { file: 'trends.html', label: 'Spending trends' },
  { file: 'limits.html', label: 'Spending limits' },
  { file: 'report.html', label: 'Monthly report' },
  { file: 'recurring.html', label: 'Recurring expenses' }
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
  link.textContent = page.label;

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
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  const workerUrl = new URL('./sw.js', document.currentScript.src);

  navigator.serviceWorker.register(workerUrl).catch(function (error) {
    console.error('Offline setup failed:', error);
  });
}