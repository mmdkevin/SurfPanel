<div align="center">

# 🌊 SurfPanel

**پنل ساخت کانفیگ WireGuard و Xray سرویس Surfshark**

Self-hosted Surfshark WireGuard & Xray configuration generator

[![Version](https://img.shields.io/badge/version-1.0.0-0891b2?style=flat-square)](https://github.com/mmdkevin/SurfPanel)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](Dockerfile)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi&logoColor=white)](app.py)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](compose.yaml)
[![WireGuard](https://img.shields.io/badge/WireGuard-Supported-88171A?style=flat-square&logo=wireguard&logoColor=white)](#export-formats)
[![Xray](https://img.shields.io/badge/Xray-WireGuard%20Outbound-6366f1?style=flat-square)](#export-formats)

[🇮🇷 راهنمای فارسی](#persian) · [🇬🇧 English documentation](#english)

</div>

---

<a id="persian"></a>

<div dir="rtl" align="right">

## 🇮🇷 راهنمای فارسی

**SurfPanel** یک پنل تحت وب و قابل نصب روی سرور شخصی برای ساخت کانفیگ‌های WireGuard و خروجی WireGuard Outbound مخصوص Xray از سرویس Surfshark است. برای استفاده از آن نیازی به وارد کردن ایمیل یا رمز حساب Surfshark نیست؛ فقط اشتراک فعال و کلید خصوصی WireGuard که کلید عمومی متناظر آن قبلاً ثبت شده باشد لازم است.

امکانات پنل شامل دریافت لیست سرورها، جست‌وجوی کشور و موقعیت، فیلتر سرورهای معمولی و استاتیک، مدیریت چند کلید، پیش‌نمایش و کپی کانفیگ، دانلود تکی و گروهی، رابط فارسی و انگلیسی و تم روشن و تیره است.

</div>

### نصب خصوصی روی Ubuntu 22.04 / 24.04

```bash
curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --local --port 8080
```

<div dir="rtl" align="right">

پس از نصب، اطلاعات ورود نمایش داده می‌شود. دستور زیر را روی کامپیوتر شخصی اجرا کنید و نام کاربر SSH و IP سرور را جایگزین کنید:

</div>

```bash
ssh -N -L 8080:127.0.0.1:8080 YOUR_SSH_USER@YOUR_SERVER_IP
```

<div dir="rtl" align="right">

سپس آدرس <a href="http://127.0.0.1:8080">http://127.0.0.1:8080</a> را در مرورگر باز کنید. برای این روش نیازی به باز کردن پورت 8080 روی اینترنت نیست.

</div>

### نصب با دامنه و HTTPS

```bash
curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --domain panel.example.com
```

<div dir="rtl" align="right">

پیش از نصب، دامنه را به IP سرور متصل کنید و از در دسترس بودن پورت‌های 80 و 443 مطمئن شوید. پس از فعال شدن SSL، با آدرس HTTPS دامنه وارد پنل شوید.

برای ساخت کانفیگ، کلید خصوصی ثبت‌شده را از بخش Manual Setup حساب Surfshark دریافت کنید، به پنل اضافه کنید، لوکیشن‌های موردنظر و نوع خروجی را انتخاب کرده و دانلود کنید.

**نکته امنیتی:** پنل را با HTTP روی اینترنت عمومی منتشر نکنید. فایل‌های کانفیگ و ZIP حاوی کلید خصوصی هستند. گزینه نگهداری کلید پس از رفرش صفحه را تنها روی مرورگر مورد اعتماد فعال کنید.

</div>

---

<a id="english"></a>

## 🇬🇧 English documentation

[Installation](#installation) · [Features](#features) · [API](#api) · [Security](#security--privacy) · [راهنمای فارسی](#persian)

## Overview

SurfPanel is an independent web application for generating configuration files using Surfshark's public WireGuard server catalog. Instead of building a configuration manually for every location, add an existing registered WireGuard private key, choose the endpoints you need, and export the resulting files individually or as a ZIP archive.

The panel does not require your Surfshark email, account password, or API token. You do need an active Surfshark subscription and a WireGuard key pair whose public key has already been registered with Surfshark.

SurfPanel is a configuration generator, **not a VPN client or a VPN server**. It does not establish tunnels itself.

## Features

| Feature | Description |
| --- | --- |
| 🌍 Server catalog | Retrieve standard and shared static-IP clusters, organized by country and location. |
| 🔎 Search and filters | Find locations, filter by cluster type, and see provider-reported load when available. |
| 🔑 Multiple WireGuard keys | Add, label, switch between, and remove registered keys without entering Surfshark account credentials. |
| 📋 Smart key input | Accept a raw Base64 key, a `PrivateKey = ...` line, or extract the key from a pasted WireGuard configuration. |
| 📦 Bulk export | Export individual endpoints, selected groups, or all filtered results as a ZIP archive. |
| ⚡ WireGuard & Xray | Generate native `.conf` files and Xray WireGuard outbound `.json` snippets. |
| 👁️ Preview & copy | Inspect and copy a generated configuration before importing it into your client. |
| 🔄 Catalog cache | Five-minute in-memory caching, manual refresh, and cached fallback when the upstream catalog is unavailable. |
| 🌐 Bilingual interface | Persian (RTL) and English (LTR), with light and dark themes. |
| 🔐 Authentication | Dedicated login page, expiring browser sessions, and HTTP Basic authentication for API clients. |
| 🐳 Deployment | Docker Compose, Ubuntu installer, optional Caddy-managed HTTPS, and container health checks. |
| 📚 API documentation | Built-in documentation page and OpenAPI JSON schema for integrations. |

## Installation

### Requirements

- Ubuntu 22.04 or 24.04 LTS with systemd (for the automated installer).
- Root or `sudo` access.
- Internet access to GitHub, package repositories, Docker registries, and the Surfshark catalog.
- An active Surfshark subscription and a registered WireGuard key.
- For public HTTPS: a domain pointing to your server and available TCP ports 80 and 443.

The installer installs required packages and Docker Engine / Compose v2 when needed. It preserves existing supported Docker installations and existing panel credentials.

### Option 1 — Private access over SSH (recommended)

Download and inspect the installation script before executing it with elevated privileges:

```bash
curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --local --port 8080
```

A standalone installation uses `/opt/SurfPanel`. If the installer is run from an existing project checkout, that checkout is used instead.

On your **local computer**, open an SSH tunnel (replace the username and server address):

```bash
ssh -N -L 8080:127.0.0.1:8080 YOUR_SSH_USER@YOUR_SERVER_IP
```

Keep the SSH connection open and visit **http://127.0.0.1:8080** in your browser. The panel login details are displayed after installation and stored in the project's `.env` file. No public inbound connection to port 8080 is needed.

> If local port 8080 is occupied, use `8081:127.0.0.1:8080` in the SSH command and open `http://127.0.0.1:8081` instead.

### Option 2 — Public access with HTTPS

Create a DNS A record for your domain pointing to the server's public IPv4 address. Ensure inbound TCP ports 80 and 443 reach the server and are not occupied by another service.

```bash
curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh -o install.sh
less install.sh
sudo bash install.sh --domain panel.example.com
```

Replace `panel.example.com` with your actual hostname. The installer starts Caddy as a reverse proxy for SurfPanel and restricts the application's own published port to loopback. Caddy handles TLS certificate provisioning when DNS and network requirements are met.

Visit `https://panel.example.com` after verifying that HTTPS is working. If certificate issuance fails, use SSH access while troubleshooting rather than sending credentials over public HTTP.

### Option 3 — Manual Docker Compose installation

If Docker Engine and Compose v2 are already installed, you can deploy without the automated installer:

```bash
git clone https://github.com/mmdkevin/SurfPanel.git
cd SurfPanel
```

Create a private environment file with a randomly generated password (for a fresh checkout only; do not overwrite existing credentials):

```bash
umask 077
printf 'PANEL_USER=admin\nPANEL_PASSWORD=%s\nPANEL_BIND=127.0.0.1\nPANEL_PORT=8080\n' \
  "$(python3 -c 'import secrets; print(secrets.token_hex(24))')" > .env
chmod 600 .env
docker compose up -d --build
docker compose ps
```

Read `.env` privately to obtain your login details. Access the panel using the SSH tunnel described above (or directly on the host).

> **Important:** Without an explicit local bind or domain, the installer and base Compose file use `0.0.0.0`, which can make the panel accessible through public HTTP. Use `--local` or configure trusted HTTPS before handling private keys.

### Installer options

| Option | Purpose |
| --- | --- |
| `--local` | Bind the application to `127.0.0.1` for private access. |
| `--public` | Request a bind on all IPv4 interfaces; not recommended for unencrypted public access. An existing configured domain still forces loopback. |
| `--domain panel.example.com` | Configure Caddy-backed HTTPS for the given hostname. |
| `--port 8080` | Choose a port between 1024 and 65535. Fresh installations can automatically select a free port in 8080–8180 if omitted. |
| `--server-ip IP` | Override the displayed server IPv4 address. |
| `--update` | Fast-forward the Git checkout from `main` and rebuild. |
| `--help` | Display installer usage. |

## Usage

1. Sign in at [my.surfshark.com](https://my.surfshark.com/) and navigate to the manual WireGuard setup area.
2. Obtain a WireGuard private key corresponding to a public key already registered in your subscription. Prefer a separate key for this deployment.
3. Sign in to SurfPanel using your panel credentials, which are separate from your Surfshark account.
4. In **WireGuard keys**, paste the key or a WireGuard configuration, optionally assign a label, and select **Add key**.
5. Refresh the server catalog, search for a country or location, and select the desired endpoints.
6. Choose WireGuard or Xray as the output format. Use **View** to inspect and copy a single configuration, or export one or more endpoints.
7. Import the file into the appropriate client and test the connection before using configurations in bulk.

By default, keys are kept in the current page's memory. Enable **Remember keys after a page reload** only on a trusted browser to retain them in the tab's session storage. This is not encrypted key storage or a permanent account database.

## Export formats

| Format | API value | Intended use |
| --- | --- | --- |
| WireGuard `.conf` | `conf` | Import into WireGuard-compatible clients. |
| Xray outbound `.json` | `json` | Merge into the `outbounds` array of an existing Xray configuration. |
| ZIP archive | Either | Download multiple generated files in a single archive. |

Generated configurations use Surfshark cluster hostnames, UDP port `51820`, IPv4 allowed routes (`0.0.0.0/0`), and a 25-second keepalive. Native WireGuard files also include the configured Surfshark DNS servers.

Xray exports are individual outbound objects, not standalone runnable Xray configurations. Configure inbounds, routing, DNS, and other settings separately as required by your deployment.

## API

The panel provides a JSON API for automation and integrations. Visit `/api/docs` after signing in for built-in documentation, or retrieve `/api/schema` for the OpenAPI schema.

API clients can authenticate with HTTP Basic credentials. Browser clients use a session cookie. All POST requests below require the `X-SurfPanel: 1` header; JSON request bodies should use `Content-Type: application/json`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Authenticated application and UI asset health check. |
| `GET` | `/api/servers` | Retrieve the current server catalog. |
| `GET` | `/api/servers?refresh=true` | Force a provider catalog refresh. |
| `POST` | `/api/export` | Generate one configuration or a ZIP archive. |
| `GET` | `/api/schema` | Retrieve the OpenAPI JSON schema. |
| `POST` | `/auth/login` | Start a browser session using panel credentials. |
| `POST` | `/auth/logout` | Invalidate the current browser session. |

### Retrieve the server catalog

Run over the local interface, an SSH tunnel, or trusted HTTPS. The command prompts for the panel password instead of embedding it in shell history:

```bash
curl --fail --silent --show-error --user admin \
  'http://127.0.0.1:8080/api/servers'
```

The response contains `rows`, `errors`, and `updated`. Use the `id` values returned in `rows` when requesting exports. The `updated` field is a Unix timestamp in seconds.

### Generate configurations

`POST /api/export` expects a JSON body of the following shape (placeholders only):

```json
{
  "private_key": "YOUR_REGISTERED_WIREGUARD_PRIVATE_KEY",
  "ids": ["CLUSTER_ID_FROM_CATALOG"],
  "format": "conf"
}
```

- `private_key`: a non-zero, canonical Base64-encoded 32-byte WireGuard private key.
- `ids`: 1–1500 cluster IDs; duplicate IDs are removed by the server.
- `format`: `conf` for WireGuard or `json` for Xray.
- One unique ID returns an individual file; multiple unique IDs return `surfpanel-configs.zip`.

Send actual keys using the web interface or a trusted HTTP client over a protected connection. Never place real private keys in URLs, shell history, shared examples, or issue reports.

## Configuration

| Environment variable | Default / behavior |
| --- | --- |
| `PANEL_USER` | `admin` |
| `PANEL_PASSWORD` | Required, at least 16 characters; generated randomly by the installer on first setup. |
| `PANEL_BIND` | `0.0.0.0` in base Compose; explicitly set `127.0.0.1` for SSH-only access. |
| `PANEL_PORT` | `8080` in base Compose; the installer may select another available port. |
| `PANEL_DOMAIN` | Optional public hostname for the HTTPS deployment and secure session cookies. |
| `COMPOSE_FILE` | Set by the installer to `compose.yaml:compose.https.yaml` when domain mode is enabled. |

Keep `.env` private and restrict its permissions to `600`. To change the panel password, edit `.env` securely and recreate the service using `docker compose up -d --force-recreate`. Changing the credentials or restarting the application invalidates its in-memory sessions.

## Management & updates

Run these commands from the installation directory (for a standalone installation, `/opt/SurfPanel`):

```bash
docker compose ps                        # Service status
docker compose logs --tail=100 surfpanel  # Application logs
docker compose restart                    # Restart services
docker compose down                       # Stop and remove containers
docker compose up -d --build              # Rebuild and start
```

To update a Git-based installation:

```bash
sudo bash install.sh --update
```

The installer uses a fast-forward-only pull and preserves existing panel credentials. It does not discard conflicting local changes. For a manually managed checkout, use `git pull --ff-only` followed by `docker compose up -d --build`.

## Security & privacy

SurfPanel is designed to reduce unnecessary handling of account credentials, but it should still be treated as a sensitive administrative service.

- **No Surfshark account login:** the upstream catalog requests do not include your account credentials or private key.
- **Key handling:** the key is sent to your own SurfPanel backend when generating or previewing configurations. The backend builds exports in memory without writing them to disk as part of the export operation.
- **Optional browser storage:** remembered private keys are stored as unencrypted data in `sessionStorage`. Leave the feature disabled on shared or untrusted devices, and clear saved keys after use.
- **Sessions:** browser sessions expire after eight hours, with HttpOnly and SameSite=Strict cookies. HTTPS domain mode enables the Secure cookie flag. The login form limits failed attempts per observed client IP; this is not a comprehensive rate limiter for all API requests.
- **Application protections:** no-store headers, restrictive Content Security Policy, request-size limits, sanitized validation errors, and a required custom header for POST requests.
- **Container protections:** non-root process, read-only filesystem, dropped Linux capabilities, no-new-privileges, resource limits, and disabled Uvicorn access logs.
- **Sensitive exports:** all downloaded configuration files contain private keys; ZIP exports are not encrypted.

Use SSH forwarding or trusted HTTPS, limit who can reach the panel, and never expose it to the public internet over plaintext HTTP. These safeguards do not constitute an independent security audit.

## Limitations

- A valid, pre-registered Surfshark key is required; key registration, subscription validity checks, automatic renewal, and account provisioning are not implemented.
- The catalog relies on Surfshark-operated endpoints that may change without notice. An endpoint represents a cluster, not necessarily an individual physical server.
- Shared static-IP clusters are not the same as Surfshark's paid Dedicated IP service.
- Load values are supplied by the provider; the panel does not measure latency or test endpoint connectivity.
- Native exports use IPv4 routes. IPv6 leak prevention, firewall configuration, DNS policy, and tunnel routing are the responsibility of the client or deployment.
- There is no database or multi-user account/role management. Browser sessions and catalog data are held in application memory.
- A successful configuration export or application health check does not prove that a VPN handshake will succeed.

## Development

The application uses FastAPI and Pydantic, served by Uvicorn. The frontend uses local HTML, CSS, and vanilla JavaScript without a separate Node.js build or external JavaScript CDN. The Docker image uses Python 3.12.

To start a local development instance (Python 3.12 recommended):

```bash
git clone https://github.com/mmdkevin/SurfPanel.git
cd SurfPanel
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export PANEL_USER=admin
export PANEL_PASSWORD="$(python -c 'import secrets; print(secrets.token_hex(24))')"
python -m uvicorn app:app --host 127.0.0.1 --port 8080 --no-access-log --no-proxy-headers
```

Use the generated environment password to sign in (inspect it privately in the same shell). Open `http://127.0.0.1:8080`.

### Project structure

```text
SurfPanel/
├── app.py                  # FastAPI, authentication, catalog, export logic
├── static/                 # Dashboard, login, API docs, themes and localization
├── tests/                  # API and unit tests
├── Dockerfile              # Python container image
├── compose.yaml            # Main service, security and health checks
├── compose.https.yaml      # Optional Caddy reverse proxy
├── install.sh              # Ubuntu deployment and update script
├── install_summary.py      # Installation output and access information
├── requirements.txt        # Python dependencies
└── README.md
```

### Tests

```bash
pip install httpx
python -m unittest discover -s tests -v
```

The test suite uses synthetic keys and mocked catalog data. Some existing UI authentication tests may need updating to match the session-based login flow. A passing unit test suite is not a substitute for testing live provider access and client handshakes.

## Troubleshooting

| Issue | What to check |
| --- | --- |
| Panel does not open | Check `docker compose ps`, application logs, configured bind address, port, and SSH tunnel. |
| Login fails | Verify the panel credentials in `.env` rather than your Surfshark credentials. Recreate the service after changing them. |
| Too many login attempts | Wait for the login rate-limit window to reset. |
| Catalog unavailable / HTTP 502 | Check outbound internet access, DNS, provider availability, and try refreshing the catalog. |
| Unknown cluster / HTTP 404 on export | Refresh the catalog, then select the desired endpoint again. |
| Private key rejected | Verify the Base64 format and use a key registered in your active subscription. |
| HTTPS not working | Verify DNS, availability of TCP 80/443, and `docker compose logs caddy`. |
| Configuration exports but cannot connect | Verify the subscription, key registration, UDP connectivity, and client routing/DNS configuration. |

## Contributing

Bug reports, documentation improvements, and pull requests are welcome. Use [GitHub Issues](https://github.com/mmdkevin/SurfPanel/issues) to report problems and include relevant reproduction steps, versions, and sanitized logs. Never attach files containing private keys, passwords, session cookies, or other secrets.

## References

- [Surfshark manual WireGuard setup](https://support.surfshark.com/hc/en-us/articles/19262406140306-How-to-set-up-a-manual-WireGuard-connection-on-Linux)
- [Surfshark account portal](https://my.surfshark.com/)
- [WireGuard](https://www.wireguard.com/)
- [Xray WireGuard outbound documentation](https://github.com/XTLS/Xray-docs-next/blob/main/docs/en/config/outbounds/wireguard.md)
- [Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)
- [Wiregen — catalog field reference](https://github.com/Incognito-Coder/Wiregen/blob/master/wiregen.py)
- [linux-surfshark-wireguard — cluster type reference](https://github.com/kyndair/linux-surfshark-wireguard)

## License & disclaimer

SurfPanel is an independent project and is not affiliated with, endorsed by, or an official product of Surfshark. Surfshark and other referenced names are the property of their respective owners. An active subscription and compliance with the provider's terms are the responsibility of the user.

No open-source license is specified in the repository at the time of writing.

---

<div align="center">

Developed by [mmdkevin](https://github.com/mmdkevin)

If you find SurfPanel useful, consider giving the repository a ⭐

</div>
