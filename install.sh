#!/usr/bin/env bash
# SurfPanel installer for Ubuntu 22.04 / 24.04 LTS (systemd).
set -Eeuo pipefail
umask 077
REPO=https://github.com/mmdkevin/SurfPanel.git
SETTINGS_URL=https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install_summary.py
DEST=/opt/SurfPanel
DOMAIN=''
REQUEST_PORT=''
REQUEST_BIND=''
SERVER_IP=''
UPDATE=0
MODE=auto
if (($# == 0)) && [[ -t 0 ]]; then MODE=menu; fi
log(){ printf '\n[SurfPanel] %s\n' "$*"; }
die(){ printf '\n[SurfPanel] ERROR: %s\n' "$*" >&2; exit 1; }
trap_errors(){ trap 'printf "\n[SurfPanel] Failed at line %s. Review the preceding error.\n" "$LINENO" >&2' ERR; }
usage(){ cat <<'HELP'
Usage: sudo bash install.sh [--menu|--install] [--domain panel.example.com] [--port 8080] [--server-ip IP] [--local|--public] [--update]
--menu: open the management menu (default with no options in a terminal).
--install: install or update directly without opening the menu.
--domain: add public HTTPS via Caddy (DNS and TCP 80/443 must already be ready).
--port: panel port, chosen automatically on new installs if omitted.
--server-ip: IPv4 address to display if automatic detection is unavailable.
--local: restrict HTTP to SSH forwarding; --public restores direct IP access.
--update: open the menu first. Option 1 fetches and rebuilds the panel.
HELP
}
while (($#)); do
  case "$1" in
    --menu) MODE=menu; shift;;
    --install) MODE=install; shift;;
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

# Use the current checkout for a locally invoked script, /opt/SurfPanel for a downloaded script.
SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
if [[ -f "$SCRIPT_DIR/app.py" && -f "$SCRIPT_DIR/compose.yaml" && -f "$SCRIPT_DIR/Dockerfile" ]]; then
  DEST=$SCRIPT_DIR
fi

# Scope every Docker command to the installer's local daemon and Compose project.
export DOCKER_HOST=unix:///var/run/docker.sock
unset DOCKER_CONTEXT COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES COMPOSE_DISABLE_ENV_FILE PANEL_BIND PANEL_PORT PANEL_DOMAIN PANEL_USER PANEL_PASSWORD

lock_installation(){
  local lock_fd
  exec {lock_fd}<.
  flock -n "$lock_fd" || die 'Another SurfPanel operation is running in this directory.'
}

require_compose(){
  docker info >/dev/null || die 'Local Docker daemon is unavailable.'
  docker compose version >/dev/null || die 'Docker Compose v2 is unavailable.'
}

install_panel(){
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
  systemctl enable --now docker.service
  require_compose

  if [[ ! -e $DEST ]]; then
    log "Cloning project to $DEST..."
    git clone --branch main --single-branch "$REPO" "$DEST"
  elif [[ ! -f "$DEST/app.py" || ! -f "$DEST/compose.yaml" || ! -f "$DEST/Dockerfile" ]]; then
    die "Existing path $DEST is not a SurfPanel checkout. Move it manually first."
  fi
  cd -- "$DEST"
  lock_installation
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
  if ! verify_panel; then
    docker compose ps --all surfpanel || true
    docker compose logs --no-color --tail=80 surfpanel || true
    die "Panel did not become ready. Review the logs above. Installation directory: $DEST"
  fi
  local active_domain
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
}

verify_panel(){
  log 'Checking actual authenticated HTTP response...'
  python3 -B - "${settings_helper:-$PWD/install_summary.py}" <<'PY'
import base64, sys, time, urllib.error, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(sys.argv[1]).parent.resolve()))
from install_summary import read_settings
_, v = read_settings(Path('.env'))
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
}

enter_installation(){
  [[ -f "$DEST/app.py" && -f "$DEST/compose.yaml" && -f "$DEST/.env" && ! -L "$DEST/.env" ]] ||
    die "SurfPanel installation was not found in $DEST."
  grep -q '^  surfpanel:$' "$DEST/compose.yaml" || die "SurfPanel service was not found in $DEST/compose.yaml."
  cd -- "$DEST"
  lock_installation
  settings_helper=$PWD/install_summary.py
  if ! grep -Fqs -- '--validate-settings' "$settings_helper"; then
    # Older checkouts can use the menu before updating their project files.
    settings_helper_dir=$(mktemp -d /tmp/surfpanel-settings.XXXXXXXX)
    settings_helper=$settings_helper_dir/install_summary.py
    curl -fsSL --retry 2 --max-time 15 "$SETTINGS_URL" -o "$settings_helper"
  fi
  python3 "$settings_helper" --validate-settings
}

show_panel_login(){
  enter_installation
  python3 "$settings_helper" "$SERVER_IP"
  printf 'Panel port: %s\n' "$(sed -n 's/^PANEL_PORT=//p' .env)"
}

finish_panel_change(){
  if (( restore_settings )); then
    log 'The change failed. Restoring the previous settings.'
    if ! mv -f -- "$staged/original.env" .env; then
      log "The settings backup is available at $PWD/$staged/original.env."
      return 1
    fi
    if ! docker compose up -d --no-deps --force-recreate surfpanel || ! verify_panel; then
      log 'The previous settings were restored. Check the panel status with docker compose ps.'
    fi
  fi
  rm -f -- "$staged/new.env" "$staged/original.env" && rmdir -- "$staged"
}

change_panel_setting(){
  enter_installation
  require_compose
  restore_settings=0
  staged=$(mktemp -d .panel-change.XXXXXXXX)
  cp -p -- .env "$staged/original.env"
  python3 "$settings_helper" --stage-change "$1" "$staged"
  [[ -f "$staged/new.env" ]] || return 0
  restore_settings=1
  mv -f -- "$staged/new.env" .env
  docker compose up -d --no-deps --force-recreate surfpanel
  verify_panel
  restore_settings=0
  log 'Settings updated and panel access verified.'
}

uninstall_panel(){
  local path confirmation
  enter_installation
  path=$(pwd -P)
  [[ "$path" != / && "$path" == "$DEST" ]] || die 'Invalid uninstall path.'
  require_compose
  printf '\nThis removes the SurfPanel containers, project data, and all files in %s.\n' "$path"
  IFS= read -r -p 'Uninstall SurfPanel? [y/N]: ' confirmation || return 0
  if [[ ${confirmation,,} != y && ${confirmation,,} != yes ]]; then
    log 'Uninstall canceled.'
    return 0
  fi
  docker compose down --volumes --rmi local
  cd /
  rm -rf --one-file-system -- "$path"
  [[ ! -e "$path" ]] || die "Could not fully remove $path."
  log 'SurfPanel was uninstalled.'
}

finish_menu_action(){
  if [[ -n $staged ]]; then
    finish_panel_change || log 'Could not remove the temporary settings files.'
  fi
  if [[ -n $settings_helper_dir ]]; then
    rm -f -- "$settings_helper_dir/install_summary.py" && rmdir -- "$settings_helper_dir"
  fi
}

menu_uses_screen(){
  [[ -t 0 && -t 1 && ${TERM:-dumb} != dumb ]]
}

draw_menu(){
  local message=$1
  shift
  if menu_uses_screen; then
    printf '\033[2J\033[H'
  else
    printf '\n'
  fi
  printf '%s\n' "$@"
  if [[ -n $message ]]; then
    log "$message"
  fi
}

run_menu_action(){
  local action_status ignored
  set +e
  (
    set -e
    trap_errors
    staged=''
    settings_helper_dir=''
    trap finish_menu_action EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM
    "$@"
  )
  action_status=$?
  set -e
  if (( action_status != 0 )); then
    log 'The operation failed. Check the message above.'
  fi
  if menu_uses_screen; then
    IFS= read -r -p $'\nPress Enter to return to the menu... ' ignored || exit 0
  fi
}

login_menu(){
  local choice message=''
  while true; do
    draw_menu "$message" 'Login details and settings' \
      '1) Show login details' '2) Change username' '3) Change password' '4) Change panel port' '0) Back'
    message=''
    read -r -p 'Select an option: ' choice || return 0
    case "$choice" in
      1) run_menu_action show_panel_login;;
      2) run_menu_action change_panel_setting username;;
      3) run_menu_action change_panel_setting password;;
      4) run_menu_action change_panel_setting port;;
      0) return 0;;
      *) message='Invalid option.';;
    esac
  done
}

management_menu(){
  local choice message=''
  while true; do
    draw_menu "$message" 'SurfPanel' \
      '1) Install panel' '2) Login details and settings' '3) Uninstall panel' '0) Exit'
    message=''
    read -r -p 'Select an option: ' choice || return 0
    case "$choice" in
      1) run_menu_action install_panel;;
      2) login_menu;;
      3) run_menu_action uninstall_panel;;
      0) return 0;;
      *) message='Invalid option.';;
    esac
  done
}

if [[ $MODE == menu || ( $MODE == auto && $UPDATE == 1 ) ]]; then
  management_menu
else
  trap_errors
  install_panel
fi
