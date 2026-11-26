# SurfPanel v1.0 — Surfshark WireGuard generator

A self-hosted, independent FastAPI dashboard. No Surfshark email, password or API token required. Use a WireGuard private key whose public key is already registered in your active Surfshark subscription.

## نصب خودکار روی Ubuntu 22.04 / 24.04 LTS

روی یک VPS با systemd اجرا کنید. دستور زیر ابتدا ابزار دانلود را نصب می‌کند، سپس اسکریپت نصب را از GitHub می‌گیرد و اجرا می‌کند. قبل از اجرای کد با دسترسی root، سورس Repository را بررسی کنید.

```bash
sudo bash -c 'set -e; apt-get update; apt-get install -y curl ca-certificates; d=$(mktemp -d); trap "rm -rf -- $d" EXIT; curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh -o "$d/install.sh"; bash "$d/install.sh" "$@"' _
```

اسکریپت Git، Python، Docker Engine، Compose v2 و ابزارهای لازم را نصب و پروژه را در `/opt/SurfPanel` کلون می‌کند. Docker موجود را حذف نمی‌کند؛ اگر تعارض بسته یا پورت وجود داشته باشد خطا می‌دهد. رمز تصادفی در `.env` با مجوز 600 ذخیره می‌شود؛ اجرای مجدد رمز قبلی را حفظ می‌کند. پورت آزاد در بازه 8080 تا 8180 برای نصب جدید انتخاب می‌شود و کانتینر بعد از ری‌استارت سرور دوباره اجرا می‌شود. بررسی سلامت HTTP داخلی انجام می‌شود؛ اتصال واقعی VPN را تأیید نمی‌کند.

### ورود امن بدون دامنه (پیش‌فرض)

```bash
sudo cat /opt/SurfPanel/.env
```

نام کاربری `admin` و رمز تولیدشده را خصوصی نگه دارید. پورت نمایش داده‌شده در نصب را در دستور زیر جایگزین کنید و در PowerShell ویندوز اجرا کنید:

```powershell
ssh -N -L 8080:127.0.0.1:8080 root@YOUR_SERVER_IP
```

در مرورگر `http://127.0.0.1:8080` را باز کنید. پنجره SSH باید باز بماند. نیازی به بازکردن پورت داخلی پنل در فایروال نیست.

### دسترسی مستقیم با دامنه و HTTPS

رکورد DNS دامنه را به VPS متصل کنید و مطمئن شوید TCP 80/443 آزاد و از اینترنت قابل دسترس هستند. به انتهای دستور نصب بالا (بعد از `_`) گزینه `--domain panel.example.com` را اضافه کنید، یا پس از نصب:

```bash
cd /opt/SurfPanel
sudo bash install.sh --domain panel.example.com
```

Caddy گواهی TLS را خودکار درخواست می‌کند. اگر DNS، پورت‌ها یا صدور گواهی مشکل داشته باشد، پیام هشدار یا خطا نمایش داده می‌شود؛ نصب اجازه عبور از TLS نامعتبر را نمی‌دهد. در صورت وجود Nginx/Caddy دیگر از reverse proxy موجود به پورت محلی پنل استفاده کنید. اسکریپت قوانین فایروال را تغییر نمی‌دهد. توجه: Docker برای پورت‌های منتشرشده ممکن است قواعد UFW را دور بزند؛ در حالت دامنه، پورت‌های 80/443 عمداً منتشر می‌شوند.

### نصب از سورس محلی و آپدیت

اگر قبلاً Repository را در مسیر دیگری کلون کرده‌اید، از همان مسیر استفاده کنید تا نمونه دوم ساخته نشود.

```bash
cd /opt/SurfPanel
sudo bash install.sh --update
```

برای آپدیت، تغییرات Git فقط با fast-forward دریافت می‌شوند و رمز قبلی حفظ می‌شود. برای نصب اولیه از ZIP یا checkout محلی، `sudo bash install.sh` را از داخل پروژه بزنید. گزینه `--port 8081` برای تغییر پورت داخلی و `--help` برای راهنماست. تغییرات سرویس HTTPS در `.env` حفظ می‌شوند. برای غیرفعال کردن انتشار HTTPS ابتدا `sudo docker compose stop caddy` و `sudo docker compose rm -f caddy` را اجرا کنید، سپس دو خط `PANEL_DOMAIN` و `COMPOSE_FILE` را از `.env` حذف کنید و دوباره اسکریپت را اجرا کنید.

### رفع خطای Permission denied هنگام نصب

اگر کانتینر مرتب ری‌استارت می‌شود و لاگ `PermissionError: [Errno 13] Permission denied: '/app/app.py'` دارد، علت مجوزهای محدود فایل‌های clone شده با `umask 077` است. Docker این مجوزها را هنگام `COPY` حفظ می‌کند، اما برنامه با کاربر 10001 اجرا می‌شود. Dockerfile اصلاح‌شده مجوز فایل‌های برنامه را فقط داخل ایمیج تنظیم می‌کند؛ مجوز `.env` روی سرور 600 باقی می‌ماند.

پس از دریافت نسخه اصلاح‌شده، از همان مسیر نصب دوباره ایمیج را بسازید:

```bash
cd /opt/SurfPanel
sudo docker compose up -d --build --wait --wait-timeout 120
sudo docker compose ps
```

در نسخه اصلاح‌شده، health check صفحه اصلی را با اطلاعات ورود بررسی می‌کند. اگر بررسی نصاب شکست بخورد، آخرین خطای HTTP یا اتصال، وضعیت کانتینر و لاگ‌های اخیر خودکار نمایش داده می‌شوند.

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

To exercise the installation permission regression on Linux with Docker Compose, run `SURFPANEL_TEST_DOCKER=1 python -m unittest discover -s tests -p test_deployment.py -v`. It builds from a temporary 0700/0600 context, waits for authenticated container health, checks the UI/assets as the non-root user, and removes its test containers and image.

## Security and limitations

- Browser-only in-memory account list. The private key is sent to your own server only during export; the server generates files in memory, not on disk. No account secrets sent to Surfshark by this app. No persistent account storage or automatic registration/renewal. Key registration and subscription validity are not checked.
- The app retrieves public cluster metadata from `https://api.surfshark.com/v4/server/clusters/generic` and `/static` using HTTPS without following redirects. These provider-operated endpoints are not a guaranteed public API contract. Each hostname is a cluster, not necessarily an individual physical server. Shared static clusters are not paid Dedicated IP. Hostnames are used for endpoints; no raw IP enumeration, DNS probing, or latency measurement. Public keys appear in generated configs.
- Generates IPv4-only WireGuard routes. Does not connect a VPN or configure host routing/firewall/IPv6 leak protection. Test one config on your actual client before bulk use. Xray export is an outbound snippet and DNS/routing is configured separately in Xray.
- Container runs non-root, read-only, with dropped capabilities; local bind by default. Basic authentication, no-store response headers and no third-party UI assets. Not a complete security audit. Top-level dependencies are pinned but transitive dependencies/base image are not digest-locked.
- Local API/unit tests passed with mock catalog data. Authenticated health probes were checked against local HTTP success, authentication failure, server failure, unexpected content, redirects, and connection failure; embedded Python and YAML were parsed. Full installation on Ubuntu and the Docker regression test were not run here (Docker unavailable). No live provider fetch or real VPN handshake was tested.

## References

- https://support.surfshark.com/hc/en-us/articles/19262406140306-How-to-set-up-a-manual-WireGuard-connection-on-Linux
- https://github.com/Incognito-Coder/Wiregen/blob/master/wiregen.py (provider catalog field reference)
- https://github.com/kyndair/linux-surfshark-wireguard (cluster type reference)
- https://github.com/XTLS/Xray-docs-next/blob/main/docs/en/config/outbounds/wireguard.md
