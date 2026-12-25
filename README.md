# Spending Dashboard

A monthly budget and financial planning dashboard. Starts in Jamaican dollars with a selectable budget currency.

## Run it

1. Open the jmd-spending-dashboard folder in VS Code.
2. Open index.html with Live Server on localhost, or use the published HTTPS site.
3. Select a budget month, enter your income, and add your expenses.

## Pages

| Page | What you can do |
| --- | --- |
| Dashboard | Set income, log expenses, view the remaining budget and category donut. |
| Spending trends | Review month-by-month spending, the line chart and category-limit alerts. |
| Bills calendar | Schedule bills, mark paid/unpaid, see overdue totals and monthly progress. |
| Spending targets | Set category limits and track remaining amounts. |
| Debt tracker | Record original debts, repayments, balances and payoff progress. |
| Savings goals | Set savings targets and deadlines, record contributions and view progress. |
| Monthly report | Review itemized expenses and print or save a report. |
| Recurring expenses | Save templates and log them in a month when paid. |
| Settings | Appearance, budget and chart currencies, backup and encrypted device transfer. |

Bills, debts and savings are planning records only: their progress does not automatically add expenses, to prevent double counting. Log actual spending separately once.

On phones, use the More menu to access debt, savings, reports, recurring templates and Settings.

## Currency preferences

In Settings choose your main budget currency. Existing JMD records keep their original currency until you preview and explicitly confirm conversion at your entered rate. A downloadable pre-change backup is retained locally. The app uses two decimal places for all budget currencies.

The chart display currency is independent: it uses an indicative online rate from ExchangeRate-API or a manual rate. One rate is applied to every shown month for comparison; historic exchange rates are not implied. The app requests only a currency code, never budget amounts. If a rate is unavailable, charts remain in the budget currency until a valid rate is supplied.

## Storage, backup and device transfer

All budget and planner records remain in browser local storage. A different browser, device or site origin has a separate copy. Keep a backup before changing devices. Do not clear website data to refresh the app.

- Download backup exports an unencrypted JSON file; keep it private.
- Restore backup replaces the current browser's records after confirmation.
- Encrypted device transfer exports a password-protected file using Web Crypto (AES-GCM). Transfer the file to the other device using your chosen file-sharing method, then import it with the same passphrase. It replaces local records after confirmation; it does not merge or continuously sync.
- Use encrypted transfer only over HTTPS or localhost. No credentials or data are sent to a server. Automatic cross-device sync would require an authenticated private backend and conflict handling; it is not enabled in this static preview.

Offline caching includes all planning tabs when accessed through HTTPS.
### Budget frequency and pay periods
In Settings choose Monthly (default), Monthly + fortnightly payday planner, or Fortnightly budget + monthly summary. Set any known payday and optionally an expected amount. A fortnight is exactly fourteen calendar days, not the 1st/15th. Some months have three paydays. The pay period and monthly views share dated expense records; older undated expenses stay in monthly reports until their dates are assigned in the monthly dashboard. Record actual pay on its receipt date; monthly income is updated only when explicitly applying the recorded total. The planner shows unpaid bills without double-deducting them from logged spending. Pay settings and receipts are included in normal and encrypted backups and currency conversion. The app is device-local; no cloud sync is added.
