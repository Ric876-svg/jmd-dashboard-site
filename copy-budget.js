const storageKey = 'jmd-spending-dashboard:v2';
const monthInput = document.querySelector('#budget-month');

const panel = document.createElement('section');
panel.className = 'panel';
panel.style.marginTop = '16px';
panel.setAttribute('aria-labelledby', 'copy-budget-title');

panel.innerHTML = `
  <h2 id="copy-budget-title">Copy budget setup</h2>
  <p id="copy-budget-target" class="muted"></p>
  <form id="copy-budget-form">
    <label for="copy-budget-source">Copy from</label>
    <select id="copy-budget-source" required></select>
    <button class="primary" type="submit">Copy income and limits</button>
  </form>
  <p id="copy-budget-message" role="status"></p>
`;

document.querySelector('main').append(panel);

const form = document.querySelector('#copy-budget-form');
const sourceInput = document.querySelector('#copy-budget-source');
const targetLabel = document.querySelector('#copy-budget-target');
const message = document.querySelector('#copy-budget-message');
const submitButton = form.querySelector('button');

const monthFormat = new Intl.DateTimeFormat('en-JM', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
});

function monthName(month) {
  return monthFormat.format(new Date(month + '-01T00:00:00Z'));
}

function readBudgets() {
  return JSON.parse(localStorage.getItem(storageKey) ?? '{"months":{}}');
}

function updateSources() {
  sourceInput.replaceChildren();
  submitButton.disabled = true;

  try {
    const data = readBudgets();
    const target = monthInput.value;

    targetLabel.textContent = 'Apply to ' + monthName(target) + '.';

    const sources = Object.keys(data.months).filter(function (month) {
      const budget = data.months[month];
      return month !== target &&
        (budget.income !== '' || Object.keys(budget.limits ?? {}).length > 0);
    }).sort().reverse();

    if (sources.length === 0) {
      sourceInput.add(new Option('No other months with a budget setup', ''));
      return;
    }

    sourceInput.add(new Option('Choose a month', ''));
    for (const source of sources) {
      sourceInput.add(new Option(monthName(source), source));
    }

    submitButton.disabled = false;
  } catch {
    message.textContent = 'Could not load your saved months.';
  }
}

form.addEventListener('submit', function (event) {
  event.preventDefault();

  try {
    const data = readBudgets();
    const sourceMonth = sourceInput.value;
    const targetMonth = monthInput.value;
    const source = data.months[sourceMonth];

    if (!source || sourceMonth === targetMonth) {
      return;
    }

    const target = data.months[targetMonth] ?? { income: '', expenses: [] };
    const hasSetup = target.income !== '' || Object.keys(target.limits ?? {}).length > 0;

    if (hasSetup && !window.confirm('Replace the selected month’s income and limits?')) {
      message.textContent = 'Copy cancelled.';
      return;
    }

    data.months[targetMonth] = {
      ...target,
      income: source.income,
      limits: { ...source.limits }
    };
    data.selectedMonth = targetMonth;

    localStorage.setItem(storageKey, JSON.stringify(data));
    window.location.reload();
  } catch {
    message.textContent = 'Could not copy the budget setup.';
  }
});

monthInput.addEventListener('change', function () {
  message.textContent = '';
  updateSources();
});

updateSources();