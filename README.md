# SurfPanel v1.0 — Surfshark WireGuard generator

A self-hosted, independent FastAPI dashboard. No Surfshark email, password or API token required. Use a WireGuard private key whose public key is already registered in your active Surfshark subscription.

## نصب روی Ubuntu 22.04 / 24.04

Docker Engine و Docker Compose v2، python3 و unzip لازم هستند. راهنمای نصب Docker: https://docs.docker.com/engine/install/ubuntu/

فایل ZIP را به VPS منتقل کنید و اجرا کنید:

```bash
unzip SurfPanel.zip
cd SurfPanel
bash install.sh
```

اگر کاربر اجازه Docker ندارد از `sudo bash install.sh` استفاده کنید. اسکریپت پسورد تصادفی تولید می‌کند و آن را در `.env` با مجوز 600 نگه می‌دارد. تنظیمات:

```bash
cat .env
```

نام کاربری پیش‌فرض admin است. پسورد را با کسی به اشتراک نگذارید. پورت پیش‌فرض 8080 است و فقط روی 127.0.0.1 سرور گوش می‌دهد؛ برای دسترسی از ویندوز PowerShell باز کنید و با جایگزینی آدرس و کاربر سرور اجرا کنید:

```powershell
ssh -N -L 8080:127.0.0.1:8080 root@YOUR_SERVER_IP
```

پنجره SSH را باز نگه دارید. در مرورگر کامپیوتر خود `http://127.0.0.1:8080` را باز کنید. مرورگر با HTTP Basic نام کاربری و پسورد می‌خواهد. اگر پورت محلی 8080 اشغال است، عدد اول را مثلاً به 8081 تغییر دهید و همان پورت را در مرورگر باز کنید. برای انتشار عمومی، از reverse proxy با HTTPS معتبر و محدودسازی دسترسی استفاده کنید؛ به هیچ وجه HTTP Basic روی اینترنت بدون TLS منتشر نشود. نیازی به باز کردن پورت 8080 در فایروال نیست.

## استفاده

1. در https://my.surfshark.com/ مسیر VPN > Manual setup > WireGuard را باز کنید و کلید ثبت‌شده را دریافت کنید؛ ترجیحاً کلید جداگانه برای این کاربرد بسازید.
2. در Account keys یک نام و Private Key وارد کنید و Add key را بزنید. می‌توانید چند کلید برای حساب‌های مختلف وارد کنید و یکی را انتخاب کنید. کلیدها با رفرش صفحه از دست می‌روند.
3. Refresh servers، نوع سرور و جستجو را استفاده کنید؛ View پیش‌نمایش کانفیگ را نشان می‌دهد. Export selected خروجی انتخاب‌شده و All filtered تمام نتایج فیلتر فعلی را می‌دهد. یک سرور فایل تکی و بیش از یک سرور ZIP می‌دهد. فرمت Xray یک outbound object برای ادغام با کانفیگ Xray است، نه کانفیگ کامل Xray.
4. فایل‌های دانلود شده حساس هستند؛ ZIP رمزنگاری نشده است.

## API

All endpoints require HTTP Basic auth. POST also requires `X-SurfPanel: 1`. Schema: `/api/schema` (OpenAPI JSON). No external JavaScript or CDN. Interactive Swagger UI and nonstandard wireguard:// links are not included. GET `/api/servers?refresh=true` refreshes the catalog; POST `/api/export` accepts JSON `private_key` (registered Base64 key), `ids` (array of IDs from catalog), `format` (`conf` or `json`). One ID returns an individual file, multiple IDs return a ZIP. Do not send secrets via query strings or paste real keys into shell history. Use a protected HTTP client or the web UI over SSH/HTTPS.

## Management

```bash
docker compose ps
docker compose logs --tail=100
docker compose down
docker compose up -d --build
```

For development without Docker (Python 3.11+): create a virtualenv, install `requirements.txt`, set `PANEL_PASSWORD` (>=16 characters) and optionally `PANEL_USER`, then run `uvicorn app:app --host 127.0.0.1 --port 8080 --no-access-log`. To run tests: install httpx in the virtualenv and use `python -m unittest discover -s tests -v`. Tests use synthetic catalog data and keys, not your account.

## Security and limitations

- Browser-only in-memory account list. The private key is sent to your own server only during export; the server generates files in memory, not on disk. No account secrets sent to Surfshark by this app. No persistent account storage or automatic registration/renewal. Key registration and subscription validity are not checked.
- The app retrieves public cluster metadata from `https://api.surfshark.com/v4/server/clusters/generic` and `/static` using HTTPS without following redirects. These provider-operated endpoints are not a guaranteed public API contract. Each hostname is a cluster, not necessarily an individual physical server. Shared static clusters are not paid Dedicated IP. Hostnames are used for endpoints; no raw IP enumeration, DNS probing, or latency measurement. Public keys appear in generated configs.
- Generates IPv4-only WireGuard routes. Does not connect a VPN or configure host routing/firewall/IPv6 leak protection. Test one config on your actual client before bulk use. Xray export is an outbound snippet and DNS/routing is configured separately in Xray.
- Container runs non-root, read-only, with dropped capabilities; local bind by default. Basic authentication, no-store response headers and no third-party UI assets. Not a complete security audit. Top-level dependencies are pinned but transitive dependencies/base image are not digest-locked.
- Local API/unit tests passed with mock catalog data. Docker build not run here (Docker unavailable); browser end-to-end navigation blocked by environment policy; live provider fetch blocked by DNS/network restrictions. No real VPN handshake tested.

## References

- https://support.surfshark.com/hc/en-us/articles/19262406140306-How-to-set-up-a-manual-WireGuard-connection-on-Linux
- https://github.com/Incognito-Coder/Wiregen/blob/master/wiregen.py (provider catalog field reference)
- https://github.com/kyndair/linux-surfshark-wireguard (cluster type reference)
- https://github.com/XTLS/Xray-docs-next/blob/main/docs/en/config/outbounds/wireguard.md
