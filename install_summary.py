"""Print the browser address and credentials after a successful installation."""

import ipaddress
import os
from pathlib import Path
import re
import subprocess
import sys
import urllib.request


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


if __name__ == '__main__':
    print_summary(server_ip=sys.argv[1] if len(sys.argv) > 1 else '')
