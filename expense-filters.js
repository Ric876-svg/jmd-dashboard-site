const expenseList = document.querySelector('#expense-list');
const expenseForm = document.querySelector('#expense-form');

const controls = document.createElement('div');
controls.className = 'form-actions';
controls.style.marginBottom = '12px';

controls.innerHTML = `
  <div>
    <label for="expense-search">Search expenses</label>
    <input id="expense-search" type="search" placeholder="e.g. Taxi">
  </div>
  <div>
    <label for="expense-filter-category">Category filter</label>
    <select id="expense-filter-category">
      <option value="">All categories</option>
    </select>
  </div>
`;

const filterMessage = document.createElement('p');
filterMessage.className = 'muted';
filterMessage.setAttribute('role', 'status');
filterMessage.hidden = true;

expenseForm.after(controls, filterMessage);

const searchInput = document.querySelector('#expense-search');
const categoryFilter = document.querySelector('#expense-filter-category');

const categoryOptions = document.querySelector('#expense-category').options;
for (const option of categoryOptions) {
  categoryFilter.add(new Option(option.textContent, option.value));
}

function applyFilters() {
  const search = searchInput.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const rows = Array.from(expenseList.children);
  let matching = 0;

  for (const row of rows) {
    const name = row.querySelector('.expense-details strong').textContent.toLowerCase();
    const rowCategory = row.querySelector('.expense-details small').textContent;
    const matchesName = name.includes(search);
    const matchesCategory = category === '' || rowCategory === category;

    row.hidden = !matchesName || !matchesCategory;

    if (!row.hidden) {
      matching += 1;
    }
  }

  const filterActive = search !== '' || category !== '';
  filterMessage.hidden = !filterActive || rows.length === 0;

  if (!filterMessage.hidden) {
    filterMessage.textContent = matching === 0
      ? 'No expenses match these filters.'
      : `Showing ${matching} of ${rows.length} expenses.`;
  }
}

searchInput.addEventListener('input', applyFilters);
categoryFilter.addEventListener('change', applyFilters);

const listObserver = new MutationObserver(applyFilters);
listObserver.observe(expenseList, { childList: true });

applyFilters();