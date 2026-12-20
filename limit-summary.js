const storageKey = 'jmd-spending-dashboard:v2';
const monthInput = document.querySelector('#budget-month');
const dashboard = document.querySelector('.dashboard');

const currency = new Intl.NumberFormat('en-JM', {
  style: 'currency',
  currency: 'JMD',
  currencyDisplay: 'code'
});

const panel = document.createElement('section');
panel.className = 'panel';
panel.style.marginTop = '16px';
panel.setAttribute('aria-labelledby', 'limit-summary-title');

panel.innerHTML = `
  <h2 id="limit-summary-title">Category limits</h2>
  <p id="limit-summary-empty" class="muted"></p>
  <ul id="limit-summary-list"></ul>
  <a href="./limits.html">Manage limits for this month</a>
`;

dashboard.after(panel);

const emptyMessage = document.querySelector('#limit-summary-empty');
const list = document.querySelector('#limit-summary-list');

function money(cents) {
  return currency.format(cents / 100);
}

function renderLimits() {
  list.replaceChildren();
  emptyMessage.hidden = false;

  let budget;

  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    budget = data.months?.[monthInput.value];
  } catch {
    emptyMessage.textContent = 'Saved limits could not be loaded.';
    return;
  }

  const limits = Object.entries(budget?.limits ?? {}).filter(function ([, limit]) {
    return Number.isSafeInteger(limit) && limit >= 0;
  });

  if (limits.length === 0) {
    emptyMessage.textContent = 'Set a category limit to see how much you have left.';
    return;
  }

  emptyMessage.hidden = true;

  const totals = new Map();
  for (const expense of budget.expenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.cents);
  }

  for (const [category, limit] of limits) {
    const spent = totals.get(category) ?? 0;
    const left = limit - spent;

    const row = document.createElement('li');
    const heading = document.createElement('div');
    const label = document.createElement('strong');
    const amount = document.createElement('span');
    const bar = document.createElement('progress');

    heading.className = 'category-heading';
    label.textContent = category;
    amount.textContent = `${money(spent)} of ${money(limit)} · ${
      left < 0 ? money(-left) + ' over' : money(left) + ' left'
    }`;
    heading.append(label, amount);

    bar.max = limit || 1;
    bar.value = limit === 0 && spent > 0 ? 1 : Math.min(spent, limit);
    bar.setAttribute('aria-hidden', 'true');
    row.classList.toggle('limit-exceeded', left < 0);

    row.append(heading, bar);
    list.append(row);
  }
}

window.addEventListener('budget:updated', renderLimits);
window.addEventListener('pageshow', renderLimits);
renderLimits();