import io
import ipaddress
import json
import re
import secrets
import stat
import zipfile

from pydantic import BaseModel, SecretStr, StrictInt


XRAY_IMAGE = 'ghcr.io/xtls/xray-core:26.11.9'
XRAY_CONFIG = '/etc/surfpanel-xray.json'
SOCKS_USER = 'surfpanel'
PRIVATE_NETWORKS = tuple(ipaddress.IPv4Network(network) for network in (
    '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10',
))
README = """SurfPanel SOCKS5

Extract this ZIP into a private directory on the VPS whose address is listed
in connections.txt. In that directory, with Docker Compose installed, run:

  sudo chgrp 65532 xray.json
  sudo chmod 640 xray.json
  sudo chmod 600 connections.txt
  sudo docker compose up -d

Use the address, port, username, and password from connections.txt as a SOCKS5
outbound in the destination panel. Each port has its own Surfshark destination.
An address of 127.0.0.1 requires the client to share the host's network or
connect through a tunnel. For two servers use their private or tunneled network.
SOCKS5 here carries TCP and does not encrypt the first hop. Keep the ports off
the public Internet. Keep this bundle private. xray.json contains the WireGuard
private key and both xray.json and connections.txt contain the SOCKS5 password.

  sudo docker compose logs --tail=50
  sudo docker compose down

راهنمای فارسی

بسته را در یک پوشهٔ خصوصی روی VPS با آدرس ثبت‌شده در connections.txt
باز کنید. در همان پوشه دستورهای بالا را اجرا کنید. سپس IP، پورت،
نام کاربری و رمز را از connections.txt در خروجی SOCKS5 پنل مقصد وارد کنید.
برای دو سرور از شبکهٔ خصوصی یا تونل استفاده کنید. این سرویس فقط TCP است
و اتصال SOCKS5 را رمزنگاری نمی‌کند. پورت‌ها را در اینترنت عمومی باز نکنید
و بسته را محرمانه نگه دارید.
"""


class SocksOptions(BaseModel):
    bind: str
    port: StrictInt = 1080
    password: SecretStr | None = None
    preview: bool = False


class SocksBundleError(ValueError):
    pass


def resolve_options(options: SocksOptions | None, count: int) -> tuple[str, int, str]:
    if options is None:
        raise SocksBundleError('SOCKS5_OPTIONS_REQUIRED')
    try:
        address = ipaddress.IPv4Address(options.bind.strip())
    except ValueError:
        raise SocksBundleError('SOCKS5_BIND_INVALID') from None
    if str(address) != '127.0.0.1' and not any(address in network for network in PRIVATE_NETWORKS):
        raise SocksBundleError('SOCKS5_BIND_INVALID')
    if options.port < 1024 or options.port + count - 1 > 65535:
        raise SocksBundleError('SOCKS5_PORT_RANGE')
    if options.preview and count != 1:
        raise SocksBundleError('SOCKS5_PREVIEW_SINGLE')
    password = options.password.get_secret_value() if options.password is not None else secrets.token_urlsafe(24)
    if not re.fullmatch(r'[A-Za-z0-9_-]{32,96}', password):
        raise SocksBundleError('SOCKS5_PASSWORD_INVALID')
    return str(address), options.port, password


def connection_url(bind: str, port: int, password: str) -> str:
    return f'socks5://{SOCKS_USER}:{password}@{bind}:{port}'


def make_socks_bundle(
    entries: list[tuple[dict, dict]], bind: str, base_port: int, password: str, dns: list[str],
) -> bytes:
    config = {
        'log': {'loglevel': 'warning', 'access': 'none'},
        'inbounds': [],
        'outbounds': [{'tag': 'block-unmatched', 'protocol': 'blackhole'}],
        'routing': {'rules': []},
    }
    connections = [
        'SOCKS5 / TCP',
        'The proxies are available after starting the VPS bundle.',
        '',
    ]
    ports = []
    for port, (server, outbound) in enumerate(entries, start=base_port):
        inbound_tag = f'socks-{port}'
        outbound = {
            **outbound,
            'settings': {**outbound['settings'], 'noKernelTun': True, 'remoteDNS': dns},
        }
        config['inbounds'].append({
            'tag': inbound_tag,
            'listen': '0.0.0.0',
            'port': port,
            'protocol': 'socks',
            'settings': {
                'auth': 'password',
                'users': [{'user': SOCKS_USER, 'pass': password}],
                'udp': False,
            },
        })
        config['outbounds'].append(outbound)
        config['routing']['rules'].append({
            'type': 'field', 'inboundTag': [inbound_tag], 'outboundTag': outbound['tag'],
        })
        ports.append(f'      - "{bind}:{port}:{port}/tcp"\n')
        destination = re.sub(r'[\x00-\x1f\x7f]', ' ', server['location']).strip() or server['host']
        connections.extend([
            f'Destination: {destination} ({server["host"]})',
            f'Address: {bind}',
            f'Port: {port}',
            f'Username: {SOCKS_USER}',
            f'Password: {password}',
            f'URL: {connection_url(bind, port, password)}',
            '',
        ])

    compose = f"""services:
  xray:
    image: {XRAY_IMAGE}
    command: ["run", "-config", "{XRAY_CONFIG}"]
    user: "65532:65532"
    restart: unless-stopped
    read_only: true
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    volumes:
      - type: bind
        source: ./xray.json
        target: {XRAY_CONFIG}
        read_only: true
        bind:
          create_host_path: false
    ports:
""" + ''.join(ports)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as bundle:
        for name, content, mode in (
            ('compose.yaml', compose, 0o644),
            ('xray.json', json.dumps(config, indent=2) + '\n', 0o600),
            ('connections.txt', '\n'.join(connections) + '\n', 0o600),
            ('README.txt', README, 0o644),
        ):
            info = zipfile.ZipInfo(name)
            info.create_system = 3
            info.external_attr = (stat.S_IFREG | mode) << 16
            bundle.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED)
    return buffer.getvalue()
