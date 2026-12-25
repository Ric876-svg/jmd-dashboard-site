const budgetStorageKey = 'jmd-spending-dashboard:v2';
const dashboard = document.querySelector('main');

const backupPanel = document.createElement('section');
backupPanel.className = 'panel';
backupPanel.style.marginTop = '16px';
backupPanel.setAttribute('aria-labelledby', 'backup-title');

backupPanel.innerHTML = `
  <h2 id="backup-title">Budget backup</h2>
  <p class="muted">The regular JSON backup is not encrypted. For moving your budget between devices, use encrypted transfer below.</p>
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
    (data?.baseCurrency !== undefined && !window.BudgetCurrency.isSupported(data.baseCurrency)) ||
    (data?.payCycle !== undefined && !window.BudgetPayCycle?.validConfig(data.payCycle)) ||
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
          categories.includes(expense.category) &&
          (expense.date === undefined || (window.BudgetPayCycle?.dateOk(expense.date) && expense.date.slice(0,7) === month));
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
    link.download = 'budget-' + window.BudgetCurrency.getBase().toLowerCase() + '-backup.json';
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

    if (!window.confirm('Replace all saved months and planning data on this browser with this ' + (backup.data.baseCurrency ?? 'JMD') + ' backup? This also sets the budget currency.')) {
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

// Encrypted, manual cross-device transfer. All cryptographic work and file I/O
// happen locally. This deliberately does not claim to be automatic cloud sync.
const transferApp = 'jmd-spending-dashboard-transfer';
const transferVersion = 1;
const transferIterations = 600000;
const transferMaxPlain = 8 * 1024 * 1024;
const transferMaxFile = 12 * 1024 * 1024;
const transferContext = 'jmd-spending-dashboard-transfer:v1';

function isPlainRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSafeJson(value, depth = 0) {
  if (depth > 40) return false;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(item => isSafeJson(item, depth + 1));
  if (!isPlainRecord(value)) return false;
  return Object.entries(value).every(([key, item]) =>
    !['__proto__', 'constructor', 'prototype'].includes(key) && isSafeJson(item, depth + 1)
  );
}

function isValidTransferData(data) {
  if (!isSafeJson(data) || !isValidBudget(data)) return false;
  const positiveCents = value => Number.isSafeInteger(value) && value > 0;
  const validText = value => typeof value === 'string' && value.trim() !== '';
  if (!Object.values(data.months).every(budget =>
    (budget.income === '' || Number.isSafeInteger(Math.round(Number(budget.income) * 100))) &&
    (budget.limits === undefined || (
      isPlainRecord(budget.limits) && Object.entries(budget.limits).every(([category, cents]) =>
        categories.includes(category) && Number.isSafeInteger(cents) && cents >= 0
      )
    )) &&
    budget.expenses.every(expense =>
      expense.recurringId === undefined || validText(expense.recurringId)
    )
  )) return false;
  if (data.recurring !== undefined && (
    !Array.isArray(data.recurring) ||
    !data.recurring.every(item =>
      isPlainRecord(item) && validText(item.id) && validText(item.name) &&
      positiveCents(item.cents) && categories.includes(item.category)
    )
  )) return false;
  const validDate = value => typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value + 'T00:00:00Z')) &&
    new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
  if (data.bills !== undefined && (
    !Array.isArray(data.bills) ||
    !data.bills.every(item =>
      isPlainRecord(item) && validText(item.id) && validText(item.name) &&
      positiveCents(item.cents) && validDate(item.due) && typeof item.paid === 'boolean'
    )
  )) return false;
  const uniqueIds = records => new Set(records.map(item => item.id)).size === records.length;
  if (data.bills !== undefined && !uniqueIds(data.bills)) return false;
  for (const key of ['debts', 'savingsGoals']) {
    if (data[key] === undefined) continue;
    if (!Array.isArray(data[key]) || !data[key].every(item => {
      if (!isPlainRecord(item) || !validText(item.id) || !validText(item.name) ||
          !positiveCents(item.targetCents) ||
          !Number.isSafeInteger(item.initialProgressCents) || item.initialProgressCents < 0 ||
          !(item.deadline === '' || validDate(item.deadline)) ||
          !Array.isArray(item.transactions) ||
          !item.transactions.every(tx => isPlainRecord(tx) && validText(tx.id) &&
            positiveCents(tx.cents) && validDate(tx.date)) ||
          !uniqueIds(item.transactions)) return false;
      const progress = item.transactions.reduce((sum, tx) => sum + tx.cents, item.initialProgressCents);
      return Number.isSafeInteger(progress) && progress <= item.targetCents;
    }) || !uniqueIds(data[key])) return false;
  }
  // Preserve all JSON properties, including planner records added in newer
  // versions. No per-field copying, which could silently lose new data.
  return true;
}

function transferBytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function transferBase64ToBytes(text, maxBytes) {
  if (
    typeof text !== 'string' || text.length === 0 ||
    text.length > Math.ceil(maxBytes / 3) * 4 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4 !== 0
  ) throw new Error('Invalid encrypted transfer file.');
  const raw = atob(text);
  if (raw.length > maxBytes) throw new Error('Transfer file exceeds the size limit.');
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

function requireTransferPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 1024) {
    throw new Error('Use a strong passphrase of at least 12 characters.');
  }
}

async function transferKey(password, salt) {
  const source = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: transferIterations, hash: 'SHA-256' },
    source,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptTransfer(data, password) {
  requireTransferPassword(password);
  if (!isValidTransferData(data)) throw new Error('Saved budget data is not valid for transfer.');
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  if (plaintext.length > transferMaxPlain) throw new Error('Budget is too large for transfer.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await transferKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM', iv, tagLength: 128,
      additionalData: new TextEncoder().encode(transferContext)
    },
    key, plaintext
  );
  return {
    app: transferApp,
    version: transferVersion,
    kdf: 'PBKDF2-SHA-256',
    iterations: transferIterations,
    cipher: 'AES-256-GCM',
    salt: transferBytesToBase64(salt),
    iv: transferBytesToBase64(iv),
    ciphertext: transferBytesToBase64(new Uint8Array(ciphertext))
  };
}

async function decryptTransfer(envelope, password) {
  requireTransferPassword(password);
  if (!isPlainRecord(envelope) || envelope.app !== transferApp ||
      envelope.version !== transferVersion || envelope.kdf !== 'PBKDF2-SHA-256' ||
      envelope.iterations !== transferIterations || envelope.cipher !== 'AES-256-GCM') {
    throw new Error('Choose a supported encrypted budget transfer file.');
  }
  const salt = transferBase64ToBytes(envelope.salt, 16);
  const iv = transferBase64ToBytes(envelope.iv, 12);
  const ciphertext = transferBase64ToBytes(envelope.ciphertext, transferMaxPlain + 16);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17) {
    throw new Error('Invalid encrypted transfer file.');
  }
  let plaintext;
  try {
    const key = await transferKey(password, salt);
    plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM', iv, tagLength: 128,
        additionalData: new TextEncoder().encode(transferContext)
      },
      key, ciphertext
    );
  } catch {
    throw new Error('Could not unlock this transfer. The passphrase may be incorrect or the file damaged.');
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
  } catch {
    throw new Error('The decrypted budget was not valid JSON.');
  }
  if (!isValidTransferData(data)) throw new Error('The decrypted budget data is not valid.');
  return data;
}

function downloadTransfer(envelope) {
  const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'budget-transfer-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const transferPanel = document.createElement('section');
transferPanel.setAttribute('aria-labelledby', 'transfer-title');
transferPanel.style.cssText = 'margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--line)';
transferPanel.innerHTML = `
  <h3 id="transfer-title">Encrypted device transfer</h3>
  <p class="muted">Move a password-protected copy between your PC and iPhone using Files, AirDrop or your own private cloud folder. Nothing is uploaded by this app. Changes do not sync automatically; import replaces, rather than merges, the budget on the receiving device.</p>
  <p class="muted">Keep the passphrase somewhere safe. It cannot be recovered here. Use a long, unique passphrase and send it separately from the file.</p>
  <details>
    <summary>Transfer budget securely</summary>
    <div style="display:grid;gap:12px;margin-top:12px">
      <label for="transfer-password">Passphrase (at least 12 characters)
        <input id="transfer-password" type="password" minlength="12" maxlength="1024" autocomplete="new-password" spellcheck="false">
      </label>
      <label for="transfer-password-confirm">Confirm passphrase (for export only)
        <input id="transfer-password-confirm" type="password" minlength="12" maxlength="1024" autocomplete="new-password" spellcheck="false">
      </label>
      <div class="form-actions">
        <button type="button" id="transfer-export">Download encrypted copy</button>
      </div>
      <label for="transfer-file">Choose an encrypted copy from another device
        <input id="transfer-file" type="file" accept=".json,application/json">
      </label>
      <div class="form-actions">
        <button type="button" id="transfer-import">Unlock and import</button>
      </div>
      <p id="transfer-message" role="status" aria-live="polite"></p>
    </div>
  </details>
`;
backupPanel.append(transferPanel);

const transferPassword = transferPanel.querySelector('#transfer-password');
const transferPasswordConfirm = transferPanel.querySelector('#transfer-password-confirm');
const transferFile = transferPanel.querySelector('#transfer-file');
const transferExport = transferPanel.querySelector('#transfer-export');
const transferImport = transferPanel.querySelector('#transfer-import');
const transferMessage = transferPanel.querySelector('#transfer-message');
const transferSupported = window.isSecureContext && Boolean(globalThis.crypto?.subtle);

if (!transferSupported) {
  transferMessage.textContent = 'Encrypted transfer requires a secure context (HTTPS or localhost).';
  transferPanel.querySelector('details').open = true;
  transferExport.disabled = true;
  transferImport.disabled = true;
}

async function runTransfer(progress, action) {
  if (!transferSupported) return;
  transferExport.disabled = true;
  transferImport.disabled = true;
  transferMessage.textContent = progress;
  try {
    await action();
  } catch (error) {
    transferMessage.textContent = error instanceof Error ? error.message : 'Transfer failed.';
  } finally {
    transferPassword.value = '';
    transferPasswordConfirm.value = '';
    transferExport.disabled = false;
    transferImport.disabled = false;
  }
}

transferExport.addEventListener('click', function () {
  return runTransfer('Encrypting your copy…', async function () {
    const password = transferPassword.value;
    requireTransferPassword(password);
    if (password !== transferPasswordConfirm.value) {
      throw new Error('The passphrases do not match.');
    }
    const saved = localStorage.getItem(budgetStorageKey);
    if (saved === null) throw new Error('Add some budget data before exporting.');
    const encrypted = await encryptTransfer(JSON.parse(saved), password);
    downloadTransfer(encrypted);
    transferMessage.textContent = 'Encrypted copy downloaded. Transfer the file to your other device, then unlock it there.';
  });
});

transferImport.addEventListener('click', function () {
  return runTransfer('Unlocking your copy…', async function () {
    const file = transferFile.files[0];
    if (!file) throw new Error('Choose an encrypted transfer file first.');
    if (file.size > transferMaxFile) throw new Error('Transfer file exceeds the size limit.');
    const password = transferPassword.value;
    requireTransferPassword(password);
    // Reject an otherwise valid restore if budget data changed during decryption.
    const before = localStorage.getItem(budgetStorageKey);
    let envelope;
    try { envelope = JSON.parse(await file.text()); }
    catch { throw new Error('Choose a valid encrypted budget transfer file.'); }
    const data = await decryptTransfer(envelope, password);
    if (localStorage.getItem(budgetStorageKey) !== before) {
      throw new Error('Your current budget changed while unlocking. Please try again.');
    }
    const months = Object.keys(data.months).length;
    if (!window.confirm(
      'Import this encrypted ' + (data.baseCurrency ?? 'JMD') + ' copy (' + months + ' saved months)? This replaces all budget and planning data and sets the base currency on this browser. ' +
      'If you made changes here, cancel and download a backup first.'
    )) {
      transferMessage.textContent = 'Transfer cancelled. Your current budget is unchanged.';
      return;
    }
    if (localStorage.getItem(budgetStorageKey) !== before) {
      throw new Error('Your current budget changed while confirming. Please try again.');
    }
    // Store the validated full document, including all planner fields.
    localStorage.setItem(budgetStorageKey, JSON.stringify(data));
    transferFile.value = '';
    window.alert('Encrypted budget imported. The dashboard will now reload.');
    window.location.reload();
  });
});
