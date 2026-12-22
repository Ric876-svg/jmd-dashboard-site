const storageKey = 'jmd-spending-dashboard:v2';
const monthInput = document.querySelector('#budget-month');
const emptyMessage = document.querySelector('#limit-summary-empty');
const list = document.querySelector('#limit-summary-list');
const template = document.querySelector('#limit-row-template');

// Use the shared budget currency.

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
  for (const expense of budget.expenses ?? []) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.cents);
  }

  for (const [category, limit] of limits) {
    const spent = totals.get(category) ?? 0;
    const left = limit - spent;

    const row = template.content.firstElementChild.cloneNode(true);
    const bar = row.querySelector('progress');

    row.querySelector('h3').textContent = category;
    row.querySelector('[data-budgeted]').textContent = window.BudgetCurrency.format(limit);
    row.querySelector('[data-spent]').textContent = window.BudgetCurrency.format(spent);
    row.querySelector('[data-left]').textContent = window.BudgetCurrency.format(left);
    row.classList.toggle('limit-exceeded', left < 0);

    bar.max = limit || 1;
    bar.value = limit === 0 && spent > 0 ? 1 : Math.min(spent, limit);
    list.append(row);
  }
}

window.addEventListener('budget:updated', renderLimits);
window.addEventListener('pageshow', renderLimits);
renderLimits();
