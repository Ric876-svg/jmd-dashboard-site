const budgetStorageKey = 'jmd-spending-dashboard:v2';
const dashboard = document.querySelector('main');

const backupPanel = document.createElement('section');
backupPanel.className = 'panel';
backupPanel.style.marginTop = '16px';
backupPanel.setAttribute('aria-labelledby', 'backup-title');

backupPanel.innerHTML = `
  <h2 id="backup-title">Budget backup</h2>
  <div class="form-actions">
    <button type="button" id="download-backup">Download backup</button>
    <button type="button" id="restore-backup">Restore backup</button>
  </div>
  <input type="file" id="backup-file" accept=".json,application/json" hidden>
  <p id="backup-message" role="status"></p>
`;

dashboard.append(backupPanel);

const downloadBackup = document.querySelector('#download-backup');
const restoreBackup = document.querySelector('#restore-backup');
const backupFile = document.querySelector('#backup-file');
const backupMessage = document.querySelector('#backup-message');

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const categories = ['Food', 'Transport', 'Bills', 'Debt', 'Personal', 'Other'];

function isValidBudget(data) {
  if (
    typeof data?.selectedMonth !== 'string' ||
    !monthPattern.test(data.selectedMonth) ||
    !data.months ||
    typeof data.months !== 'object' ||
    Array.isArray(data.months)
  ) {
    return false;
  }

  return Object.entries(data.months).every(function ([month, budget]) {
    return monthPattern.test(month) &&
      typeof budget?.income === 'string' &&
      (budget.income === '' ||
        (Number.isFinite(Number(budget.income)) && Number(budget.income) >= 0)) &&
      Array.isArray(budget.expenses) &&
      budget.expenses.every(function (expense) {
        return typeof expense?.name === 'string' &&
          expense.name.trim() !== '' &&
          Number.isSafeInteger(expense.cents) &&
          expense.cents > 0 &&
          categories.includes(expense.category);
      });
  });
}

downloadBackup.addEventListener('click', function () {
  try {
    const saved = localStorage.getItem(budgetStorageKey);

    if (saved === null) {
      backupMessage.textContent = 'Enter income or add an expense before downloading a backup.';
      return;
    }

    const data = JSON.parse(saved);
    if (!isValidBudget(data)) {
      backupMessage.textContent = 'Check that each month has a valid income before exporting.';
      return;
    }

    const backup = { app: 'jmd-spending-dashboard', version: 1, data };
    const file = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'jmd-spending-backup.json';
    document.body.append(link);
    link.click();
    link.remove();

    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);

    backupMessage.textContent = 'Backup downloaded.';
  } catch {
    backupMessage.textContent = 'Could not download the backup.';
  }
});

restoreBackup.addEventListener('click', function () {
  backupFile.click();
});

backupFile.addEventListener('change', async function () {
  const file = backupFile.files[0];
  if (!file) {
    return;
  }

  try {
    const backup = JSON.parse(await file.text());

    if (
      backup?.app !== 'jmd-spending-dashboard' ||
      backup.version !== 1 ||
      !isValidBudget(backup.data)
    ) {
      backupMessage.textContent = 'Choose a backup from JMD Spending Dashboard.';
      return;
    }

    if (!window.confirm('Replace all saved months on this browser with this backup?')) {
      backupMessage.textContent = 'Restore cancelled.';
      return;
    }

    localStorage.setItem(budgetStorageKey, JSON.stringify(backup.data));
    window.alert('Budget restored. The dashboard will now reload.');
    window.location.reload();
  } catch {
    backupMessage.textContent = 'Could not restore the backup. Check that the file is valid JSON.';
  } finally {
    backupFile.value = '';
  }
});