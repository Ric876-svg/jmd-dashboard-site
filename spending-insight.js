(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SpendingInsight = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function compute(budgets, selectedMonth) {
    const [year, month] = selectedMonth.split('-').map(Number);
    const months = Array.from({ length: 6 }, (_, i) => {
      const date = new Date(year, month - 1 - (5 - i), 1);
      const key = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
      const expenses = budgets?.months?.[key]?.expenses ?? [];
      const total = expenses.reduce((sum, item) => sum + item.cents, 0);
      return { key, date, total, hasEntries: expenses.length > 0 };
    });
    const current = months[5], previous = months[4];
    const average = months.reduce((sum, item) => sum + item.total, 0) / months.length;
    let comparison = 'no-current';
    let percent = null;
    if (current.hasEntries) {
      if (!previous.hasEntries) comparison = 'no-previous';
      else if (previous.total === 0) comparison = current.total === 0 ? 'unchanged' : 'from-zero';
      else if (current.total === previous.total) comparison = 'unchanged';
      else {
        percent = ((current.total - previous.total) / previous.total) * 100;
        comparison = percent < 0 ? 'lower' : 'higher';
      }
    }
    return { months, current, previous, average, comparison, percent };
  }
  return Object.freeze({ compute });
});
