import base64, binascii, hashlib, hmac, io, json, os, re, secrets, socket, threading, time, zipfile
from collections import OrderedDict
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
from fastapi import FastAPI, Depends, HTTPException, Request as Incoming
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, SecretStr
from socks_bundle import SocksBundleError, SocksOptions, connection_url, make_socks_bundle, resolve_options

ROOT = Path(__file__).resolve().parent
USER = os.getenv('PANEL_USER', 'admin')
PASSWORD = os.getenv('PANEL_PASSWORD', '')
if len(PASSWORD) < 16:
    raise RuntimeError('Set PANEL_PASSWORD to a strong password of at least 16 characters.')
API = 'https://api.surfshark.com/v4/server/clusters/'
ADDRESS = '10.14.0.2/16'
DNS = ['162.252.172.57', '149.154.159.92']
app = FastAPI(title='SurfPanel', version='1.0.0', docs_url=None, redoc_url=None, openapi_url=None)
SESSION_COOKIE = 'surfpanel_session'
SESSION_TTL = 8 * 60 * 60
SESSIONS = OrderedDict()
LOGIN_FAILURES = OrderedDict()
AUTH_LOCK = threading.Lock()


def valid_login(username, password):
    u = hmac.compare_digest(username.encode(), USER.encode())
    p = hmac.compare_digest(password.encode(), PASSWORD.encode())
    return u and p


def session_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def has_session(request):
    token = request.cookies.get(SESSION_COOKIE, '')
    if not token or len(token) > 128:
        return False
    digest = session_digest(token)
    with AUTH_LOCK:
        expires = SESSIONS.get(digest, 0)
        if expires <= time.monotonic():
            SESSIONS.pop(digest, None)
            return False
    return True


def authenticate(request: Incoming):
    if has_session(request):
        return
    # Keep explicit Basic authentication for scripts and health checks. Never
    # send WWW-Authenticate, which would open the browser's native login popup.
    authorization = request.headers.get('authorization', '')
    if authorization.lower().startswith('basic ') and len(authorization) < 2048:
        try:
            username, password = base64.b64decode(authorization[6:], validate=True).decode().split(':', 1)
            if valid_login(username, password):
                return
        except (ValueError, UnicodeError, binascii.Error):
            pass
    raise HTTPException(401, 'Please sign in to SurfPanel')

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
    response.headers.update({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})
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
    socks: SocksOptions | None = None


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: SecretStr


@app.post('/auth/login', dependencies=[Depends(csrf)], include_in_schema=False)
def login(body: Login, request: Incoming):
    client = request.client.host if request.client else 'unknown'
    now = time.monotonic()
    with AUTH_LOCK:
        count, until = LOGIN_FAILURES.get(client, (0, now + 60))
        if until <= now:
            count, until = 0, now + 60
        if count >= 5:
            raise HTTPException(429, 'Too many login attempts', headers={'Retry-After': str(max(1, int(until - now) + 1))})
        if not valid_login(body.username.strip(), body.password.get_secret_value()):
            LOGIN_FAILURES[client] = (count + 1, until)
            LOGIN_FAILURES.move_to_end(client)
            while len(LOGIN_FAILURES) > 1024:
                LOGIN_FAILURES.popitem(last=False)
            raise HTTPException(401, 'Invalid username or password')
        LOGIN_FAILURES.pop(client, None)
        # Replace an existing session on sign-in; never accept a client-chosen ID.
        previous = request.cookies.get(SESSION_COOKIE, '')
        if previous and len(previous) <= 128:
            SESSIONS.pop(session_digest(previous), None)
        for digest, expires in list(SESSIONS.items()):
            if expires <= now:
                SESSIONS.pop(digest, None)
        token = secrets.token_urlsafe(32)
        SESSIONS[session_digest(token)] = now + SESSION_TTL
        while len(SESSIONS) > 128:
            SESSIONS.popitem(last=False)
    response = JSONResponse({'ok': True})
    response.set_cookie(
        SESSION_COOKIE, token, max_age=SESSION_TTL, httponly=True,
        secure=bool(os.getenv('PANEL_DOMAIN')) or request.url.scheme == 'https',
        samesite='strict', path='/',
    )
    return response


@app.post('/auth/logout', dependencies=[Depends(csrf)], include_in_schema=False)
def logout(request: Incoming):
    token = request.cookies.get(SESSION_COOKIE, '')
    if token and len(token) <= 128:
        with AUTH_LOCK:
            SESSIONS.pop(session_digest(token), None)
    response = JSONResponse({'ok': True})
    response.delete_cookie(
        SESSION_COOKIE, path='/', httponly=True, samesite='strict',
        secure=bool(os.getenv('PANEL_DOMAIN')) or request.url.scheme == 'https',
    )
    return response


def make_conf(s, key):
    return f'[Interface]\nPrivateKey = {key}\nAddress = {ADDRESS}\nDNS = {", ".join(DNS)}\n\n[Peer]\nPublicKey = {s["public_key"]}\nAllowedIPs = 0.0.0.0/0\nEndpoint = {s["host"]}:51820\nPersistentKeepalive = 25\n'

def make_xray(s,key):
    return {'tag':'surfshark-'+s['id'],'protocol':'wireguard','settings':{'secretKey':key,'address':[ADDRESS],'peers':[{'publicKey':s['public_key'],'endpoint':s['host']+':51820','allowedIPs':['0.0.0.0/0'],'keepAlive':25}],'mtu':1420}}

def filename(s,fmt):
    name = re.sub(r'[^a-z0-9-]','-',s['host'].split('.')[0])[:80]
    return f'{name}-{s["type"]}-{s["id"][:8]}.{fmt}'

@app.get('/', include_in_schema=False)
def home(request: Incoming):
    if not has_session(request):
        return RedirectResponse('/login', status_code=303)
    return FileResponse(ROOT/'static/index.html')


@app.get('/login', include_in_schema=False)
def login_page(request: Incoming):
    if has_session(request):
        return RedirectResponse('/', status_code=303)
    return FileResponse(ROOT/'static/login.html')


@app.get('/api/docs', include_in_schema=False)
def api_docs(request: Incoming):
    if not has_session(request):
        return RedirectResponse('/login', status_code=303)
    return FileResponse(ROOT/'static/docs.html')

@app.get('/assets/{name}', include_in_schema=False)
def asset(name: str, request: Incoming):
    if name not in ('app.js', 'style.css', 'login.js', 'login.css', 'preferences.js', 'preferences.css', 'docs.js', 'docs.css'): raise HTTPException(404)
    if name in ('app.js', 'style.css', 'docs.js', 'docs.css'):
        authenticate(request)
    return FileResponse(ROOT/'static'/name)


@app.get('/api/health', dependencies=[Depends(authenticate)], include_in_schema=False)
def health():
    # Check UI files as the container user, not just the authentication layer.
    for name in ('index.html', 'app.js', 'style.css', 'login.html', 'login.css', 'login.js', 'preferences.js', 'preferences.css', 'docs.html', 'docs.css', 'docs.js'):
        with (ROOT/'static'/name).open('rb') as asset_file:
            asset_file.read(1)
    return {'app': 'SurfPanel', 'status': 'ok'}

@app.get('/api/servers', dependencies=[Depends(authenticate)])
def servers(refresh:bool=False): return catalog(refresh)

@app.get('/api/schema', dependencies=[Depends(authenticate)], include_in_schema=False)
def schema(): return app.openapi()

@app.post('/api/export', dependencies=[Depends(authenticate), Depends(csrf)])
def export(body:Export):
    key=body.private_key.get_secret_value().strip()
    if not valid_key(key): raise HTTPException(400,'Invalid WireGuard private key (32-byte Base64)')
    if body.format not in ('conf','json','socks5'): raise HTTPException(400,'Format must be conf, json or socks5')
    ids=list(dict.fromkeys(body.ids))
    if body.format == 'socks5':
        try:
            bind, port, password = resolve_options(body.socks, len(ids))
        except SocksBundleError as error:
            raise HTTPException(400, str(error)) from None
    lookup={s['id']:s for s in catalog()['rows']}
    if any(i not in lookup for i in ids): raise HTTPException(404,'Unknown cluster; refresh server list')
    if body.format == 'socks5':
        if body.socks.preview:
            return Response(connection_url(bind, port, password), media_type='text/plain')
        entries = [(lookup[i], make_xray(lookup[i], key)) for i in ids]
        return Response(
            make_socks_bundle(entries, bind, port, password, DNS),
            media_type='application/zip',
            headers={'Content-Disposition': 'attachment; filename="surfpanel-socks5.zip"'},
        )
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
