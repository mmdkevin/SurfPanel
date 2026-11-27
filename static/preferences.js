'use strict';
(() => {
  const messages = {
    en: {
      "docs.pageTitle": "API guide · SurfPanel",
      "docs.back": "Back to dashboard",
      "docs.heading": "SurfPanel API guide",
      "docs.intro": "Connect your scripts and applications to your own panel.",
      "docs.raw": "OpenAPI JSON",
      "docs.scope": "This is the API for your SurfPanel instance. It is not a Surfshark account API or an account-token setup page.",
      "docs.contents": "On this page",
      "docs.start": "Getting started",
      "docs.authentication": "Authentication",
      "docs.catalog": "Server catalog",
      "docs.export": "Export configurations",
      "docs.health": "Panel health",
      "docs.errors": "Error responses",
      "docs.base": "Base URL",
      "docs.baseHelp": "Use your panel address as the base URL. The examples below use this instance.",
      "docs.startHelp": "Browse and export through the dashboard for everyday use. Use this API when connecting a script or another application.",
      "docs.authHelp": "The browser uses your existing login session. Scripts can send HTTP Basic authentication with your panel username and password.",
      "docs.authPrompt": "Replace YOUR_PANEL_USERNAME with your panel username. curl asks for your password interactively, so it is not included in the command.",
      "docs.postHeader": "Every POST request also needs the X-SurfPanel: 1 header.",
      "docs.transport": "Send passwords and private keys over HTTPS or an SSH tunnel. HTTP does not encrypt them.",
      "docs.catalogHelp": "Returns the public Surfshark catalog. No account API token or private key is required to browse it; panel authentication is still required.",
      "docs.parameter": "Parameter",
      "docs.type": "Type",
      "docs.description": "Description",
      "docs.refreshHelp": "Optional. Set true to refresh the provider catalog; the default is false.",
      "docs.response": "Example response",
      "docs.copy": "Copy",
      "docs.copied": "Copied",
      "docs.selectCopy": "Automatic copying is unavailable. Select the example and copy it manually.",
      "docs.exportHelp": "Builds WireGuard or Xray files using a private key already registered with Surfshark. Use IDs returned by the server catalog.",
      "docs.keyHelp": "Required. A registered 32-byte Base64 WireGuard private key.",
      "docs.idsHelp": "Required. Between 1 and 1500 catalog IDs. Duplicate IDs are removed.",
      "docs.formatHelp": "Optional. conf for WireGuard or json for an Xray outbound object; defaults to conf.",
      "docs.payload": "Request body · request.json",
      "docs.request": "Request example",
      "docs.payloadHelp": "Replace the placeholders and save the body as request.json with private file permissions. The command reads that file; do not paste real keys into shell history.",
      "docs.exportResult": "One unique ID returns a single file. Multiple unique IDs return a ZIP. Xray JSON is an outbound object, not a complete Xray configuration.",
      "docs.healthHelp": "Checks that the authenticated panel and its interface files are available. A successful response has status ok.",
      "docs.errorIntro": "Errors return a JSON detail field. Common HTTP status codes:",
      "docs.status": "Status",
      "docs.error400": "Invalid private key or export format.",
      "docs.error401": "Sign in again or check the panel credentials.",
      "docs.error403": "Missing or incorrect X-SurfPanel header.",
      "docs.error404": "Unknown server ID; refresh the catalog.",
      "docs.error413": "Request body is missing its length or is larger than 128 KiB.",
      "docs.error422": "Invalid request fields.",
      "docs.error502": "The provider catalog is temporarily unavailable.",
      "docs.schemaHelp": "The machine-readable OpenAPI schema remains available at /api/schema for API tools.",
      'settings.language': 'Language', 'theme.light': 'Light mode', 'theme.dark': 'Dark mode',
      'login.pageTitle': 'Sign in · SurfPanel', 'dashboard.pageTitle': 'SurfPanel · WireGuard',
      'login.instance': 'Your private workspace', 'login.step': '01 / SIGN IN',
      'login.welcome': 'Welcome back', 'login.heading': 'Sign in to your panel',
      'login.intro': 'Manage your keys and build your next configuration.',
      'login.username': 'Username', 'login.password': 'Password', 'login.passwordPlaceholder': 'Your panel password',
      'login.showPassword': 'Show password', 'login.hidePassword': 'Hide password',
      'login.capsLock': 'Caps Lock is on.', 'login.submit': 'Sign in', 'login.loading': 'Signing in…',
      'login.requiredUser': 'Enter your username.', 'login.requiredPassword': 'Enter your password.',
      'login.invalid': 'The username or password is incorrect. Please try again.',
      'login.limited': 'Too many attempts. Wait a moment before trying again.',
      'login.retry': 'Try again in {seconds}s', 'login.failed': 'Could not sign in. Please try again shortly.',
      'login.network': 'Could not reach the panel. Check your connection and try again.',
      'login.note': 'Use the username and password displayed at the end of installation.',
      'login.noScript': 'Enable JavaScript in your browser to sign in.',
      'login.tagline': 'YOUR CONNECTION. YOUR CONTROL.', 'login.heroOne': 'One sign-in.',
      'login.heroTwo': 'Every destination', 'login.heroIntro': 'Manage your keys, choose a location and build your next configuration.',
      'login.heroFoot': 'From location to configuration', 'login.allInOne': 'ALL IN ONE PLACE',
      'login.frankfurt': 'Frankfurt', 'login.amsterdam': 'Amsterdam', 'login.endpoint': 'WIREGUARD ENDPOINT',
      'login.footer': 'Independent WireGuard utility', 'login.adminOnly': 'Panel administrator access',
      'nav.overview': 'Overview', 'nav.accounts': 'Account keys', 'nav.locations': 'Locations',
      'nav.schema': 'API reference', 'nav.logout': 'Sign out', 'nav.hosted': 'Self-hosted', 'nav.instance': 'Your panel instance',
      'dashboard.eyebrow': 'CONTROL CENTER / SURFSHARK', 'dashboard.heading': 'WireGuard dashboard',
      'dashboard.refresh': 'Refresh servers', 'stats.clusters': 'PUBLIC CLUSTERS',
      'stats.countries': 'COUNTRIES', 'stats.static': 'STATIC CLUSTERS', 'stats.selected': 'SELECTED',
      'accounts.heading': 'WireGuard keys',
      'accounts.session': 'This tab only', 'accounts.label': 'Key label (optional)', 'accounts.labelPlaceholder': 'e.g. Main account',
      'accounts.privateKey': 'WireGuard private key', 'accounts.keyPlaceholder': 'Paste your private key',
      'accounts.add': '+ Add key', 'accounts.active': 'Selected key', 'accounts.none': 'No key selected',
      'accounts.remove': 'Remove key',
      'accounts.remember': 'Remember keys after a page reload',
      'accounts.remembered': 'Keys will be restored after a reload in this tab.',
      'accounts.forgotten': 'Saved keys removed. Current keys are active until you reload.',
      'accounts.storageUnavailable': 'The browser could not save keys for reload. You can use them on this page.',
      'accounts.storageClearFailed': 'The browser could not clear the saved keys. Clear site data to remove them.',
      'accounts.defaultName': 'Key {number}',
      'accounts.missingKey': 'Paste your WireGuard private key first.',
      'accounts.invalidKey': 'Paste the Private key from Surfshark or the PrivateKey line from your WireGuard configuration.',
      'accounts.keyAdded': 'Key added and selected.',
      'accounts.keyRemoved': 'Key removed.',
      'catalog.heading': 'Public server catalog',
      'catalog.results': '{count} results', 'catalog.search': 'Search locations…', 'catalog.searchLabel': 'Search locations',
      'catalog.typeLabel': 'Server type', 'catalog.allTypes': 'All types', 'catalog.standard': 'Standard',
      'catalog.static': 'Static IP', 'catalog.formatLabel': 'Export format', 'catalog.conf': 'WireGuard (.conf)',
      'catalog.json': 'Xray outbound (.json)', 'catalog.exportSelected': '↓ Export selected',
      'catalog.exportAll': '↓ All filtered', 'catalog.selectAll': 'Select all filtered servers',
      'catalog.countryCountSingle': '{count} location', 'catalog.countryCount': '{count} locations',
      'catalog.unknownCountry': 'Other locations',
      'catalog.selectCountry': 'Select all matching servers in {country}',
      'catalog.selectCountryResults': 'Select all matching servers in this country',
      'table.selection': 'SELECT',
      'table.location': 'LOCATION', 'table.endpoint': 'ENDPOINT', 'table.type': 'TYPE', 'table.load': 'LOAD',
      'table.actions': 'ACTIONS', 'table.select': 'Select {location} ({type})', 'table.view': 'View',
      'table.empty': 'No matching locations. Refresh or change the filters.',
      'selection.count': '{count} selected across all filters', 'selection.protocol': 'UDP / 51820 · IPv4 tunnel',
      'footer.notice': 'SurfPanel is independent and is not affiliated with Surfshark. Exported files contain private keys.',
      'preview.heading': 'Configuration preview', 'preview.close': 'Close', 'preview.copy': 'Copy configuration',
      'preview.text': 'Configuration text', 'preview.copied': 'Configuration copied.',
      'preview.manualCopy': 'The full text is selected. Use your browser’s Copy command or press Ctrl+C (⌘+C on Mac).',
      'status.loading': 'Fetching the public server catalog…',
      'status.loaded': '{count} public clusters · Updated {updated}', 'status.partial': 'Some catalog sources could not be refreshed.',
      'status.providerError': 'The public catalog is unavailable (HTTP {code}). Try refreshing shortly.',
      'status.needKey': 'Add and select a registered WireGuard private key first.',
      'status.exported': 'Export prepared for {count} cluster(s).', 'status.exportFailed': 'Export failed (HTTP {code}).',
      'status.keyInvalid': 'The WireGuard private key is invalid.', 'status.unknownServer': 'A location has changed. Refresh the server list.',
      'status.expired': 'Your session expired. Please sign in again.', 'status.logoutFailed': 'Sign out failed. Please try again.',
      'status.network': 'Could not reach the panel. Check your connection and try again.',
    },
    fa: {
      "docs.pageTitle": "راهنمای API · SurfPanel",
      "docs.back": "بازگشت به داشبورد",
      "docs.heading": "راهنمای API پنل SurfPanel",
      "docs.intro": "اسکریپت‌ها و برنامه‌هایت را به پنل خودت متصل کن.",
      "docs.raw": "مشخصات OpenAPI به صورت JSON",
      "docs.scope": "این راهنمای API پنل SurfPanel خودت است؛ مربوط به API حساب Surfshark یا واردکردن توکن حساب نیست.",
      "docs.contents": "در این صفحه",
      "docs.start": "شروع استفاده",
      "docs.authentication": "احراز هویت",
      "docs.catalog": "فهرست سرورها",
      "docs.export": "دریافت کانفیگ",
      "docs.health": "سلامت پنل",
      "docs.errors": "خطاها و پاسخ‌ها",
      "docs.base": "آدرس پایه",
      "docs.baseHelp": "آدرس پنل خودت را به عنوان آدرس پایه استفاده کن. مثال‌های پایین از آدرس همین پنل استفاده می‌کنند.",
      "docs.startHelp": "برای استفادهٔ عادی، فهرست سرورها و خروجی کانفیگ در داشبورد در دسترس‌اند. این API برای اتصال اسکریپت یا برنامهٔ دیگر است.",
      "docs.authHelp": "مرورگر از نشست ورود فعلی استفاده می‌کند. اسکریپت‌ها می‌توانند نام کاربری و رمز پنل را با روش HTTP Basic ارسال کنند.",
      "docs.authPrompt": "به جای YOUR_PANEL_USERNAME نام کاربری پنل خودت را بگذار. curl رمز را جداگانه می‌پرسد تا داخل دستور قرار نگیرد.",
      "docs.postHeader": "تمام درخواست‌های POST به هدر X-SurfPanel: 1 هم نیاز دارند.",
      "docs.transport": "رمز و کلید خصوصی را از طریق HTTPS یا تونل SSH ارسال کن. HTTP آن‌ها را رمزنگاری نمی‌کند.",
      "docs.catalogHelp": "فهرست عمومی Surfshark را برمی‌گرداند. برای دیدن آن، توکن حساب یا کلید خصوصی لازم نیست؛ احراز هویت خود پنل همچنان ضروری است.",
      "docs.parameter": "پارامتر",
      "docs.type": "نوع",
      "docs.description": "توضیح",
      "docs.refreshHelp": "اختیاری؛ برای دریافت دوبارهٔ فهرست از ارائه‌دهنده، true بگذار. مقدار پیش‌فرض false است.",
      "docs.response": "نمونهٔ پاسخ",
      "docs.copy": "کپی",
      "docs.copied": "کپی شد",
      "docs.selectCopy": "کپی خودکار در دسترس نیست. متن مثال را انتخاب و دستی کپی کن.",
      "docs.exportHelp": "با کلید خصوصی‌ای که قبلاً در Surfshark ثبت شده، فایل وایرگارد یا Xray می‌سازد. شناسه‌ها را از پاسخ فهرست سرورها بردار.",
      "docs.keyHelp": "ضروری؛ کلید خصوصی ثبت‌شدهٔ WireGuard با طول ۳۲ بایت و فرمت Base64.",
      "docs.idsHelp": "ضروری؛ آرایه‌ای شامل ۱ تا ۱۵۰۰ شناسه از فهرست سرورها. شناسه‌های تکراری حذف می‌شوند.",
      "docs.formatHelp": "اختیاری؛ conf برای وایرگارد و json برای یک outbound از Xray. مقدار پیش‌فرض conf است.",
      "docs.payload": "بدنهٔ درخواست · request.json",
      "docs.request": "نمونهٔ درخواست",
      "docs.payloadHelp": "مقدارهای نمونه را عوض کن و بدنه را در فایل request.json با مجوز خصوصی ذخیره کن. دستور، فایل را می‌خواند؛ کلید واقعی را داخل تاریخچهٔ شل وارد نکن.",
      "docs.exportResult": "یک شناسهٔ یکتا، یک فایل برمی‌گرداند؛ چند شناسهٔ یکتا، فایل ZIP می‌دهند. خروجی Xray فقط یک outbound است و کانفیگ کامل Xray نیست.",
      "docs.healthHelp": "در دسترس بودن پنل و فایل‌های رابط را پس از احراز هویت بررسی می‌کند. پاسخ موفق دارای status برابر ok است.",
      "docs.errorIntro": "خطاها به صورت JSON و با فیلد detail برمی‌گردند. کدهای رایج HTTP:",
      "docs.status": "کد",
      "docs.error400": "کلید خصوصی یا نوع خروجی معتبر نیست.",
      "docs.error401": "دوباره وارد شو یا اطلاعات ورود پنل را بررسی کن.",
      "docs.error403": "هدر X-SurfPanel وجود ندارد یا درست نیست.",
      "docs.error404": "شناسهٔ سرور پیدا نشد؛ فهرست را به‌روز کن.",
      "docs.error413": "طول بدنه مشخص نیست یا بدنه بیشتر از ۱۲۸ کیبی‌بایت است.",
      "docs.error422": "فیلدهای درخواست معتبر نیستند.",
      "docs.error502": "فهرست ارائه‌دهنده موقتاً در دسترس نیست.",
      "docs.schemaHelp": "نسخهٔ OpenAPI قابل استفاده برای ابزارها همچنان در مسیر /api/schema در دسترس است.",
      'settings.language': 'زبان', 'theme.light': 'حالت روشن', 'theme.dark': 'حالت تیره',
      'login.pageTitle': 'ورود به SurfPanel', 'dashboard.pageTitle': 'SurfPanel · داشبورد وایرگارد',
      'login.instance': 'فضای اختصاصی شما', 'login.step': '۰۱ / ورود به پنل',
      'login.welcome': 'خوش برگشتی', 'login.heading': 'وارد پنل خودت شو',
      'login.intro': 'کلیدهایت را مدیریت کن و کانفیگ بعدی را بساز.',
      'login.username': 'نام کاربری', 'login.password': 'رمز عبور', 'login.passwordPlaceholder': 'رمز عبور پنل',
      'login.showPassword': 'نمایش رمز عبور', 'login.hidePassword': 'پنهان کردن رمز عبور',
      'login.capsLock': 'کلید Caps Lock روشن است.', 'login.submit': 'ورود به پنل', 'login.loading': 'در حال ورود…',
      'login.requiredUser': 'نام کاربری را وارد کن.', 'login.requiredPassword': 'رمز عبور را وارد کن.',
      'login.invalid': 'نام کاربری یا رمز عبور درست نیست. دوباره بررسی کن.',
      'login.limited': 'تعداد تلاش‌ها زیاد شده است. کمی صبر کن و دوباره وارد شو.',
      'login.retry': 'تلاش دوباره پس از {seconds} ثانیه', 'login.failed': 'ورود انجام نشد. چند لحظه دیگر دوباره تلاش کن.',
      'login.network': 'ارتباط با پنل برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.',
      'login.note': 'نام کاربری و رمز همان اطلاعاتی است که در پایان نصب پنل نمایش داده شد.',
      'login.noScript': 'برای ورود، JavaScript مرورگر را فعال کنید.',
      'login.tagline': 'اتصال تو، در اختیار تو', 'login.heroOne': 'یک ورودی.',
      'login.heroTwo': 'همهٔ مسیرها', 'login.heroIntro': 'کلیدهایت را مدیریت کن، مقصدت را انتخاب کن و کانفیگ بعدی را بساز.',
      'login.heroFoot': 'از انتخاب مقصد تا خروجی کانفیگ', 'login.allInOne': 'همه‌چیز در یک پنل',
      'login.frankfurt': 'فرانکفورت', 'login.amsterdam': 'آمستردام', 'login.endpoint': 'مقصد وایرگارد',
      'login.footer': 'ابزار مستقل وایرگارد', 'login.adminOnly': 'دسترسی فقط برای مدیر پنل',
      'nav.overview': 'نمای کلی', 'nav.accounts': 'کلیدهای حساب', 'nav.locations': 'موقعیت‌ها',
      'nav.schema': 'راهنمای API', 'nav.logout': 'خروج از حساب', 'nav.hosted': 'میزبانی شخصی', 'nav.instance': 'نسخهٔ اختصاصی شما',
      'dashboard.eyebrow': 'مرکز مدیریت / SURFSHARK', 'dashboard.heading': 'داشبورد وایرگارد',
      'dashboard.refresh': 'به‌روزرسانی سرورها', 'stats.clusters': 'کلاسترهای عمومی',
      'stats.countries': 'کشورها', 'stats.static': 'کلاسترهای استاتیک', 'stats.selected': 'انتخاب‌شده',
      'accounts.heading': 'کلیدهای وایرگارد',
      'accounts.session': 'فقط همین تب', 'accounts.label': 'نام کلید (اختیاری)', 'accounts.labelPlaceholder': 'مثلاً حساب اصلی',
      'accounts.privateKey': 'کلید خصوصی WireGuard', 'accounts.keyPlaceholder': 'کلید خصوصی را اینجا بچسبان',
      'accounts.add': '+ افزودن کلید', 'accounts.active': 'کلید انتخاب‌شده', 'accounts.none': 'کلیدی انتخاب نشده',
      'accounts.remove': 'حذف کلید',
      'accounts.remember': 'کلیدها را بعد از رفرش به خاطر بسپار',
      'accounts.remembered': 'بعد از رفرش همین تب، کلیدها برمی‌گردند.',
      'accounts.forgotten': 'نسخهٔ ذخیره‌شده پاک شد. کلیدهای فعلی تا رفرش صفحه فعال‌اند.',
      'accounts.storageUnavailable': 'مرورگر نتوانست کلیدها را برای رفرش ذخیره کند. هنوز می‌توانی در همین صفحه از آن‌ها استفاده کنی.',
      'accounts.storageClearFailed': 'مرورگر نتوانست کلیدهای ذخیره‌شده را پاک کند. برای حذفشان، داده‌های این سایت را پاک کن.',
      'accounts.defaultName': 'کلید {number}',
      'accounts.missingKey': 'اول کلید خصوصی وایرگارد را بچسبان.',
      'accounts.invalidKey': 'مقدار Private key را از Surfshark یا خط PrivateKey را از فایل کانفیگ وایرگارد کپی کن.',
      'accounts.keyAdded': 'کلید اضافه و انتخاب شد.',
      'accounts.keyRemoved': 'کلید حذف شد.',
      'catalog.heading': 'فهرست عمومی سرورها',
      'catalog.results': '{count} نتیجه', 'catalog.search': 'جست‌وجوی موقعیت‌ها…', 'catalog.searchLabel': 'جست‌وجوی موقعیت‌ها',
      'catalog.typeLabel': 'نوع سرور', 'catalog.allTypes': 'همهٔ انواع', 'catalog.standard': 'معمولی',
      'catalog.static': 'IP ثابت', 'catalog.formatLabel': 'نوع خروجی', 'catalog.conf': 'وایرگارد (.conf)',
      'catalog.json': 'خروجی Xray (.json)', 'catalog.exportSelected': '↓ خروجی انتخاب‌شده‌ها',
      'catalog.exportAll': '↓ همهٔ نتایج فیلتر', 'catalog.selectAll': 'انتخاب همهٔ سرورهای فیلترشده',
      'catalog.countryCountSingle': '{count} موقعیت', 'catalog.countryCount': '{count} موقعیت',
      'catalog.unknownCountry': 'موقعیت‌های دیگر',
      'catalog.selectCountry': 'انتخاب همهٔ سرورهای مطابق فیلتر در {country}',
      'catalog.selectCountryResults': 'انتخاب همهٔ نتایج این کشور',
      'table.selection': 'انتخاب',
      'table.location': 'موقعیت', 'table.endpoint': 'آدرس سرور', 'table.type': 'نوع', 'table.load': 'بار سرور',
      'table.actions': 'عملیات', 'table.select': 'انتخاب {location} ({type})', 'table.view': 'پیش‌نمایش',
      'table.empty': 'موقعیتی پیدا نشد. فیلتر را تغییر بده یا فهرست را به‌روز کن.',
      'selection.count': '{count} سرور در همهٔ فیلترها انتخاب شده', 'selection.protocol': 'UDP / 51820 · تونل IPv4',
      'footer.notice': 'SurfPanel ابزاری مستقل است و وابسته به Surfshark نیست. فایل‌های خروجی حاوی کلید خصوصی هستند.',
      'preview.heading': 'پیش‌نمایش کانفیگ', 'preview.close': 'بستن', 'preview.copy': 'کپی کانفیگ',
      'preview.text': 'متن کانفیگ', 'preview.copied': 'کانفیگ کپی شد.',
      'preview.manualCopy': 'همهٔ متن انتخاب شد. از منوی مرورگر «کپی» را بزن یا Ctrl+C (در مک ⌘+C) را فشار بده.',
      'status.loading': 'در حال دریافت فهرست عمومی سرورها…',
      'status.loaded': '{count} کلاستر عمومی · به‌روزرسانی {updated}', 'status.partial': 'به‌روزرسانی بخشی از منابع فهرست انجام نشد.',
      'status.providerError': 'فهرست عمومی در دسترس نیست (HTTP {code}). کمی بعد دوباره به‌روز کن.',
      'status.needKey': 'ابتدا یک کلید خصوصی ثبت‌شدهٔ وایرگارد اضافه و انتخاب کن.',
      'status.exported': 'خروجی برای {count} کلاستر آماده شد.', 'status.exportFailed': 'ساخت خروجی انجام نشد (HTTP {code}).',
      'status.keyInvalid': 'کلید خصوصی وایرگارد معتبر نیست.', 'status.unknownServer': 'یکی از موقعیت‌ها تغییر کرده است. فهرست سرورها را به‌روز کن.',
      'status.expired': 'نشست تو منقضی شده است. دوباره وارد شو.', 'status.logoutFailed': 'خروج از حساب انجام نشد. دوباره تلاش کن.',
      'status.network': 'ارتباط با پنل برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.',
    },
  };
  function stored(key, fallback) { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } }
  let language = stored('surfpanel.language', 'fa');
  let theme = stored('surfpanel.theme', 'dark');
  if (!['fa', 'en'].includes(language)) language = 'fa';
  if (!['light', 'dark'].includes(theme)) theme = 'dark';
  function t(key, values = {}) {
    const value = messages[language][key] ?? messages.en[key] ?? key;
    return value.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
  }
  function number(value) { return new Intl.NumberFormat(language === 'fa' ? 'fa-IR' : 'en-US').format(value); }
  function save(key, value) { try { localStorage.setItem(key, value); } catch { /* Preferences remain usable without storage. */ } }
  function apply() {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    for (const [attribute, data] of [['placeholder', 'i18nPlaceholder'], ['aria-label', 'i18nAria'], ['title', 'i18nTitle']]) {
      document.querySelectorAll(`[data-${data.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`).forEach(el => { el.setAttribute(attribute, t(el.dataset[data])); });
    }
    document.querySelectorAll('[data-language-select]').forEach(el => { el.value = language; });
    document.querySelectorAll('[data-theme-toggle]').forEach(el => {
      const label = t(theme === 'dark' ? 'theme.light' : 'theme.dark');
      el.setAttribute('aria-label', label);
      el.title = label;
      const text = el.querySelector('[data-theme-label]');
      if (text) text.textContent = label;
    });
    if (document.body?.dataset.page) document.title = t(document.body.dataset.page + '.pageTitle');
    document.dispatchEvent(new CustomEvent('surfpanel:preferences', {detail: {language, theme}}));
  }
  window.SurfUI = {
    t, number,
    rememberedKeysStorageKey: 'surfpanel.rememberedKeys.v1',
    get language() { return language; },
    get theme() { return theme; },
  };
  // Runs before styles load to avoid a flash of the wrong theme or direction.
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = theme;
  document.addEventListener('DOMContentLoaded', apply);
  document.addEventListener('change', event => {
    if (event.target.matches('[data-language-select]') && ['fa', 'en'].includes(event.target.value)) {
      language = event.target.value; save('surfpanel.language', language); apply();
    }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-theme-toggle]')) {
      theme = theme === 'dark' ? 'light' : 'dark'; save('surfpanel.theme', theme); apply();
    }
  });
  window.addEventListener('storage', event => {
    if (event.key === 'surfpanel.language' && ['fa', 'en'].includes(event.newValue)) { language = event.newValue; apply(); }
    if (event.key === 'surfpanel.theme' && ['light', 'dark'].includes(event.newValue)) { theme = event.newValue; apply(); }
  });
})();
