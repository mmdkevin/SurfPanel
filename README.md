<div align="center">

# 🌊 SurfPanel

### از اشتراک Surfshark تا کانفیگ آماده، تنها در چند کلیک!

**Self-hosted Surfshark WireGuard & Xray Config Generator**

[![WireGuard](https://img.shields.io/badge/WireGuard-88171A?style=for-the-badge&logo=wireguard&logoColor=white)](https://www.wireguard.com/)
[![Xray](https://img.shields.io/badge/Xray-Core-615FFF?style=for-the-badge)](https://github.com/XTLS/Xray-core)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)

[![Stars](https://img.shields.io/github/stars/mmdkevin/SurfPanel?style=flat-square&color=00b4d8)](https://github.com/mmdkevin/SurfPanel/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/mmdkevin/SurfPanel?style=flat-square&color=00b4d8)](https://github.com/mmdkevin/SurfPanel/commits/main/)

[راهنمای فارسی](#fa) · [English](#en)

</div>

---

<a id="fa"></a>
<div dir="rtl" align="right">

## 🌊 معرفی SurfPanel

اگر اشتراک Surfshark دارید، دیگر لازم نیست کانفیگ هر لوکیشن را به‌صورت جداگانه بسازید و دانلود کنید.

این پنل تحت وب با نام **SurfPanel** روی سرور شخصی شما اجرا می‌شود. با استفاده از داشبورد آن می‌توانید کانفیگ‌های WireGuard و خروجی‌های Xray را به‌راحتی بسازید، مدیریت کنید و دانلود کنید.

کافی است کلید خصوصی WireGuard خود را وارد کنید، لوکیشن‌های دلخواه را انتخاب کنید و کانفیگ‌های آماده را تحویل بگیرید؛ بدون نیاز به ایمیل، رمز عبور یا توکن API حساب Surfshark.

## ✨ امکانات پنل

- 🌍 دریافت و به‌روزرسانی لیست لوکیشن‌های Surfshark
- ⚡ ساخت کانفیگ WireGuard و خروجی WireGuard Outbound برای Xray
- 🔑 افزودن و مدیریت هم‌زمان چند Private Key
- 📦 دانلود تکی یا گروهی کانفیگ‌ها در فایل ZIP
- 🔎 جست‌وجوی کشورها و فیلتر سرورهای عادی و Static IP
- 📊 نمایش میزان بار سرورها در صورت ارائه توسط Surfshark
- 📋 پیش‌نمایش و کپی مستقیم کانفیگ
- 🎨 رابط کاربری فارسی و انگلیسی با تم روشن و تاریک
- 🔐 صفحه ورود اختصاصی و مدیریت نشست کاربران
- 🛠️ API داخلی برای توسعه و اتوماسیون
- 🐳 نصب خودکار با Docker و پشتیبانی از HTTPS با Caddy

## 🚀 نصب و به‌روزرسانی پنل

**سیستم‌عامل موردنیاز:** Ubuntu 22.04 یا 24.04 LTS با systemd

با کاربر `root` وارد سرور شوید و دستور زیر را اجرا کنید. این دستور برای نصب پنل و همچنین به‌روزرسانی نسخه قبلی قابل استفاده است.

</div>

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh) --update
```

<div dir="rtl" align="right">

نصاب وابستگی‌های موردنیاز را آماده کرده و پنل را با Docker اجرا می‌کند. پس از پایان نصب، آدرس پنل، نام کاربری و رمز عبور در ترمینال نمایش داده می‌شود.

> نام کاربری پیش‌فرض: `admin` — از آدرس و پورت نمایش‌داده‌شده در خروجی نصب استفاده کنید.

### 🔒 نصب با دامنه و SSL خودکار (پیشنهادی)

ابتدا دامنه را به IP سرور متصل کنید و مطمئن شوید پورت‌های 80 و 443 آزاد و قابل دسترسی هستند.

</div>

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh) --update --domain panel.example.com
```

<div dir="rtl" align="right">

به‌جای `panel.example.com` دامنه خودتان را وارد کنید. Caddy به‌صورت خودکار برای دامنه گواهی HTTPS دریافت می‌کند. برای دسترسی خصوصی بدون دامنه نیز می‌توانید از گزینه `--local` و تونل SSH استفاده کنید.

## 🔑 ساخت کانفیگ در سه مرحله

**۱. دریافت Private Key**

وارد [حساب Surfshark](https://my.surfshark.com/) شوید و از بخش Manual Setup، پروتکل WireGuard را انتخاب کنید. یک جفت کلید جدید بسازید یا کلید خصوصی ثبت‌شده قبلی را از فایل کانفیگ خود بردارید.

**۲. افزودن کلید به پنل**

کلید خصوصی (Private Key) را در پنل SurfPanel وارد کنید. امکان افزودن چند کلید و انتخاب کلید دلخواه برای ساخت کانفیگ وجود دارد.

**۳. انتخاب لوکیشن و دانلود**

لوکیشن‌های دلخواه و فرمت خروجی را انتخاب کنید. می‌توانید کانفیگ‌ها را کپی کنید، جداگانه دانلود کنید یا همه موارد انتخاب‌شده را یکجا دریافت کنید.

## 📦 فرمت‌های خروجی

</div>

| فرمت | کاربرد |
| :---: | :--- |
| **WireGuard (.conf)** | ورود مستقیم فایل به کلاینت‌های سازگار با WireGuard |
| **Xray (.json)** | افزودن خروجی WireGuard به بخش `outbounds` در Xray |
| **ZIP (.zip)** | دانلود چندین کانفیگ به‌صورت یکجا |

<div dir="rtl" align="right">

## 🧩 API و توسعه

برای اتصال اسکریپت‌ها یا ابزارهای شخصی به پنل، مستندات API از مسیر `/api/docs` در دسترس است. امکانات دریافت لیست سرورها و تولید کانفیگ از طریق API نیز قابل استفاده هستند.

> **نکته:** SurfPanel یک تولیدکننده کانفیگ مستقل است، نه سرور یا کلاینت VPN. برای استفاده از کانفیگ‌ها به اشتراک فعال Surfshark و کلید معتبر نیاز دارید. کلید خصوصی و فایل‌های خروجی را محرمانه نگه دارید و برای دسترسی از اینترنت از HTTPS یا تونل SSH استفاده کنید.

</div>

---

<a id="en"></a>

## 🌊 About SurfPanel

**Your Surfshark subscription. Your server. Your configurations.**

SurfPanel is a self-hosted web dashboard that makes generating Surfshark WireGuard configurations and Xray WireGuard outbounds simple. Add a registered WireGuard private key, select your favorite locations, and export ready-to-use configuration files without downloading each location manually.

No Surfshark account email, password, or API token is required. An active subscription and a registered WireGuard key pair are required.

## ✨ Features

- 🌍 Browse and refresh Surfshark server locations.
- ⚡ Generate WireGuard configurations and Xray WireGuard outbounds.
- 🔑 Add, label, and switch between multiple private keys.
- 📦 Export individual configurations or download them in bulk as a ZIP archive.
- 🔎 Search countries and filter standard or shared static-IP servers.
- 📊 View server load when reported by Surfshark.
- 📋 Preview and copy configurations directly from the dashboard.
- 🎨 Persian and English interface with light and dark themes.
- 🔐 Dedicated login page and session-based authentication.
- 🛠️ REST API with built-in documentation.
- 🐳 Automated Docker deployment with optional Caddy HTTPS.

## 🚀 Install / Update

**Supported OS:** Ubuntu 22.04 or 24.04 LTS (systemd).

Run the following command as `root` to install SurfPanel or update an existing installation:

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh) --update
```

The installer prepares dependencies and starts the panel using Docker. Your panel URL and login credentials are displayed when installation completes. The default username is `admin`.

### 🔒 Install with a domain and automatic HTTPS (recommended)

Point your domain to the server and ensure TCP ports 80 and 443 are available and reachable.

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/mmdkevin/SurfPanel/main/install.sh) --update --domain panel.example.com
```

Replace the example domain with your own. Caddy handles TLS certificate provisioning automatically. For private access without a domain, use `--local` and SSH port forwarding instead.

## 🔑 Getting started

1. Sign in to [Surfshark](https://my.surfshark.com/) and open **Manual Setup → WireGuard**. Generate a key pair or use an existing registered private key.
2. Sign in to SurfPanel and add your WireGuard private key.
3. Select your locations and export format, then preview, copy, or download your configurations.

## 📦 Export formats

| Format | Usage |
| :--- | :--- |
| **WireGuard (.conf)** | Import into a WireGuard-compatible client. |
| **Xray (.json)** | Add the generated WireGuard outbound to an existing Xray configuration. |
| **ZIP (.zip)** | Download multiple configurations in a single archive. |

## 🧩 API & integrations

Visit `/api/docs` on your panel for the built-in API documentation. Use the API to retrieve server locations and automate configuration generation. The OpenAPI schema is available at `/api/schema`.

> SurfPanel is an independent configuration generator, not a VPN server or client. Protect your private keys and exported files. Use HTTPS or an SSH tunnel when accessing the panel remotely.

---

<div align="center">

### 💙 Support SurfPanel

اگر این پروژه برای شما مفید بود، با دادن یک ⭐ از توسعه آن حمایت کنید.

If you find SurfPanel useful, consider giving the repository a star!

[![GitHub](https://img.shields.io/badge/Developer-mmdkevin-181717?style=for-the-badge&logo=github)](https://github.com/mmdkevin)
[![Issues](https://img.shields.io/badge/Report_an_issue-GitHub-00b4d8?style=for-the-badge)](https://github.com/mmdkevin/SurfPanel/issues)

**Made for simplicity. Built for control.**

</div>
