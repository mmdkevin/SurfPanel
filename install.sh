#!/usr/bin/env bash
# SurfPanel installer for Ubuntu 22.04 / 24.04 LTS (systemd).
set -Eeuo pipefail
umask 077
REPO=https://github.com/mmdkevin/SurfPanel.git
DEST=/opt/SurfPanel
DOMAIN=''
REQUEST_PORT=''
REQUEST_BIND=''
SERVER_IP=''
UPDATE=0
log(){ printf '\n[SurfPanel] %s\n' "$*"; }
die(){ printf '\n[SurfPanel] ERROR: %s\n' "$*" >&2; exit 1; }
trap 'printf "\n[SurfPanel] Failed at line %s. Review the preceding error.\n" "$LINENO" >&2' ERR
usage(){ cat <<'HELP'
Usage: sudo bash install.sh [--domain panel.example.com] [--port 8080] [--server-ip IP] [--local|--public] [--update]
Default: direct HTTP access at the server IP; credentials are displayed at the end.
--domain: add public HTTPS via Caddy (DNS and TCP 80/443 must already be ready).
--port: panel port, chosen automatically on new installs if omitted.
--server-ip: IPv4 address to display if automatic detection is unavailable.
--local: restrict HTTP to SSH forwarding; --public restores direct IP access.
--update: fetch and fast-forward the Git checkout before rebuilding.
HELP
}
while (($#)); do
  case "$1" in
    --domain) [[ $# -ge 2 ]] || die 'Missing domain'; DOMAIN=$2; shift 2;;
    --port) [[ $# -ge 2 ]] || die 'Missing port'; REQUEST_PORT=$2; shift 2;;
    --server-ip) [[ $# -ge 2 ]] || die 'Missing server IP'; SERVER_IP=$2; shift 2;;
    --local) REQUEST_BIND=127.0.0.1; shift;;
    --public) REQUEST_BIND=0.0.0.0; shift;;
    --update) UPDATE=1; shift;;
    -h|--help) usage; exit 0;;
    *) die "Unknown argument: $1";;
  esac
done
if [[ -n $DOMAIN ]]; then
  [[ ${#DOMAIN} -le 253 && $DOMAIN =~ ^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$ ]] || die 'Use a valid public DNS hostname, without https:// or port.'
  DOMAIN=${DOMAIN,,}
fi
if [[ -n $REQUEST_PORT ]]; then
  [[ $REQUEST_PORT =~ ^[0-9]{1,5}$ ]] && ((10#$REQUEST_PORT >= 1024 && 10#$REQUEST_PORT <= 65535)) || die 'Port must be 1024-65535.'
  REQUEST_PORT=$((10#$REQUEST_PORT))
fi
[[ $EUID == 0 ]] || die 'Run with sudo (or as root).'
[[ -r /etc/os-release ]] || die 'Cannot detect OS.'
. /etc/os-release
[[ ${ID:-} == ubuntu && ( ${VERSION_ID:-} == 22.04 || ${VERSION_ID:-} == 24.04 ) ]] || die 'Supported OS: Ubuntu 22.04 or 24.04 LTS.'
[[ -d /run/systemd/system ]] || die 'A systemd-based VPS or host is required.'
export DEBIAN_FRONTEND=noninteractive
log 'Installing required Ubuntu packages...'
apt-get update
apt-get install -y ca-certificates curl git python3 iproute2

# Preserve an existing Docker installation; do not uninstall packages or reset daemon config.
if ! command -v docker >/dev/null 2>&1; then
  log 'Installing Docker Engine from the official Docker APT repository...'
  for pkg in docker.io docker-compose docker-compose-v2 docker-doc podman-docker containerd runc; do
    if dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null | grep -qx 'install ok installed'; then
      die "Existing package $pkg may conflict with Docker CE. Resolve manually; nothing was removed."
    fi
  done
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL --retry 3 https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  printf 'Types: deb\nURIs: https://download.docker.com/linux/ubuntu\nSuites: %s\nComponents: stable\nArchitectures: %s\nSigned-By: /etc/apt/keyrings/docker.asc\n' "${UBUNTU_CODENAME:-$VERSION_CODENAME}" "$(dpkg --print-architecture)" > /etc/apt/sources.list.d/docker.sources
  chmod 644 /etc/apt/sources.list.d/docker.sources
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
elif ! docker compose version >/dev/null 2>&1; then
  log 'Installing Compose v2 for the existing Docker Engine...'
  if dpkg-query -W -f='${Status}' docker.io 2>/dev/null | grep -qx 'install ok installed'; then
    apt-get install -y docker-compose-v2 || die 'Compose v2 is unavailable for existing Ubuntu Docker; install it manually.'
  elif dpkg-query -W -f='${Status}' docker-ce 2>/dev/null | grep -qx 'install ok installed'; then
    apt-get install -y docker-compose-plugin || die 'Install Compose v2 from the existing Docker repository.'
  else
    die 'Non-APT Docker detected without Compose v2; install the compatible plugin manually.'
  fi
fi
# Force operations to the local system daemon, never a remote Docker context.
export DOCKER_HOST=unix:///var/run/docker.sock
unset DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES PANEL_BIND PANEL_PORT PANEL_DOMAIN PANEL_USER PANEL_PASSWORD
systemctl enable --now docker.service
docker info >/dev/null || die 'Local Docker daemon is unavailable.'
docker compose version >/dev/null || die 'Docker Compose v2 is unavailable.'

# Use the current checkout for a locally invoked script, /opt/SurfPanel for a downloaded script.
SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
if [[ -f "$SCRIPT_DIR/app.py" && -f "$SCRIPT_DIR/compose.yaml" && -f "$SCRIPT_DIR/Dockerfile" ]]; then
  DEST=$SCRIPT_DIR
fi
if [[ ! -e $DEST ]]; then
  log "Cloning project to $DEST..."
  git clone --branch main --single-branch "$REPO" "$DEST"
elif [[ ! -f "$DEST/app.py" || ! -f "$DEST/compose.yaml" || ! -f "$DEST/Dockerfile" ]]; then
  die "Existing path $DEST is not a SurfPanel checkout. Move it manually first."
fi
cd -- "$DEST"
if (( UPDATE )); then
  [[ -d .git ]] || die '--update requires a Git checkout.'
  [[ $(git -c safe.directory="$DEST" remote get-url origin) == "$REPO" ]] || die 'Unexpected Git origin; update manually.'
  log 'Updating source (fast-forward only; local changes are not discarded)...'
  git -c safe.directory="$DEST" pull --ff-only origin main
fi
[[ -f compose.https.yaml ]] || die 'Updated compose.https.yaml is missing. Upload all update files to GitHub first.'
[[ -f install_summary.py ]] || die 'Updated install_summary.py is missing. Upload all update files to GitHub first.'
# Validate an explicit display address before changing settings or starting containers.
python3 - "$SERVER_IP" <<'PY'
import ipaddress, sys
if sys.argv[1]:
    try:
        address=ipaddress.IPv4Address(sys.argv[1])
        if address.is_loopback or address.is_unspecified or address.is_multicast: raise ValueError()
    except ValueError: raise SystemExit('--server-ip must be a reachable server IPv4 address')
PY
# Read/write .env without evaluating it as shell code; preserve existing credentials.
log 'Preparing credentials and checking ports...'
python3 - "$REQUEST_PORT" "$DOMAIN" "$REQUEST_BIND" <<'PY'
import os, pathlib, re, secrets, socket, sys, tempfile
p=pathlib.Path('.env')
if p.is_symlink(): raise SystemExit('Refusing symlink .env')
old={}
if p.exists():
    for line in p.read_text().splitlines():
        if not line.strip() or line.lstrip().startswith('#'): continue
        if '=' not in line: raise SystemExit('Invalid .env; expected KEY=value')
        k,v=line.split('=',1)
        if k in old: raise SystemExit('Duplicate .env key: '+k)
        if k not in {'PANEL_USER','PANEL_PASSWORD','PANEL_PORT','PANEL_BIND','PANEL_DOMAIN','COMPOSE_FILE'}: raise SystemExit('Unknown .env key: '+k)
        old[k]=v
user=old.get('PANEL_USER','admin')
password=old.get('PANEL_PASSWORD',secrets.token_hex(24))
if not re.fullmatch(r'[A-Za-z0-9_.@-]{1,64}',user) or not re.fullmatch(r'[A-Za-z0-9_.@!%+-]{16,128}',password):
    raise SystemExit('Existing credentials contain unsupported characters or are too short; edit .env securely first.')
oldport=old.get('PANEL_PORT','')
if oldport and (not oldport.isdigit() or not 1024<=int(oldport)<=65535): raise SystemExit('Invalid existing PANEL_PORT')
requested, domain, requested_bind=sys.argv[1:]
domain=domain or old.get('PANEL_DOMAIN','')
if domain and (len(domain)>253 or not re.fullmatch(r'(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?',domain)):
    raise SystemExit('Invalid existing PANEL_DOMAIN')
bind=requested_bind or old.get('PANEL_BIND','0.0.0.0')
if bind not in {'0.0.0.0','127.0.0.1'}: raise SystemExit('Invalid existing PANEL_BIND')
if domain: bind='127.0.0.1'
def free(port):
    with socket.socket() as s:
        try: s.bind((bind,port)); return True
        except OSError: return False
if requested:
    port=int(requested)
    if port!=int(oldport or 0) and not free(port): raise SystemExit(f'Port {port} is already in use')
elif oldport: port=int(oldport)
else:
    port=next((n for n in range(8080,8181) if free(n)),None)
    if port is None: raise SystemExit('No free local port 8080-8180; specify --port')
values={'PANEL_USER':user,'PANEL_PASSWORD':password,'PANEL_PORT':str(port),'PANEL_BIND':bind}
if domain: values.update(PANEL_DOMAIN=domain,COMPOSE_FILE='compose.yaml:compose.https.yaml')
with tempfile.NamedTemporaryFile(mode='w',dir='.',prefix='.env.',delete=False) as f:
    tmp=f.name
    os.fchmod(f.fileno(),0o600)
    for k,v in values.items(): f.write(f'{k}={v}\n')
os.replace(tmp,p)
PY
chmod 600 .env
# Do not print compose config (it contains credentials).
# Do not take over another web server's ports. Existing SurfPanel Caddy is allowed.
if grep -q '^PANEL_DOMAIN=' .env; then
  if [[ -z $(docker compose ps -q --status running caddy) ]] && [[ -n $(ss -H -ltn '( sport = :80 or sport = :443 )') ]]; then
    die 'TCP 80 or 443 is already in use. Do not stop unrelated services; use your existing HTTPS reverse proxy or free these ports manually.'
  fi
fi
log 'Building and starting SurfPanel...' 
docker compose config --quiet
docker compose up -d --build
log 'Checking actual authenticated HTTP response...'
if ! python3 - <<'PY'
import base64, pathlib, time, urllib.error, urllib.request
v=dict(l.split('=',1) for l in pathlib.Path('.env').read_text().splitlines())
url='http://127.0.0.1:'+v['PANEL_PORT']+'/api/health'
req=urllib.request.Request(url,headers={'Authorization':'Basic '+base64.b64encode((v['PANEL_USER']+':'+v['PANEL_PASSWORD']).encode()).decode()})
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
last_error='No successful HTTP response'
for _ in range(30):
    try:
        with opener.open(req,timeout=2) as r:
            if r.status==200 and b'SurfPanel' in r.read(65536): break
            last_error=f'HTTP {r.status}; expected the SurfPanel page'
    except urllib.error.HTTPError as exc:
        last_error=f'HTTP {exc.code}'
    except urllib.error.URLError as exc:
        last_error=f'Connection failed: {exc.reason}'
    except Exception as exc:
        last_error=type(exc).__name__
    time.sleep(2)
else: raise SystemExit(f'Panel health check failed at {url}: {last_error}')
PY
then
  log 'Health check failed; showing SurfPanel container status and recent logs...'
  docker compose ps --all surfpanel || true
  docker compose logs --no-color --tail=80 surfpanel || true
  die "Panel did not become ready. Review the logs above. Installation directory: $DEST"
fi
active_domain=$(sed -n 's/^PANEL_DOMAIN=//p' .env)
log 'Panel is running and local login check passed.'
if [[ -n $active_domain ]]; then
  log 'Checking public HTTPS certificate locally (DNS and external reachability are separate checks)...'
  if curl --silent --show-error --max-time 5 --retry 6 --retry-all-errors --retry-delay 5 --resolve "$active_domain:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$active_domain/" 2>/dev/null | grep -qx 303; then
    printf 'HTTPS URL: https://%s (local TLS check passed)\n' "$active_domain"
  else
    printf 'WARNING: HTTPS is not verified yet. Check DNS, ports 80/443, and docker compose logs caddy. Use SSH meanwhile.\n' >&2
  fi
fi
python3 install_summary.py "$SERVER_IP"
