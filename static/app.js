'use strict';
const $ = id => document.getElementById(id);
const UI = window.SurfUI;
let servers = [], selected = new Set(), accounts = new Map(), busy = false;
let catalogMeta = null, copied = false;
let notice = {key: 'status.loading', values: {}, error: false};
const countryCache = new Map();
let englishRegions = null;

function countryName(name) {
  if (UI.language === 'en' || !name || typeof Intl.DisplayNames !== 'function') return name;
  if (countryCache.has(name)) return countryCache.get(name);
  if (!englishRegions) {
    englishRegions = new Map();
    const names = new Intl.DisplayNames(['en'], {type: 'region'});
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b), label = names.of(code);
      if (label && label !== code) englishRegions.set(label.toLowerCase(), code);
    }
    englishRegions.set('turkey', 'TR'); englishRegions.set('czech republic', 'CZ');
  }
  const code = englishRegions.get(name.toLowerCase());
  const translated = code ? new Intl.DisplayNames(['fa'], {type: 'region'}).of(code) : name;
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
  return servers.filter(server => (type === 'all' || server.type === type) &&
    [server.country, countryName(server.country), server.city, server.location, server.host].join(' ').toLowerCase().includes(query));
}
function cell(row, text, cls) {
  const element = document.createElement('td'); element.textContent = text;
  if (cls) element.className = cls; row.append(element); return element;
}
function exportButton(text, action) {
  const element = document.createElement('button'); element.type = 'button'; element.textContent = text;
  element.dataset.exportAction = '1'; element.addEventListener('click', action); return element;
}
function updateSelection() {
  const rows = filtered(), active = accounts.has($('accountsSelect').value);
  $('selectedCount').textContent = UI.number(selected.size);
  $('selectAll').checked = rows.length > 0 && rows.every(server => selected.has(server.id));
  $('selectAll').indeterminate = !$('selectAll').checked && rows.some(server => selected.has(server.id));
  $('selectionHint').textContent = UI.t('selection.count', {count: UI.number(selected.size)});
  $('downloadSelected').disabled = !active || !selected.size || busy;
  $('downloadAll').disabled = !active || !rows.length || busy;
  $('removeAccount').disabled = !active;
  $('keyState').textContent = UI.t(active ? 'catalog.keySelected' : 'catalog.noKey');
  $('keyState').classList.toggle('ready', active);
  document.querySelectorAll('[data-export-action]').forEach(button => { button.disabled = !active || busy; });
}
function updateStats() {
  if (!catalogMeta) return;
  $('total').textContent = UI.number(servers.length);
  $('countries').textContent = UI.number(new Set(servers.map(server => server.country).filter(Boolean)).size);
  $('staticCount').textContent = UI.number(servers.filter(server => server.type === 'static').length);
}
function render() {
  const rows = filtered(); $('results').textContent = UI.t('catalog.results', {count: UI.number(rows.length)});
  $('rows').replaceChildren();
  for (const server of rows) {
    const row = document.createElement('tr'), selection = cell(row, '');
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = selected.has(server.id);
    checkbox.setAttribute('aria-label', UI.t('table.select', {location: server.location}));
    checkbox.addEventListener('change', () => { if (checkbox.checked) selected.add(server.id); else selected.delete(server.id); updateSelection(); });
    selection.append(checkbox);
    const location = cell(row, server.location), sub = document.createElement('small');
    sub.textContent = [countryName(server.country), server.city].filter(Boolean).join(' · '); location.append(sub);
    cell(row, `${server.host}:${server.port}`, 'host').dir = 'ltr';
    cell(row, UI.t(server.type === 'static' ? 'catalog.static' : 'catalog.standard'), 'type');
    cell(row, server.load == null ? '—' : UI.number(server.load) + (UI.language === 'fa' ? '٪' : '%'));
    const actions = cell(row, '');
    actions.append(exportButton(UI.t('table.view'), () => doExport([server.id], true)),
      exportButton('↓ .' + $('format').value, () => doExport([server.id], false)));
    $('rows').append(row);
  }
  if (!rows.length) { const row = document.createElement('tr'); cell(row, UI.t('table.empty')).colSpan = 6; $('rows').append(row); }
  updateSelection();
}
async function apiFetch(url, options = {}) {
  const response = await fetch(url, {credentials: 'same-origin', ...options});
  if (response.status === 401) {
    accounts.clear(); $('privateKey').value = ''; $('previewText').textContent = '';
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
  const selector = $('accountsSelect'); selector.replaceChildren(new Option(UI.t('accounts.none'), ''));
  for (const [id, account] of accounts) selector.add(new Option(account.name, id));
  selector.value = active; updateSelection();
}
$('accountForm').addEventListener('submit', event => {
  event.preventDefault(); const key = $('privateKey').value.trim(), name = $('accountName').value.trim();
  try {
    if (!/^[A-Za-z0-9+/]{43}=$/.test(key) || atob(key).length !== 32 || !Array.from(atob(key)).some(c => c.charCodeAt(0)) || btoa(atob(key)) !== key || !name) throw Error();
  } catch { status('status.invalidKey', {}, true); return; }
  const id = String(Date.now()) + Math.random(); accounts.set(id, {name, key});
  $('privateKey').value = ''; $('accountName').value = ''; refreshAccounts(id); status('status.keyAdded');
});
$('accountsSelect').addEventListener('change', updateSelection);
$('removeAccount').addEventListener('click', () => { accounts.delete($('accountsSelect').value); refreshAccounts(); status('status.keyRemoved'); });
$('search').addEventListener('input', render); $('type').addEventListener('change', render); $('format').addEventListener('change', render);
$('selectAll').addEventListener('change', () => { for (const server of filtered()) { if ($('selectAll').checked) selected.add(server.id); else selected.delete(server.id); } render(); });
$('refresh').addEventListener('click', () => refresh(true));
async function doExport(ids, preview = false) {
  if (busy) return;
  const account = accounts.get($('accountsSelect').value);
  if (!account) { status('status.needKey', {}, true); return; }
  if (!ids.length) return;
  busy = true; updateSelection();
  try {
    const response = await apiFetch('/api/export', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'},
      body: JSON.stringify({private_key: account.key, ids, format: $('format').value}),
    });
    if (!response.ok) {
      if (response.status === 400) throw problem('status.keyInvalid');
      if (response.status === 404) throw problem('status.unknownServer');
      throw problem('status.exportFailed', {code: response.status});
    }
    if (preview) { $('previewText').textContent = await response.text(); $('preview').showModal(); }
    else {
      const blob = await response.blob(), url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') || '')?.[1] || 'surfpanel-download';
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    status('status.exported', {count: ids.length});
  } catch (error) { showError(error); }
  finally { busy = false; updateSelection(); }
}
$('downloadSelected').addEventListener('click', () => doExport([...selected]));
$('downloadAll').addEventListener('click', () => doExport(filtered().map(server => server.id)));
$('closePreview').addEventListener('click', () => $('preview').close());
$('preview').addEventListener('close', () => { $('previewText').textContent = ''; });
$('copyPreview').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('previewText').textContent); copied = true;
    $('copyPreview').textContent = UI.t('preview.copied');
    setTimeout(() => { copied = false; $('copyPreview').textContent = UI.t('preview.copy'); }, 1500);
  } catch { status('status.clipboard', {}, true); }
});
$('logout').addEventListener('click', async () => {
  $('logout').disabled = true;
  try {
    const response = await fetch('/auth/logout', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'}, body: '{}'});
    if (!response.ok) throw problem('status.logoutFailed');
    accounts.clear(); selected.clear(); $('privateKey').value = ''; $('previewText').textContent = ''; window.location.replace('/login');
  } catch (error) { showError(error); $('logout').disabled = false; }
});
document.addEventListener('surfpanel:preferences', () => {
  const active = $('accountsSelect').value; refreshAccounts(active); updateStats(); render(); paintStatus();
  $('copyPreview').textContent = UI.t(copied ? 'preview.copied' : 'preview.copy');
});
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
refreshAccounts(); render(); refresh();
