/* View-only exchange rates. Budget amounts remain stored in the chosen base currency. */
(function () {
  'use strict';
  const PREF_KEY = 'jmd-spending-dashboard:chart-currency-v1';
  const CACHE_KEY = 'jmd-spending-dashboard:chart-rates-v1';
  const ATTEMPT_KEY = 'jmd-spending-dashboard:chart-rates-attempt';
  const ENDPOINT = 'https://open.er-api.com/v6/latest/';
  const HOUR = 3600000;
  // Provider-supported codes plus known ISO currencies not covered by every feed.
  // Documented list: https://www.exchangerate-api.com/docs/supported-currencies
  const codes = new Set(('AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLF CLP CNH CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP FOK GBP GEL GGP GHS GIP GMD GNF GTQ GYD HKD HNL HRK HTG HUF IDR ILS IMP INR IQD IRR ISK JEP JMD JOD JPY KES KGS KHR KID KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TVD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XDR XOF XPF YER ZAR ZMW ZWG ZWL').split(' '));
  try {
    for (const code of Intl.supportedValuesOf('currency')) codes.add(code);
  } catch {}
  const codeOk = code => typeof code === 'string' && codes.has(code);
  const rateOk = value => typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1e12;
  const timeOk = value => Number.isFinite(value) && value > 0 && value <= Date.now() + 2 * 86400000;
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  function currentBase() {
    const value = window.BudgetCurrency?.getBase?.();
    return codeOk(value) ? value : 'JMD';
  }
  let base = currentBase();
  let prefs = read(PREF_KEY);
  if (!prefs || (prefs.code !== null && !codeOk(prefs.code))) prefs = {code:null, manual:null};
  if (prefs.manual && (prefs.manual.code !== prefs.code || !codeOk(prefs.manual.base) || !rateOk(prefs.manual.rate) || !timeOk(prefs.manual.asOf))) prefs.manual = null;
  const selectedCode = () => prefs.code || base;
  const hasManual = () => prefs.manual?.base === base && prefs.manual.code === selectedCode();
  const cacheKey = code => CACHE_KEY + ':' + code;
  const attemptKey = code => ATTEMPT_KEY + ':' + code;

  function validateCache(value, expectedBase) {
    if (!value || !timeOk(value.asOf) || !Number.isFinite(value.nextAt) ||
        !timeOk(value.fetchedAt) || !value.rates || value.rates[expectedBase] !== 1) return null;
    const rates = Object.create(null);
    for (const [code, rate] of Object.entries(value.rates)) {
      if (codeOk(code) && rateOk(rate)) rates[code] = rate;
    }
    return {...value, rates};
  }

  let cache = validateCache(read(cacheKey(base)), base);
  let lastAttempt = Number(read(attemptKey(base))) || 0;
  let pending = null;
  let error = '';
  let controls = null;

  function resolve() {
    const code = selectedCode();
    if (code === base) return {code:base, rate:1, source:'base'};
    if (hasManual()) return {code, rate:prefs.manual.rate, source:'manual', asOf:prefs.manual.asOf};
    if (rateOk(cache?.rates[code])) {
      return {code, rate:cache.rates[code], source:'online', asOf:cache.asOf,
        stale:Date.now() >= cache.nextAt || Date.now() - cache.asOf > 2 * 86400000};
    }
    return {code:base, rate:1, source:'fallback'};
  }

  let active = resolve();
  let formatted = {};
  function getFormatter(kind) {
    const {code} = active;
    if (!formatted[kind]) {
      const exactOptions = {style:'currency', currency:code, currencyDisplay:'code', ...(code===base ? {minimumFractionDigits:2,maximumFractionDigits:2} : {})};
      const digits = new Intl.NumberFormat('en-JM', exactOptions).resolvedOptions().maximumFractionDigits;
      const options = kind === 'currency' ? exactOptions : kind === 'number'
        ? {minimumFractionDigits:digits, maximumFractionDigits:digits}
        : {notation:'compact', maximumFractionDigits:2};
      formatted[kind] = new Intl.NumberFormat('en-JM', options);
    }
    return formatted[kind];
  }
  const value = cents => (cents / 100) * active.rate;
  function formatValue(units) { return getFormatter('currency').format(units); }
  function format(cents) { return formatValue(value(cents)); }
  function number(cents) { return getFormatter('number').format(value(cents)); }
  function compact(cents) { return getFormatter('compact').format(value(cents)); }
  function compactValue(units) { return getFormatter('compact').format(units); }
  function dateText(time) { return new Date(time).toISOString().slice(0, 10) + ' UTC'; }
  function rateText(rate) { return new Intl.NumberFormat('en-JM',{maximumSignificantDigits:10}).format(rate); }

  function updateControls() {
    if (!controls) return;
    const {select, status, manualBox, manualRate, online, attribution} = controls;
    controls.host.dataset.source=active.source;
    select.firstElementChild.textContent = 'Budget currency (' + base + ')';
    select.value = prefs.code || '';
    manualBox.hidden = selectedCode() === base;
    manualRate.placeholder = selectedCode() === base ? '' : selectedCode() + ' per 1 ' + base;
    controls.manualLabel.textContent = 'Foreign currency units per 1 ' + base;
    online.hidden = active.source !== 'manual';
    if (active.source === 'fallback' && !pending) manualBox.open = true;
    attribution.hidden = selectedCode() === base;
    if (active.source === 'base') {
      status.textContent = 'Charts and records shown in ' + base + '.';
    } else if (active.source === 'fallback') {
      status.textContent = (pending ? 'Loading rate for ' + selectedCode() + '. ' :
        (error || 'A rate is not available for ' + selectedCode() + '. ') +
        'Enter a manual rate. ') + 'Charts remain in ' + base + ' until a valid rate is available.';
    } else {
      const text = '1 ' + base + ' = ' + rateText(active.rate) + ' ' + active.code +
        ' · ' + (active.source === 'manual' ? 'Manually entered on ' : 'Indicative rate as of ') + dateText(active.asOf);
      status.textContent = text + (active.stale ? ' · cached, may be outdated.' : '.') +
        ' One rate applies to every displayed month, not historical rates. Records remain in ' + base + '.';
    }
  }

  function updateChartNotes() {
    for(const note of document.querySelectorAll('[data-chart-currency-note]')){
      note.hidden=active.source==='base';
      if(active.source==='fallback') note.textContent='Rate unavailable. Chart shown in '+base+'.';
      else if(active.source==='manual') note.textContent='Converted using your manual '+base+' to '+active.code+' rate.';
      else if(active.source==='online') note.textContent='Indicative conversion to '+active.code+' as of '+dateText(active.asOf)+(active.stale?' (cached).':'.');
      else note.textContent='';
    }
  }
  function apply(force = false) {
    const next = resolve();
    const changed = active.code !== next.code || active.rate !== next.rate;
    active = next;
    if (changed) formatted = {};
    updateControls();
    updateChartNotes();
    if (changed || force) window.dispatchEvent(new Event('chart-currency:change'));
  }

  function shouldFetch() {
    return selectedCode() !== base && !hasManual() &&
      (!cache || Date.now() >= cache.nextAt) &&
      Date.now() - lastAttempt >= HOUR;
  }

  function refresh() {
    if (pending || !shouldFetch()) {
      if (!pending && selectedCode() !== base && !hasManual() && !rateOk(cache?.rates[selectedCode()])) {
        error = 'A rate is not currently available for ' + selectedCode() + '. ';
        apply();
      }
      return pending || Promise.resolve();
    }
    const requestBase = base;
    lastAttempt = Date.now();
    write(attemptKey(requestBase), lastAttempt);
    error = '';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    pending = Promise.resolve().then(async () => {
      try {
        // Fixed URL only; no transaction amounts, account details, currency choice or credentials.
        const response = await fetch(ENDPOINT + encodeURIComponent(requestBase), {credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store', signal:abort.signal});
        if (!response.ok) throw new Error('Unavailable');
        const raw = await response.json();
        if (raw.result !== 'success' || raw.base_code !== requestBase) throw new Error('Invalid base');
        const asOf = raw.time_last_update_unix * 1000;
        const nextAt = raw.time_next_update_unix * 1000;
        const checked = validateCache({asOf, nextAt, fetchedAt:Date.now(), rates:raw.rates}, requestBase);
        if (!checked || nextAt <= asOf) throw new Error('Invalid rate data');
        write(cacheKey(requestBase), checked);
        if (base === requestBase) {
          cache = checked;
          if (!rateOk(cache.rates[selectedCode()])) error = 'No online rate is available for ' + selectedCode() + '. ';
        }
      } catch {
        if (base === requestBase) error = 'Online rate could not be updated. ';
      } finally {
        clearTimeout(timer);
        pending = null;
        apply();
        if (base !== requestBase) refresh();
      }
    });
    apply();
    return pending;
  }

  function selectCurrency(code) {
    if (code !== '' && !codeOk(code)) return;
    if ((code || null) !== prefs.code) prefs = {code:code || null,manual:null};
    write(PREF_KEY,prefs);
    error = '';
    apply();
    return refresh();
  }

  function setManual(rate) {
    if (selectedCode() === base || !rateOk(rate)) return false;
    prefs = {code:selectedCode(), manual:{base,code:selectedCode(),rate,asOf:Date.now()}};
    write(PREF_KEY,prefs);
    error = '';
    apply();
    return true;
  }

  function useOnline() {
    prefs.manual = null;
    write(PREF_KEY,prefs);
    apply();
    return refresh();
  }

  function syncBase() {
    const nextBase = currentBase();
    if (nextBase === base) return;
    base = nextBase;
    cache = validateCache(read(cacheKey(base)), base);
    lastAttempt = Number(read(attemptKey(base))) || 0;
    error = '';
    if (controls) controls.manualRate.value = '';
    apply(true);
    refresh();
  }

  function mount() {
    syncBase();
    const host = document.querySelector('[data-chart-currency]');
    if (!host) {apply();refresh();return;}
    host.innerHTML = `<div class="chart-fx-row">
      <label for="chart-fx-select">Chart currency</label>
      <select id="chart-fx-select"></select>
    </div>
    <p class="chart-fx-status" role="status" aria-live="polite"></p>
    <details class="chart-fx-manual" hidden>
      <summary>Enter a manual exchange rate</summary>
      <form class="chart-fx-row">
        <label for="chart-fx-rate">Foreign currency units per 1 budget unit</label>
        <input type="number" step="any" min="0.000000000001" max="1000000000000" required id="chart-fx-rate">
        <button type="submit">Apply rate</button>
        <button type="button" class="chart-fx-online" hidden>Use online rate</button>
      </form>
    </details>
    <p class="chart-fx-credit"><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">Rates By Exchange Rate API</a> · Indicative conversion only; no financial records are sent.</p>`;
    const select = host.querySelector('select');
    const status = host.querySelector('.chart-fx-status');
    const manualBox = host.querySelector('details');
    const manualRate = host.querySelector('#chart-fx-rate');
    const online = host.querySelector('.chart-fx-online');
    const attribution = host.querySelector('.chart-fx-credit');
    controls = {host,select,status,manualBox,manualRate,online,attribution,manualLabel:host.querySelector('label[for="chart-fx-rate"]')};
    let names;
    try { names = new Intl.DisplayNames(['en'], {type:'currency'}); } catch {}
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = 'Budget currency (' + base + ')';
    select.append(defaultOption);
    for (const code of [...codes].sort()) {
      const option = document.createElement('option');
      option.value = code;
      const name = names?.of(code);
      option.textContent = code + (name && name !== code ? ' - ' + name : '');
      select.append(option);
    }
    select.addEventListener('change', () => {
      manualRate.value = '';
      selectCurrency(select.value);
    });
    manualBox.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!setManual(manualRate.valueAsNumber)) {
        manualRate.setCustomValidity('Enter a positive exchange rate.');
        manualRate.reportValidity();
      } else {
        manualRate.value = '';
        manualBox.open = false;
      }
    });
    manualRate.addEventListener('input', () => manualRate.setCustomValidity(''));
    online.addEventListener('click', useOnline);
    apply();
    refresh();
  }

  window.chartCurrency = Object.freeze({
    get code() { return active.code; },
    get base() { return base; },
    value, format, number, compact, formatValue, compactValue
  });
  document.addEventListener('DOMContentLoaded', mount);
  window.addEventListener('budget-currency:change', syncBase);
  function syncPreferences() {
    syncBase();
    const next=read(PREF_KEY);
    if(next && (next.code===null||codeOk(next.code))) {
      if(next.manual && (next.manual.code!==next.code||!codeOk(next.manual.base)||!rateOk(next.manual.rate)||!timeOk(next.manual.asOf)))next.manual=null;
      prefs=next;
    } else {prefs={code:null,manual:null};}
    cache=validateCache(read(cacheKey(base)),base);
    lastAttempt=Number(read(attemptKey(base)))||0;
    apply(true);
    refresh();
  }
  window.addEventListener('pageshow', syncPreferences);
  window.addEventListener('storage', event=>{if(event.key===PREF_KEY||event.key===cacheKey(base))syncPreferences();});
})();
