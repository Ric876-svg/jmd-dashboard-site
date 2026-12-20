const storageKey = 'jmd-spending-dashboard:v2';
const monthInput = document.querySelector('#report-month');
const reportTools = document.querySelector('#report-tools');

const exportButton = document.createElement('button');
exportButton.type = 'button';
exportButton.textContent = 'Download CSV';
reportTools.append(exportButton);

const exportMessage = document.createElement('p');
exportMessage.setAttribute('role', 'status');
exportMessage.hidden = true;
reportTools.after(exportMessage);

function showMessage(text) {
  exportMessage.textContent = text;
  exportMessage.hidden = text === '';
}

function csvCell(value) {
  const text = String(value);
  return '"' + text.replaceAll('"', '""') + '"';
}

function spreadsheetText(value) {
  const text = String(value);
  const first = text.normalize('NFKC').trimStart().charAt(0);

  if ('=+-@'.includes(first) && first !== '') {
    return csvCell("'" + text);
  }

  return csvCell(text);
}

exportButton.addEventListener('click', function () {
  showMessage('');

  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    const month = monthInput.value;
    const expenses = data.months?.[month]?.expenses ?? [];

    if (expenses.length === 0) {
      showMessage('There are no expenses to export for this month.');
      return;
    }

    const lines = ['Month,Expense,Category,Amount (JMD)'];

    for (const expense of expenses) {
      lines.push([
        csvCell(month),
        spreadsheetText(expense.name),
        spreadsheetText(expense.category),
        (expense.cents / 100).toFixed(2)
      ].join(','));
    }

    const file = new Blob(['\uFEFF', lines.join('\r\n'), '\r\n'], {
      type: 'text/csv;charset=utf-8'
    });

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'jmd-expenses-' + month + '.csv';
    document.body.append(link);
    link.click();
    link.remove();

    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  } catch {
    showMessage('Could not export expenses for this month.');
  }
});

monthInput.addEventListener('change', function () {
  showMessage('');
});