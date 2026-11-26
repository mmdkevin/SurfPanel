import base64, binascii, hashlib, hmac, io, json, os, re, socket, threading, time, zipfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
from fastapi import FastAPI, Depends, HTTPException, Request as Incoming
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, SecretStr

ROOT = Path(__file__).resolve().parent
USER = os.getenv('PANEL_USER', 'admin')
PASSWORD = os.getenv('PANEL_PASSWORD', '')
if len(PASSWORD) < 16:
    raise RuntimeError('Set PANEL_PASSWORD to a strong password of at least 16 characters.')
API = 'https://api.surfshark.com/v4/server/clusters/'
ADDRESS = '10.14.0.2/16'
DNS = ['162.252.172.57', '149.154.159.92']
app = FastAPI(title='SurfPanel', version='1.0.0', docs_url=None, redoc_url=None, openapi_url=None)
security = HTTPBasic()

def authenticate(c: HTTPBasicCredentials = Depends(security)):
    u = hmac.compare_digest(c.username.encode(), USER.encode())
    p = hmac.compare_digest(c.password.encode(), PASSWORD.encode())
    if not (u and p):
        raise HTTPException(401, 'Invalid login', headers={'WWW-Authenticate': 'Basic realm="SurfPanel"'})

def csrf(request: Incoming):
    if request.headers.get('X-SurfPanel') != '1':
        raise HTTPException(403, 'X-SurfPanel: 1 required')

@app.middleware('http')
async def headers(request, call_next):
    if request.method in ('POST','PUT','PATCH'):
        try:
            n = int(request.headers.get('content-length', '-1'))
        except ValueError:
            n = -1
        if n < 0 or n > 131072:
            return JSONResponse({'detail':'Request length missing or too large'}, status_code=413)
    response = await call_next(request)
    response.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
    return response

@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    # Do not echo request fields (may contain secrets).
    return JSONResponse({'detail':'Invalid request fields'}, status_code=422)

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def valid_key(value):
    if not isinstance(value, str) or len(value) != 44:
        return False
    try:
        raw = base64.b64decode(value, validate=True)
        return len(raw) == 32 and any(raw) and base64.b64encode(raw).decode() == value
    except (ValueError, binascii.Error):
        return False

def normalize(items, kind):
    if not isinstance(items, list):
        raise ValueError('Unexpected provider response')
    rows = {}
    for x in items:
        if not isinstance(x, dict): continue
        host = str(x.get('connectionName') or '').lower().rstrip('.')
        key = x.get('pubKey')
        if not re.fullmatch(r'[a-z0-9][a-z0-9.-]{0,240}\.surfshark\.com', host) or not valid_key(key): continue
        loc = str(x.get('location') or host)[:150]
        country = str(x.get('country') or x.get('countryName') or '')[:100]
        city = str(x.get('city') or loc)[:100]
        load = x.get('load')
        if not isinstance(load, (int,float)) or isinstance(load,bool) or not 0 <= load <= 100: load = None
        sid = hashlib.sha256(f'{kind}|{host}|{key}'.encode()).hexdigest()[:24]
        rows[sid] = {'id':sid,'host':host,'public_key':key,'location':loc,'country':country,'city':city,'type':kind,'load':load,'port':51820}
    return list(rows.values())

def fetch_kind(kind):
    opener = build_opener(ProxyHandler({}), NoRedirect())
    req = Request(API + kind, headers={'Accept':'application/json','User-Agent':'SurfPanel/1.0'})
    with opener.open(req, timeout=12) as response:
        raw = response.read(8_000_001)
    if len(raw) > 8_000_000: raise ValueError('Response too large')
    rows = normalize(json.loads(raw), kind)
    if not rows: raise ValueError('No valid WireGuard clusters')
    return rows

CACHE = {'rows':[], 'errors':[], 'updated':0}
LOCK = threading.Lock()

def catalog(refresh=False):
    with LOCK:
        if CACHE['rows'] and not refresh and time.time()-CACHE['updated'] < 300:
            return dict(CACHE)
        rows, errors = [], []
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = {k:pool.submit(fetch_kind,k) for k in ('generic','static')}
            for k, f in futures.items():
                try: rows.extend(f.result())
                except Exception: errors.append(k + ': unavailable or unexpected response')
        if not rows:
            if CACHE['rows']:
                return {**CACHE,'errors':errors+['Showing cached data; refresh failed.']}
            raise HTTPException(502,'Surfshark catalog unavailable; retry later')
        CACHE.update(rows=sorted(rows,key=lambda s:(s['country'],s['location'],s['host'])),errors=errors,updated=int(time.time()))
        return dict(CACHE)

class Export(BaseModel):
    private_key: SecretStr
    ids: list[str] = Field(min_length=1,max_length=1500)
    format: str = 'conf'


def make_conf(s, key):
    return f'[Interface]\nPrivateKey = {key}\nAddress = {ADDRESS}\nDNS = {", ".join(DNS)}\n\n[Peer]\nPublicKey = {s["public_key"]}\nAllowedIPs = 0.0.0.0/0\nEndpoint = {s["host"]}:51820\nPersistentKeepalive = 25\n'

def make_xray(s,key):
    return {'tag':'surfshark-'+s['id'],'protocol':'wireguard','settings':{'secretKey':key,'address':[ADDRESS],'peers':[{'publicKey':s['public_key'],'endpoint':s['host']+':51820','allowedIPs':['0.0.0.0/0'],'keepAlive':25}],'mtu':1420}}

def filename(s,fmt):
    name = re.sub(r'[^a-z0-9-]','-',s['host'].split('.')[0])[:80]
    return f'{name}-{s["type"]}-{s["id"][:8]}.{fmt}'

@app.get('/', dependencies=[Depends(authenticate)], include_in_schema=False)
def home(): return FileResponse(ROOT/'static/index.html')

@app.get('/assets/{name}', dependencies=[Depends(authenticate)], include_in_schema=False)
def asset(name:str):
    if name not in ('app.js','style.css'): raise HTTPException(404)
    return FileResponse(ROOT/'static'/name)

@app.get('/api/servers', dependencies=[Depends(authenticate)])
def servers(refresh:bool=False): return catalog(refresh)

@app.get('/api/schema', dependencies=[Depends(authenticate)], include_in_schema=False)
def schema(): return app.openapi()

@app.post('/api/export', dependencies=[Depends(authenticate), Depends(csrf)])
def export(body:Export):
    key=body.private_key.get_secret_value().strip()
    if not valid_key(key): raise HTTPException(400,'Invalid WireGuard private key (32-byte Base64)')
    if body.format not in ('conf','json'): raise HTTPException(400,'Format must be conf or json')
    lookup={s['id']:s for s in catalog()['rows']}
    ids=list(dict.fromkeys(body.ids))
    if any(i not in lookup for i in ids): raise HTTPException(404,'Unknown cluster; refresh server list')
    entries=[]
    for i in ids:
        s=lookup[i]
        data=make_conf(s,key) if body.format=='conf' else json.dumps(make_xray(s,key),indent=2)+'\n'
        entries.append((filename(s,body.format),data))
    if len(entries)==1:
        name,data=entries[0]
        return Response(data,media_type='application/octet-stream',headers={'Content-Disposition':f'attachment; filename="{name}"'})
    buffer=io.BytesIO()
    with zipfile.ZipFile(buffer,'w',zipfile.ZIP_DEFLATED) as z:
        for name,data in entries: z.writestr(name,data)
    return Response(buffer.getvalue(),media_type='application/zip',headers={'Content-Disposition':'attachment; filename="surfpanel-configs.zip"'})
