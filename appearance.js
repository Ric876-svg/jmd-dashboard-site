const themeKey = 'jmd-spending-dashboard:theme';
const deviceTheme = window.matchMedia('(prefers-color-scheme: dark)');

const appearanceStyles = document.createElement('style');
appearanceStyles.textContent = `
  @media screen {
    :root[data-theme="dark"] {
      color-scheme: dark;
      --page: #101c18;
      --soft: #22382f;
      --ink: #e7f3ed;
      --muted: #b0c9bd;
      --line: #3a554b;
      --green: #79cfa8;
      --mint: #254b3e;
      --red: #ffb5c2;
    }

    [data-theme="dark"] body {
      background: var(--page);
      color: var(--ink);
    }

    [data-theme="dark"] :is(main.wrap:not(:has(.panel)), main:not(.wrap), .panel) {
      background: #1a2b25;
      border-color: var(--line);
    }

    [data-theme="dark"] :is(input, select, button) {
      background: #172720;
      border-color: #59776a;
      color: var(--ink);
    }

    [data-theme="dark"] :is(.primary, #limits-form > button, #report-tools button) {
      background: #205b46;
      border-color: #59776a;
      color: white;
    }

    [data-theme="dark"] button:hover {
      background: #254b3e;
    }

    [data-theme="dark"] main a {
      color: #a5e6c6;
    }

    [data-theme="dark"] #apply-form {
      border-color: var(--line);
    }

    [data-theme="dark"] :focus-visible {
      outline-color: #a5e6c6;
    }
  }
`;
document.head.append(appearanceStyles);

function applyAppearance() {
  let preference;

  try {
    preference = localStorage.getItem(themeKey);
  } catch {
    // Use the device appearance when browser storage is unavailable.
  }

  if (preference !== 'light' && preference !== 'dark') {
    preference = deviceTheme.matches ? 'dark' : 'light';
  }

  document.documentElement.dataset.theme = preference;
}

deviceTheme.addEventListener('change', applyAppearance);
window.addEventListener('pageshow', applyAppearance);

window.addEventListener('storage', function (event) {
  if (event.key === themeKey || event.key === null) {
    applyAppearance();
  }
});

document.addEventListener('visibilitychange', function () {
  if (!document.hidden) {
    applyAppearance();
  }
});

applyAppearance();