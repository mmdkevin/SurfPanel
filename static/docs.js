'use strict';
const UI = window.SurfUI;
const base = window.location.origin;
document.getElementById('baseUrl').textContent = base;
const command = lines => lines.join(' ' + String.fromCharCode(92, 10));
document.getElementById('serversExample').textContent = command([
  'curl --user YOUR_PANEL_USERNAME',
  `  '${base}/api/servers?refresh=false'`,
]);
document.getElementById('exportExample').textContent = command([
  'curl --user YOUR_PANEL_USERNAME',
  "  --header 'Content-Type: application/json'",
  "  --header 'X-SurfPanel: 1'",
  '  --data-binary @request.json',
  '  --output surfpanel-export',
  `  '${base}/api/export'`,
]);
document.getElementById('healthExample').textContent = command([
  'curl --user YOUR_PANEL_USERNAME',
  `  '${base}/api/health'`,
]);
let copied = null, reset = null, manualCopy = false;
function paintCopy() {
  document.querySelectorAll('[data-copy-for]').forEach(button => {
    button.textContent = UI.t(button === copied ? 'docs.copied' : 'docs.copy');
  });
  const status = document.getElementById('copyStatus');
  status.hidden = !manualCopy;
  status.textContent = manualCopy ? UI.t('docs.selectCopy') : '';
}
document.querySelectorAll('[data-copy-for]').forEach(button => {
  button.addEventListener('click', async () => {
    const block = document.getElementById(button.dataset.copyFor);
    try {
      await navigator.clipboard.writeText(block.textContent);
      copied = button; manualCopy = false; clearTimeout(reset);
      reset = setTimeout(() => { copied = null; paintCopy(); }, 1800);
    } catch {
      const range = document.createRange(); range.selectNodeContents(block);
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      copied = null; manualCopy = true;
    }
    paintCopy();
  });
});
document.addEventListener('surfpanel:preferences', paintCopy);
