'use strict';
const $=id=>document.getElementById(id);
let servers=[], selected=new Set(), accounts=new Map(), busy=false;
const status=(message,error=false)=>{$('status').textContent=message;$('status').classList.toggle('error',error)};
function filtered(){const q=$('search').value.trim().toLowerCase(),t=$('type').value;return servers.filter(s=>(t==='all'||s.type===t)&&[s.country,s.city,s.location,s.host].join(' ').toLowerCase().includes(q))}
function cell(tr,text,cls){const e=document.createElement('td');e.textContent=text;if(cls)e.className=cls;tr.append(e);return e}
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.type='button';b.addEventListener('click',fn);return b}
function updateSelection(){const f=filtered();$('selectedCount').textContent=selected.size;$('selectAll').checked=f.length>0&&f.every(s=>selected.has(s.id));$('selectAll').indeterminate=!$('selectAll').checked&&f.some(s=>selected.has(s.id));$('selectionHint').textContent=`${selected.size} selected across all filters`;const active=accounts.has($('accountsSelect').value);$('downloadSelected').disabled=!active||!selected.size||busy;$('downloadAll').disabled=!active||!f.length||busy;$('removeAccount').disabled=!active;}
function render(){const f=filtered();$('results').textContent=`${f.length} results`;$('rows').replaceChildren();for(const s of f){const tr=document.createElement('tr'),c=cell(tr,'');const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(s.id);cb.setAttribute('aria-label',`Select ${s.location}`);cb.addEventListener('change',()=>{if(cb.checked)selected.add(s.id);else selected.delete(s.id);updateSelection()});c.append(cb);const loc=cell(tr,s.location);const sub=document.createElement('small');sub.textContent=[s.country,s.city].filter(Boolean).join(' · ');loc.append(sub);cell(tr,`${s.host}:${s.port}`,'host');cell(tr,s.type==='static'?'Static IP':'Standard','type');cell(tr,s.load==null?'—':`${s.load}%`);const act=cell(tr,'');act.append(button('View',()=>doExport([s.id],true)),button('↓ .'+$('format').value,()=>doExport([s.id],false)));$('rows').append(tr)}if(!f.length){const tr=document.createElement('tr');const td=cell(tr,'No matching clusters. Refresh or change filters.');td.colSpan=6;$('rows').append(tr)}updateSelection()}
async function refresh(force=false){$('refresh').disabled=true;status('Fetching server clusters…');try{const res=await apiFetch('/api/servers?refresh='+force);if(!res.ok)throw Error('Provider catalog unavailable (HTTP '+res.status+').');const data=await res.json();servers=data.rows;const known=new Set(servers.map(s=>s.id));selected=new Set([...selected].filter(id=>known.has(id)));$('total').textContent=servers.length;$('countries').textContent=new Set(servers.map(s=>s.country).filter(Boolean)).size;$('staticCount').textContent=servers.filter(s=>s.type==='static').length;status(`${servers.length} clusters · Updated ${new Date(data.updated*1000).toLocaleString()}${data.errors.length?' · '+data.errors.join('; '):''}`,data.errors.length>0);render()}catch(e){status(e.message,true)}finally{$('refresh').disabled=false}}
function refreshAccounts(active=''){const sel=$('accountsSelect');sel.replaceChildren(new Option('No account selected',''));for(const [id,a] of accounts)sel.add(new Option(a.name,id));sel.value=active;updateSelection()}
$('accountForm').addEventListener('submit',e=>{e.preventDefault();const key=$('privateKey').value.trim(),name=$('accountName').value.trim();try{if(!/^[A-Za-z0-9+/]{43}=$/.test(key)||atob(key).length!==32||!Array.from(atob(key)).some(c=>c.charCodeAt(0))||btoa(atob(key))!==key||!name)throw Error();}catch{status('Enter a valid WireGuard private key and account label.',true);return}const id=String(Date.now())+Math.random();accounts.set(id,{name,key});$('privateKey').value='';$('accountName').value='';refreshAccounts(id);status('Key added to this tab. Registration with Surfshark is not verified.')});
$('accountsSelect').addEventListener('change',updateSelection);$('removeAccount').addEventListener('click',()=>{accounts.delete($('accountsSelect').value);refreshAccounts();status('Key removed from account list.')});
$('search').addEventListener('input',render);$('type').addEventListener('change',render);$('format').addEventListener('change',render);$('selectAll').addEventListener('change',()=>{for(const s of filtered()){if($('selectAll').checked)selected.add(s.id);else selected.delete(s.id)}render()});$('refresh').addEventListener('click',()=>refresh(true));
async function doExport(ids,preview=false){if(busy)return;const a=accounts.get($('accountsSelect').value);if(!a){status('Add and select a registered private key first.',true);return}if(!ids.length)return;busy=true;updateSelection();try{const res=await apiFetch('/api/export',{method:'POST',headers:{'Content-Type':'application/json','X-SurfPanel':'1'},body:JSON.stringify({private_key:a.key,ids,format:$('format').value})});if(!res.ok){let d;try{d=await res.json()}catch{}throw Error(d?.detail||`Export failed (HTTP ${res.status})`)}if(preview){$('previewText').textContent=await res.text();$('preview').showModal()}else{const blob=await res.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=/filename="([^"]+)"/.exec(res.headers.get('Content-Disposition')||'')?.[1]||'surfpanel-download';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}status(`Export prepared for ${ids.length} cluster(s).`)}catch(e){status(e.message,true)}finally{busy=false;updateSelection()}}
$('downloadSelected').addEventListener('click',()=>doExport([...selected]));$('downloadAll').addEventListener('click',()=>doExport(filtered().map(s=>s.id)));$('closePreview').addEventListener('click',()=>$('preview').close());$('preview').addEventListener('close',()=>{$('previewText').textContent=''});$('copyPreview').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('previewText').textContent);$('copyPreview').textContent='Copied';setTimeout(()=>$('copyPreview').textContent='Copy configuration',1500)}catch{status('Clipboard unavailable; select and copy text manually.',true)}});refreshAccounts();render();refresh();

async function apiFetch(url, options = {}) {
  const response = await fetch(url, {credentials: 'same-origin', ...options});
  if (response.status === 401) {
    accounts.clear();
    $('privateKey').value = '';
    $('previewText').textContent = '';
    window.location.replace('/login');
    throw Error('Your session expired. Please sign in again.');
  }
  return response;
}
$('logout').addEventListener('click', async () => {
  $('logout').disabled = true;
  try {
    const response = await fetch('/auth/logout', {
      method: 'POST', credentials: 'same-origin',
      headers: {'Content-Type': 'application/json', 'X-SurfPanel': '1'}, body: '{}',
    });
    if (!response.ok) throw Error('Sign out failed. Please try again.');
    accounts.clear(); selected.clear();
    $('privateKey').value = ''; $('previewText').textContent = '';
    window.location.replace('/login');
  } catch (error) {
    status(error.message, true);
    $('logout').disabled = false;
  }
});
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
