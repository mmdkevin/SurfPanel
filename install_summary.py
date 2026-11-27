"""Print the installation summary and stage interactive settings changes."""

import errno
import getpass
import ipaddress
import os
from pathlib import Path
import re
import socket
import stat
import subprocess
import sys
import urllib.request
import warnings


USER_PATTERN = re.compile(r'[A-Za-z0-9_.@-]{1,64}')
PASSWORD_PATTERN = re.compile(r'[A-Za-z0-9_.@!%+-]{16,128}')
PORT_PATTERN = re.compile(r'[0-9]{1,5}')
DOMAIN_PATTERN = re.compile(r'(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?')
SETTING_KEYS = {'username': 'PANEL_USER', 'password': 'PANEL_PASSWORD', 'port': 'PANEL_PORT'}
ENV_KEYS = {*SETTING_KEYS.values(), 'PANEL_BIND', 'PANEL_DOMAIN', 'COMPOSE_FILE'}


class ChangeError(ValueError):
    """An installer configuration error that can be printed without secrets."""


def read_settings(env_path):
    if env_path.is_symlink():
        raise ChangeError('Refusing symlink .env')
    flags = os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    with os.fdopen(os.open(env_path, flags), encoding='utf-8') as env:
        if not stat.S_ISREG(os.fstat(env.fileno()).st_mode):
            raise ChangeError('.env must be a regular file')
        lines = env.read().splitlines()
    settings = {}
    for line in lines:
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        key, separator, value = line.partition('=')
        if not separator or key not in ENV_KEYS or key in settings:
            raise ChangeError('Invalid .env. Use one KEY=value line for each settings key')
        settings[key] = value

    if not USER_PATTERN.fullmatch(settings.get('PANEL_USER', '')):
        raise ChangeError('Invalid PANEL_USER in .env')
    if not PASSWORD_PATTERN.fullmatch(settings.get('PANEL_PASSWORD', '')):
        raise ChangeError('Invalid PANEL_PASSWORD in .env')
    port = settings.get('PANEL_PORT', '')
    if not PORT_PATTERN.fullmatch(port) or not 1024 <= int(port) <= 65535:
        raise ChangeError('Invalid PANEL_PORT in .env')
    if settings.get('PANEL_BIND', '0.0.0.0') not in {'0.0.0.0', '127.0.0.1'}:
        raise ChangeError('Invalid PANEL_BIND in .env')
    domain = settings.get('PANEL_DOMAIN', '')
    if domain and (len(domain) > 253 or not DOMAIN_PATTERN.fullmatch(domain)):
        raise ChangeError('Invalid PANEL_DOMAIN in .env')
    if settings.get('COMPOSE_FILE', '') not in {'', 'compose.yaml:compose.https.yaml'}:
        raise ChangeError('Invalid COMPOSE_FILE in .env')
    return lines, settings


def check_port(bind, port):
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
            listener.bind((bind, port))
    except OSError as error:
        if error.errno == errno.EADDRINUSE:
            raise ChangeError(f'Port {port} is already in use') from None
        raise ChangeError(f'Could not bind port {port} to {bind}') from None


def stage_change(setting, backup_dir, env_path=Path('.env')):
    if setting not in SETTING_KEYS:
        raise ChangeError('Choose username, password, or port')
    directory = backup_dir.lstat()
    if not stat.S_ISDIR(directory.st_mode):
        raise ChangeError('The staging path must be a directory')
    if os.name == 'posix' and (directory.st_uid != os.geteuid() or directory.st_mode & 0o077):
        raise ChangeError('The staging directory must be private and owned by the installer user')

    lines, settings = read_settings(env_path)
    key = SETTING_KEYS[setting]
    if setting == 'password':
        with warnings.catch_warnings():
            # Never accept a password from the fallback prompt that echoes input.
            warnings.simplefilter('error', getpass.GetPassWarning)
            value = getpass.getpass('New panel password (Enter to cancel): ')
            if not value:
                return False
            if not PASSWORD_PATTERN.fullmatch(value):
                raise ChangeError('Use 16-128 characters from A-Z, a-z, 0-9, or _.@!%+-')
            if value == settings[key]:
                return False
            if getpass.getpass('Repeat the new password: ') != value:
                raise ChangeError('Passwords do not match')
    elif setting == 'username':
        value = input('New panel username (Enter to cancel): ').strip()
        if not value:
            return False
        if not USER_PATTERN.fullmatch(value):
            raise ChangeError('Use 1-64 characters from A-Z, a-z, 0-9, or _.@-')
        if value == settings[key]:
            return False
    else:
        value = input('New panel port (Enter to cancel): ').strip()
        if not value:
            return False
        if not PORT_PATTERN.fullmatch(value) or not 1024 <= int(value) <= 65535:
            raise ChangeError('Port must be 1024-65535')
        port = int(value)
        if port == int(settings[key]):
            return False
        check_port(settings.get('PANEL_BIND', '0.0.0.0'), port)
        value = str(port)

    updated = '\n'.join(f'{key}={value}' if line.startswith(f'{key}=') else line for line in lines) + '\n'
    destination = backup_dir / 'new.env'
    fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='\n') as staged:
            if os.name == 'posix':
                os.fchmod(staged.fileno(), 0o600)
            staged.write(updated)
    except OSError:
        destination.unlink(missing_ok=True)
        raise
    return True


def ipv4(value, public=False):
    try:
        address = ipaddress.IPv4Address(value.strip())
    except (ValueError, AttributeError):
        return None
    if address.is_loopback or address.is_unspecified or address.is_multicast:
        return None
    if public and not address.is_global:
        return None
    return str(address)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def detect_server_ip():
    # Inspect routing without sending packets or contacting an external service.
    try:
        route = subprocess.run(
            ['ip', '-4', 'route', 'get', '1.1.1.1'], capture_output=True,
            text=True, timeout=2, check=True,
        ).stdout
        match = re.search(r'\bsrc\s+(\S+)', route)
        if match and (address := ipv4(match[1], public=True)):
            return address
    except (OSError, subprocess.SubprocessError):
        pass
    connection = os.environ.get('SSH_CONNECTION', '').split()
    if len(connection) == 4 and (address := ipv4(connection[2], public=True)):
        return address
    # NAT hosts need their externally visible address. Send no credentials.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    for url in ('https://api.ipify.org', 'https://checkip.amazonaws.com'):
        try:
            with opener.open(url, timeout=3) as response:
                if response.status == 200:
                    address = ipv4(response.read(128).decode('ascii'), public=True)
                    if address:
                        return address
        except (OSError, ValueError):
            pass
    return None


def print_summary(env_path=Path('.env'), server_ip=''):
    values = dict(line.split('=', 1) for line in env_path.read_text().splitlines()
                  if line.strip() and not line.lstrip().startswith('#'))
    port = values['PANEL_PORT']
    domain = values.get('PANEL_DOMAIN')
    local = values.get('PANEL_BIND', '0.0.0.0') == '127.0.0.1'
    address = ipv4(server_ip) if server_ip else None
    if server_ip and not address:
        raise ValueError('Invalid server IPv4 address')
    if domain:
        url = f'https://{domain}'
    elif local:
        url = f'http://127.0.0.1:{port}'
    else:
        address = address or detect_server_ip()
        url = f'http://{address}:{port}' if address else None
    print('\n[SurfPanel] Login details')
    if url:
        print(f'Panel URL: {url}')
    else:
        print('Server IP could not be detected. Run install.sh --server-ip YOUR_SERVER_IP.')
    print(f'Username: {values["PANEL_USER"]}')
    print(f'Password: {values["PANEL_PASSWORD"]}')
    if not domain and local:
        address = address or detect_server_ip() or 'YOUR_SERVER_IP'
        print(f'SSH tunnel (run on your PC): ssh -N -L {port}:127.0.0.1:{port} root@{address}')
    elif not domain:
        print(f'If unreachable, allow TCP {port} in your server/provider firewall.')
        print('HTTP is unencrypted. Use --domain for HTTPS when sending credentials or keys.')


def main(argv):
    if argv == ['--validate-settings']:
        try:
            read_settings(Path('.env'))
        except (ChangeError, OSError, UnicodeError) as error:
            print(error, file=sys.stderr)
            return 1
        return 0
    if argv[:1] != ['--stage-change']:
        print_summary(server_ip=argv[0] if argv else '')
        return 0
    if len(argv) != 3:
        print('Usage: install_summary.py --stage-change {username|password|port} BACKUP_DIR', file=sys.stderr)
        return 1
    try:
        changed = stage_change(argv[1], Path(argv[2]))
    except (EOFError, KeyboardInterrupt):
        print('\nNo change made.')
        return 0
    except getpass.GetPassWarning:
        print('An interactive terminal is required for entering a password.', file=sys.stderr)
        return 1
    except ChangeError as error:
        print(error, file=sys.stderr)
        return 1
    except (OSError, UnicodeError):
        print('Could not stage the change. Check the .env file and staging directory.', file=sys.stderr)
        return 1
    if not changed:
        print('No change made.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
