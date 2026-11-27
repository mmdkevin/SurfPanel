'use strict';
const $ = id => document.getElementById(id);
const UI = window.SurfUI;
let servers = [], selected = new Set(), accounts = new Map(), busy = false;
let visibleServers = [], catalogChecks = [];
const openCountries = new Set(), closedSearchCountries = new Set();
let catalogMeta = null;
let copyAttempt = 0, copyFeedback = '';
let socksPassword = '', socksNotice = '', socksPreview = null;
const socksErrors = {
  SOCKS5_BIND_INVALID: 'socks.invalidBind',
  SOCKS5_PORT_RANGE: 'socks.invalidPort',
  SOCKS5_PASSWORD_INVALID: 'socks.invalidPassword',
  SOCKS5_OPTIONS_REQUIRED: 'socks.invalidBind',
  SOCKS5_PREVIEW_SINGLE: 'socks.singlePreview',
};
let keySequence = 0, keyNotice = null;
let notice = {key: 'status.loading', values: {}, error: false};
const countryCache = new Map();
const countryAliases = new Map([
  ['bosnia and herzegovina', 'BA'],
  ['macau', 'MO'], ['macao', 'MO'],
  ['marocco', 'MA'],
  ['myanmar', 'MM'], ['burma', 'MM'],
  ['turkey', 'TR'], ['czech republic', 'CZ'],
]);
const persianCountryNames = {
  BA: 'بوسنی و هرزگوین',
  MO: 'ماکائو',
  MA: 'مراکش',
  MM: 'میانمار',
};
let englishRegions = null, persianRegions = null;

function countryName(name) {
  if (UI.language === 'en' || !name) return name;
  const normalized = name.toLowerCase();
  const alias = countryAliases.get(normalized);
  if (persianCountryNames[alias]) return persianCountryNames[alias];
  if (typeof Intl.DisplayNames !== 'function') return name;
  if (countryCache.has(name)) return countryCache.get(name);
  if (!englishRegions) {
    englishRegions = new Map();
    const names = new Intl.DisplayNames(['en'], {type: 'region'});
    persianRegions = new Intl.DisplayNames(['fa'], {type: 'region'});
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b), label = names.of(code);
      if (label && label !== code) englishRegions.set(label.toLowerCase(), code);
    }
  }
  const code = alias || englishRegions.get(normalized);
  const translated = code ? (persianCountryNames[code] || persianRegions.of(code)) : name;
  countryCache.set(name, translated);
  return translated;
}

function paintStatus() {
  const values = {...notice.values};
  if (typeof values.count === 'number') values.count = UI.number(values.count);
  if (values.updated) values.updated = new Date(values.updated * 1000).toLocaleString(UI.language === 'fa' ? 'fa-IR' : 'en-US');
  $('status').textContent = UI.t(notice.key, values) + (notice.partial ? ' · ' + UI.t('status.partial') : '');
  $('status').classList.toggle('error', notice.error);
}
function status(key, values = {}, error = false, partial = false) {
  notice = {key, values, error, partial}; paintStatus();
}
function problem(key, values = {}) { const error = new Error(key); error.uiKey = key; error.values = values; return error; }
function showError(error) { status(error.uiKey || 'status.network', error.values || {}, true); }
function filtered() {
  const query = $('search').value.trim().toLowerCase(), type = $('type').value;
  return servers.filter(server => {
    if (type !== 'all' && server.type !== type) return false;
    if (!query) return true;
    const country = server.country.trim();
    const displayName = countryName(country) || UI.t('catalog.unknownCountry');
    return [country, displayName, server.city, server.location, server.host].join(' ').toLowerCase().includes(query);
  });
}
function cell(row, text, cls) {
  const element = document.createElement('td'); element.textContent = text;
  if (cls) element.className = cls; row.append(element); return element;
}
function exportButton(text, action) {
  const element = document.createElement('button'); element.type = 'button'; element.textContent = text;
  element.dataset.exportAction = '1'; element.addEventListener('click', action); return element;
}
function syncCheckbox(checkbox, ids) {
  const count = ids.filter(id => selected.has(id)).length;
  checkbox.checked = count > 0 && count === ids.length;
  checkbox.indeterminate = count > 0 && count < ids.length;
}
function selectEndpoints(ids, checked) {
  for (const id of ids) {
    if (checked) selected.add(id);
    else selected.delete(id);
  }
  updateSelection();
}
function bindSelection(checkbox, ids) {
  checkbox.type = 'checkbox';
  checkbox.addEventListener('change', () => selectEndpoints(ids, checkbox.checked));
  catalogChecks.push({checkbox, ids});
}
function updateSelection() {
  const active = accounts.has($('accountsSelect').value);
  const selectAll = $('selectAll');
  syncCheckbox(selectAll, visibleServers.map(server => server.id));
  selectAll.disabled = visibleServers.length === 0;
  for (const {checkbox, ids} of catalogChecks) syncCheckbox(checkbox, ids);
  $('selectedCount').textContent = UI.number(selected.size);
  $('selectionHint').textContent = UI.t('selection.count', {count: UI.number(selected.size)});
  $('downloadSelected').disabled = !active || !selected.size || busy;
  $('downloadAll').disabled = !active || !visibleServers.length || busy;
  $('downloadSocksPreview').disabled = !active || busy;
  $('removeAccount').disabled = !active;
  document.querySelectorAll('[data-export-action]').forEach(button => { button.disabled = !active || busy; });
}
function updateStats() {
  if (!catalogMeta) return;
  $('total').textContent = UI.number(servers.length);
  const countryKeys = servers.map(server => server.country.trim().toLowerCase()).filter(Boolean);
  $('countries').textContent = UI.number(new Set(countryKeys).size);
  $('staticCount').textContent = UI.number(servers.filter(server => server.type === 'static').length);
}
function renderServer(tbody, server) {
  const row = tbody.insertRow();
  const checkbox = document.createElement('input');
  const city = server.city || server.location;
  const type = UI.t(server.type === 'static' ? 'catalog.static' : 'catalog.standard');
  checkbox.dataset.selectServer = '';
  checkbox.value = server.id;
  checkbox.setAttribute('aria-label', UI.t('table.select', {location: server.location, type}));
  bindSelection(checkbox, [server.id]);
  cell(row, '').append(checkbox);

  const location = cell(row, city);
  if (server.location && server.location !== city) {
    const detail = document.createElement('small');
    detail.textContent = server.location;
    location.append(detail);
  }
  cell(row, `${server.host}:${server.port}`, 'host').dir = 'ltr';
  cell(row, type, 'type');
  cell(row, server.load == null ? '—' : UI.number(server.load) + (UI.language === 'fa' ? '٪' : '%'));
  const actions = cell(row, '');
  const format = $('format').value;
  actions.append(exportButton(UI.t('table.view'), () => doExport([server.id], true)),
    exportButton('↓ .' + (format === 'socks5' ? 'zip' : format), () => doExport([server.id])));
}
function renderCountry(country, searching) {
  const details = document.createElement('details');
  details.className = 'country-group';
  details.dataset.countryGroup = country.key;
  details.open = searching ? !closedSearchCountries.has(country.key) : openCountries.has(country.key);
  const summary = document.createElement('summary');
  const name = document.createElement('span');
  name.className = 'country-name';
  name.textContent = country.name;
  const count = document.createElement('span');
  count.dataset.countryCount = '';
  const countText = country.servers.length === 1 ? 'catalog.countryCountSingle' : 'catalog.countryCount';
  count.textContent = UI.t(countText, {count: UI.number(country.servers.length)});
  summary.append(name, count);
  details.append(summary);
  summary.addEventListener('click', event => {
    event.preventDefault();
    details.open = !details.open;
    const saved = searching ? closedSearchCountries : openCountries;
    const remember = searching ? !details.open : details.open;
    if (remember) saved.add(country.key);
    else saved.delete(country.key);
  });

  const countryLabel = document.createElement('label');
  countryLabel.className = 'catalog-check country-check';
  const checkbox = document.createElement('input');
  checkbox.dataset.selectCountry = '';
  checkbox.setAttribute('aria-label', UI.t('catalog.selectCountry', {country: country.name}));
  bindSelection(checkbox, country.servers.map(server => server.id));
  countryLabel.append(checkbox, UI.t('catalog.selectCountryResults'));
  details.append(countryLabel);

  const scroller = document.createElement('div');
  scroller.className = 'country-table-scroll';
  const table = document.createElement('table');
  table.setAttribute('aria-label', country.name);
  const headers = table.createTHead().insertRow();
  for (const key of ['table.selection', 'table.location', 'table.endpoint', 'table.type', 'table.load', 'table.actions']) {
    const header = document.createElement('th');
    header.scope = 'col';
    header.textContent = UI.t(key);
    headers.append(header);
  }
  const tbody = table.createTBody();
  for (const server of country.servers) renderServer(tbody, server);
  scroller.append(table);
  details.append(scroller);
  return details;
}
function render() {
  visibleServers = filtered();
  catalogChecks = [];
  $('results').textContent = UI.t('catalog.results', {count: UI.number(visibleServers.length)});
  const countries = new Map();
  for (const server of visibleServers) {
    const country = server.country.trim();
    const key = country.toLowerCase();
    if (!countries.has(key)) {
      countries.set(key, {key, name: countryName(country) || UI.t('catalog.unknownCountry'), servers: []});
    }
    countries.get(key).servers.push(server);
  }
  const container = $('rows');
  container.replaceChildren();
  const searching = Boolean($('search').value.trim());
  const ordered = [...countries.values()].sort((a, b) => a.name.localeCompare(b.name, UI.language));
  for (const country of ordered) container.append(renderCountry(country, searching));
  if (!ordered.length) {
    const empty = document.createElement('p');
    empty.className = 'catalog-empty';
    empty.textContent = UI.t('table.empty');
    container.append(empty);
  }
  updateSelection();
}
async function apiFetch(url, options = {}) {
  const response = await fetch(url, {credentials: 'same-origin', ...options});
  if (response.status === 401) {
    clearSessionKeys();
    window.location.replace('/login'); throw problem('status.expired');
  }
  return response;
}
async function refresh(force = false) {
  $('refresh').disabled = true; status('status.loading');
  try {
    const response = await apiFetch('/api/servers?refresh=' + force);
    if (!response.ok) throw problem('status.providerError', {code: response.status});
    const data = await response.json(); servers = data.rows; catalogMeta = data;
    const known = new Set(servers.map(server => server.id)); selected = new Set([...selected].filter(id => known.has(id)));
    updateStats(); status('status.loaded', {count: servers.length, updated: data.updated}, data.errors.length > 0, data.errors.length > 0); render();
  } catch (error) { showError(error); }
  finally { $('refresh').disabled = false; }
}
function refreshAccounts(active = '') {
  const selector = $('accountsSelect');
  selector.replaceChildren();
  for (const [id, account] of accounts) {
    const name = account.name || UI.t('accounts.defaultName', {number: UI.number(Number(id))});
    selector.add(new Option(name, id));
  }
  if (!accounts.size) selector.add(new Option(UI.t('accounts.none'), ''));
  selector.value = accounts.has(active) ? active : selector.lastElementChild.value;
  updateSelection();
}

function parsePrivateKey(input) {
  const text = input.trim();
  const assignment = /^PrivateKey\s*=\s*([^\s#]+)\s*(?:#.*)?$/i;
  let key = assignment.exec(text)?.[1] || text;
  if (/[\r\n]/.test(text)) {
    let section = '';
    const candidates = [];
    for (const line of text.split(/\r\n?|\n/)) {
      const setting = line.split('#', 1)[0].trim();
      const header = /^\[([^\]]+)\]$/.exec(setting);
      if (header) section = header[1].trim().toLowerCase();
      if (section === 'interface' && /^PrivateKey\s*=/i.test(setting)) {
        candidates.push(assignment.exec(setting)?.[1]);
      }
    }
    if (candidates.length !== 1) return null;
    key = candidates[0];
  }
  if (!key || !/^[A-Za-z0-9+/]{43}=$/.test(key)) return null;
  const decoded = atob(key);
  if (decoded.length !== 32 || !/[^\x00]/.test(decoded) || btoa(decoded) !== key) return null;
  return key;
}

function deleteSavedKeys() {
  try {
    sessionStorage.removeItem(UI.rememberedKeysStorageKey);
    return true;
  } catch {
    return false;
  }
}

function restoreSavedKeys() {
  $('rememberKeys').checked = false;
  let saved;
  try {
    const raw = sessionStorage.getItem(UI.rememberedKeysStorageKey);
    if (raw === null) return '';
    saved = JSON.parse(raw);
  } catch {
    deleteSavedKeys();
    return '';
  }
  if (!Array.isArray(saved?.keys)) {
    deleteSavedKeys();
    return '';
  }
  for (const entry of saved.keys) {
    const id = entry?.id;
    if (!Number.isSafeInteger(id) || id < 1 || typeof entry.name !== 'string'
        || typeof entry.key !== 'string' || parsePrivateKey(entry.key) !== entry.key) continue;
    accounts.set(String(id), {name: entry.name.slice(0, 60), key: entry.key});
    keySequence = Math.max(keySequence, id);
  }
  $('rememberKeys').checked = true;
  return typeof saved.active === 'string' ? saved.active : '';
}

function saveRememberedKeys() {
  const control = $('rememberKeys');
  if (!control.checked) return true;
  const keys = [...accounts].map(([id, account]) => ({id: Number(id), ...account}));
  try {
    sessionStorage.setItem(UI.rememberedKeysStorageKey, JSON.stringify({
      keys, active: $('accountsSelect').value,
    }));
    return true;
  } catch {
    control.checked = false;
    const deleted = deleteSavedKeys();
    showKeyNotice(deleted ? 'accounts.storageUnavailable' : 'accounts.storageClearFailed', true);
    return false;
  }
}

function clearSessionKeys() {
  accounts.clear();
  socksPassword = '';
  $('rememberKeys').checked = false;
  deleteSavedKeys();
  $('privateKey').value = '';
  setPreviewText('');
  refreshAccounts();
}

function paintKeyNotice() {
  const message = $('keyFeedback');
  message.textContent = keyNotice ? UI.t(keyNotice.key) : '';
  message.classList.toggle('error', Boolean(keyNotice?.error));
  if (['accounts.invalidKey', 'accounts.missingKey'].includes(keyNotice?.key)) $('privateKey').setAttribute('aria-invalid', 'true');
  else $('privateKey').removeAttribute('aria-invalid');
}

function showKeyNotice(key, error = false) {
  keyNotice = key ? {key, error} : null;
  paintKeyNotice();
}

$('privateKey').addEventListener('input', () => showKeyNotice(null));
$('privateKey').addEventListener('paste', event => {
  const text = event.clipboardData?.getData('text/plain');
  if (!text) return;
  const key = parsePrivateKey(text);
  if (!key && !/[\r\n]|\bPrivateKey\s*=/i.test(text)) return;
  event.preventDefault();
  $('privateKey').value = key || '';
  showKeyNotice(key ? null : 'accounts.invalidKey', !key);
});

$('accountForm').addEventListener('submit', event => {
  event.preventDefault();
  const input = $('privateKey'), key = parsePrivateKey(input.value);
  if (!key) {
    showKeyNotice(input.value.trim() ? 'accounts.invalidKey' : 'accounts.missingKey', true);
    input.focus();
    return;
  }
  const id = String(++keySequence);
  accounts.set(id, {name: $('accountName').value.trim(), key});
  event.currentTarget.reset();
  refreshAccounts(id);
  if (saveRememberedKeys()) showKeyNotice('accounts.keyAdded');
});
$('accountsSelect').addEventListener('change', () => {
  showKeyNotice(null);
  updateSelection();
  saveRememberedKeys();
});
$('removeAccount').addEventListener('click', () => {
  accounts.delete($('accountsSelect').value);
  refreshAccounts();
  if (saveRememberedKeys()) showKeyNotice('accounts.keyRemoved');
});
$('rememberKeys').addEventListener('change', event => {
  if (event.target.checked) {
    if (saveRememberedKeys()) showKeyNotice('accounts.remembered');
  } else if (deleteSavedKeys()) {
    showKeyNotice('accounts.forgotten');
  } else {
    showKeyNotice('accounts.storageClearFailed', true);
  }
});
$('search').addEventListener('input', () => {
  closedSearchCountries.clear();
  render();
});
$('type').addEventListener('change', render);
$('format').addEventListener('change', () => {
  displaySocksOptions();
  render();
});
$('selectAll').addEventListener('change', () => selectEndpoints(visibleServers.map(server => server.id), $('selectAll').checked));
$('refresh').addEventListener('click', () => refresh(true));

function paintSocksNotice() {
  $('socksFeedback').textContent = socksNotice ? UI.t(socksNotice) : '';
  for (const [id, key] of [['socksBind', 'socks.invalidBind'], ['socksPort', 'socks.invalidPort']]) {
    if (socksNotice === key) $(id).setAttribute('aria-invalid', 'true');
    else $(id).removeAttribute('aria-invalid');
  }
}

function displaySocksOptions() {
  $('socksOptions').hidden = $('format').value !== 'socks5';
  socksNotice = '';
  paintSocksNotice();
}

for (const id of ['socksBind', 'socksPort']) {
  $(id).addEventListener('input', () => {
    socksNotice = '';
    paintSocksNotice();
  });
}

function socksOptions(ids, preview) {
  const bind = $('socksBind').value.trim();
  if (!bind) throw problem('socks.invalidBind');
  const port = Number($('socksPort').value);
  if (!Number.isInteger(port) || port < 1024 || port + ids.length - 1 > 65535) {
    throw problem('socks.invalidPort');
  }
  if (!socksPassword) {
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    socksPassword = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  return {bind, port, password: socksPassword, preview};
}

async function doExport(ids, preview = false, socksOverride = null) {
  if (busy) return;
  const account = accounts.get($('accountsSelect').value);
  if (!account) { status('status.needKey', {}, true); return; }
  if (!ids.length) return;
  const format = socksOverride ? 'socks5' : $('format').value;
  busy = true; updateSelection();
  try {
    const body = {private_key: account.key, ids, format};
    if (format === 'socks5') {
      socksNotice = '';
      paintSocksNotice();
      body.socks = socksOverride || socksOptions(ids, preview);
    }
    const response = await apiFetch('/api/export', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'},
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      if (response.status === 400) {
        if (format === 'socks5') {
          const {detail} = await response.json();
          if (Object.hasOwn(socksErrors, detail)) throw problem(socksErrors[detail]);
        }
        throw problem('status.keyInvalid');
      }
      if (response.status === 404) throw problem('status.unknownServer');
      throw problem('status.exportFailed', {code: response.status});
    }
    if (preview) {
      const deployment = format === 'socks5' ? {ids, options: {...body.socks, preview: false}} : null;
      setPreviewText(await response.text(), deployment);
      $('preview').showModal();
    }
    else {
      const blob = await response.blob(), url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'surfpanel-download';
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    if (!preview || format !== 'socks5') {
      status(format === 'socks5' ? 'socks.exported' : 'status.exported', {count: ids.length});
    }
  } catch (error) {
    if (error.uiKey?.startsWith('socks.')) {
      socksNotice = error.uiKey;
      paintSocksNotice();
      if (socksNotice === 'socks.invalidBind') $('socksBind').focus();
      if (socksNotice === 'socks.invalidPort') $('socksPort').focus();
    } else {
      showError(error);
    }
  }
  finally { busy = false; updateSelection(); }
}
$('downloadSelected').addEventListener('click', () => doExport([...selected]));
$('downloadAll').addEventListener('click', () => doExport(visibleServers.map(server => server.id)));
$('downloadSocksPreview').addEventListener('click', () => {
  if (socksPreview) doExport(socksPreview.ids, false, socksPreview.options);
});
$('closePreview').addEventListener('click', () => $('preview').close());
$('preview').addEventListener('close', () => {
  if (!$('preview').open) setPreviewText('');
});

function paintCopyFeedback() {
  const message = $('previewCopyStatus');
  const key = copyFeedback === 'preview.copied' && socksPreview ? 'socks.copied' : copyFeedback;
  message.textContent = key ? UI.t(key) : '';
  message.classList.toggle('manual-copy', copyFeedback === 'preview.manualCopy');
}

function paintPreviewMode() {
  $('previewTitle').textContent = UI.t(socksPreview ? 'socks.previewTitle' : 'preview.heading');
  $('previewText').setAttribute('aria-label', UI.t(socksPreview ? 'socks.address' : 'preview.text'));
  $('copyPreview').textContent = UI.t(socksPreview ? 'socks.copy' : 'preview.copy');
  $('socksPreviewHelp').hidden = !socksPreview;
  $('downloadSocksPreview').hidden = !socksPreview;
}

function setPreviewText(text, deployment = null) {
  socksPreview = deployment;
  const field = $('previewText');
  field.value = text;
  field.rows = socksPreview ? 3 : Math.min(24, Math.max(8, text.split('\n').length));
  field.setSelectionRange(0, 0);
  field.scrollTop = 0;
  copyAttempt++;
  copyFeedback = '';
  paintPreviewMode();
  paintCopyFeedback();
}

$('copyPreview').addEventListener('click', async () => {
  const field = $('previewText');
  const text = field.value;
  if (!text) return;
  const attempt = ++copyAttempt;
  copyFeedback = '';
  paintCopyFeedback();

  try {
    if (typeof navigator.clipboard?.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      if (attempt === copyAttempt && $('preview').open) {
        copyFeedback = 'preview.copied';
        paintCopyFeedback();
      }
      return;
    }
  } catch {
    // If the browser denies the Clipboard API, try copying the field selection.
  }

  if (attempt !== copyAttempt || !$('preview').open) return;
  field.focus({preventScroll: true});
  field.setSelectionRange(0, text.length);
  let copied = false;
  try {
    // On plain HTTP the Clipboard API is often unavailable. This runs in the click handler.
    copied = document.execCommand?.('copy') === true;
  } catch {
    // Keep the full selection ready for the browser's Copy action.
  }
  if (copied) $('copyPreview').focus({preventScroll: true});
  copyFeedback = copied ? 'preview.copied' : 'preview.manualCopy';
  paintCopyFeedback();
});
$('logout').addEventListener('click', async () => {
  $('logout').disabled = true;
  try {
    const response = await fetch('/auth/logout', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'}, body: '{}'});
    if (!response.ok) throw problem('status.logoutFailed');
    selected.clear();
    clearSessionKeys();
    window.location.replace('/login');
  } catch (error) { showError(error); $('logout').disabled = false; }
});
document.addEventListener('surfpanel:preferences', () => {
  const active = $('accountsSelect').value; refreshAccounts(active); updateStats(); render(); paintStatus();
  paintKeyNotice();
  paintSocksNotice();
  paintPreviewMode();
  paintCopyFeedback();
});
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
refreshAccounts(restoreSavedKeys());
saveRememberedKeys();
displaySocksOptions();
render();
refresh();
