const storageKey = 'jmd-spending-dashboard:v2';
const monthInput = document.querySelector('#budget-month');
const emptyMessage = document.querySelector('#limit-summary-empty');
const list = document.querySelector('#limit-summary-list');
const template = document.querySelector('#limit-row-template');

// Static line icons: category names and amounts are always rendered as text.
const icons = new Map([
  ['Food', 'M3 3v6a3 3 0 0 0 6 0V3M6 3v18M15 3c-2 3-3 6-3 10h5M17 3v18'],
  ['Transport', 'M4 17v2m16-2v2M3 13l2-6h14l2 6v4H3zM6 14h2m8 0h2'],
  ['Bills', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6m-6 4h3'],
  ['Debt', 'M3 6h18v12H3zM3 10h18m-13 4h4'],
  ['Personal', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21v-2a7 7 0 0 1 14 0v2'],
  ['Other', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z']
]);
const percentageFormat = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1});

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

  const limits = new Map(Object.entries(budget?.limits ?? {}).filter(function ([, limit]) {
    return Number.isSafeInteger(limit) && limit >= 0;
  }));
  const totals = new Map();
  for (const expense of budget?.expenses ?? []) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.cents);
  }
  // Include categories already incurring expenses, even if no limit is set.
  const categories = new Set([...limits.keys(), ...totals.keys()]);
  emptyMessage.textContent = 'Set a category limit to see how much you have left.';
  emptyMessage.hidden = categories.size > 0 && limits.size > 0;

  const format = window.BudgetCurrency.format;
  for (const category of categories) {
    const spent = totals.get(category) ?? 0;
    const limit = limits.get(category);
    const hasLimit = limit !== undefined;
    const left = hasLimit ? limit - spent : null;
    const percent = limit > 0 ? percentageFormat.format(spent / limit * 100) + '%' : null;
    const row = template.content.firstElementChild.cloneNode(true);
    const bar = row.querySelector('progress');

    row.querySelector('h3').textContent = category;
    row.querySelector('path').setAttribute('d', icons.get(category) ?? icons.get('Other'));
    row.querySelector('[data-spent]').textContent = format(spent);
    row.querySelector('[data-budgeted]').textContent = hasLimit ? ' of ' + format(limit) : ' spent';
    row.querySelector('[data-percent]').textContent = hasLimit ? (percent ?? 'Zero limit') : '';
    row.querySelector('[data-left]').textContent = hasLimit ? format(Math.abs(left)) : 'Not set';
    row.querySelector('[data-status]').textContent = !hasLimit ? 'No limit' : left < 0 ? 'over budget' : 'remaining';
    row.classList.toggle('limit-exceeded', left < 0);
    row.classList.toggle('limit-unset', !hasLimit);

    bar.hidden = !hasLimit;
    if (hasLimit) {
      bar.max = limit || 1;
      bar.value = limit === 0 && spent > 0 ? 1 : Math.min(spent, limit);
      bar.setAttribute('aria-label', category + ' spending against budget');
      bar.setAttribute('aria-valuetext', format(spent) + ' spent of ' + format(limit) + (percent ? ' (' + percent + ')' : ''));
    }
    list.append(row);
  }
}

window.addEventListener('budget:updated', renderLimits);
window.addEventListener('pageshow', renderLimits);
renderLimits();
