# ۳پایه | 3paye

سایت و اپلیکیشن «۳پایه» — خدمات مهندسی و پیمانکاری، ارزیابی فنی، مشاورهٔ قرارداد و خرید، فروش، رهن و اجارهٔ ملک در تبریز.
یک اپ **React + TypeScript + Vite** به‌صورت **PWA**، دوزبانه (فارسی راست‌به‌چپ / انگلیسی)، با بک‌اند **Supabase** و توابع سرورلس.

> دامنه: `3paye.ir` · آدرس ایمیل دفتر: `SehPaye@gmail.com` · شهر: تبریز

---

## فهرست

- [وضعیت پروژه](#وضعیت-پروژه)
- [پشتهٔ فناوری](#پشتهٔ-فناوری)
- [امکانات](#امکانات)
- [راه‌اندازی سریع](#راه‌اندازی-سریع)
- [متغیرهای محیطی](#متغیرهای-محیطی)
- [اسکریپت‌ها](#اسکریپتها)
- [ساختار پروژه](#ساختار-پروژه)
- [بک‌اند](#بکاند)
- [استقرار (Deploy)](#استقرار-deploy)
- [امنیت](#امنیت)
- [کارهای باقی‌مانده](#کارهای-باقیمانده)

---

## وضعیت پروژه

کد کامل و قابل بیلد است. سه حالت اجرا دارد:

| حالت | شرط | منبع داده |
|---|---|---|
| **دمو** (پیش‌فرض توسعه) | `VITE_SUPABASE_URL` خالی یا برابر `https://example.supabase.co` | `scripts/demo-data.ts` — داده‌های نمونه، بدون دیتابیس |
| **توسعه با Supabase** | هر سه کلید `NEXT_PUBLIC_SUPABASE_URL`، `NEXT_PUBLIC_SUPABASE_ANON_KEY`، `SUPABASE_SERVICE_ROLE_KEY` ست شده باشند | دیتابیس واقعی |
| **پروداکشن** | بیلد + `scripts/render-server.mjs` (یا Vercel) | دیتابیس واقعی |

در حالت دمو فقط مسیرهای `catalog`، `estates`، `account`، `leads` و `reference` پاسخ می‌دهند؛ `team`، `publications` و `upload` نیاز به کلید واقعی دارند.

---

## پشتهٔ فناوری

- **React 19** + **TypeScript 5.9** + **Vite 7** (`@vitejs/plugin-react`)
- **Tailwind CSS 4** (از طریق `@tailwindcss/vite`)
- **Supabase** — Postgres، Auth، Storage (`@supabase/supabase-js`)
- **lucide-react** (آیکون)، **qrcode.react** (QR)، **sharp** (پردازش تصویر در سرور)
- فونت‌ها: **Vazirmatn** (فارسی) و **Manrope** (لاتین) — `@fontsource-variable`، یعنی فونت‌ها self-host هستند و از CDN لود نمی‌شوند
- **PWA**: `public/manifest.webmanifest`، `public/sw.js`، `public/offline.html`، آیکون‌های `public/icons/`

---

## امکانات

**سایت عمومی**
- صفحهٔ اصلی با هیرو، خدمات (مهندسی، ارزیابی فنی، مشاورهٔ قرارداد، املاک)، معرفی تیم (یوسف زینالی، رامین نجفی)
- فهرست املاک با فیلتر، مرتب‌سازی، ذخیرهٔ ملک، مقایسهٔ چند ملک
- فرم درخواست/تماس با تولید کد رهگیری و «رسید» قابل پیگیری (`RecordDesk`)
- دستیار گفت‌وگو (`Assistant`)، راهنمای خدمات، صفحات حریم خصوصی
- دوزبانهٔ کامل با دیکشنری درون‌خطی (`t('فارسی','English')`) و سوییچ `dir=rtl|ltr`

**ناحیهٔ کاربر و میزکار**
- ورود/ثبت‌نام با ایمیل و رمز، بازیابی رمز، ورود با گوگل، تنظیمات امنیتی حساب
- میزکار تیم با نقش‌ها: `manager` (مدیر) و `member`؛ کاربر تازه اول `pending` است تا مدیر تأیید کند
- ویرایشگر آگهی، مدیریت سرنخ‌ها (لیدها)، فرم خریدار، صف انتشار در کانال‌ها (اینستاگرام و…)، پذیرش تیم با QR
- آپلود عکس با پردازش سمت سرور (`sharp`) و لینک‌های امضاشدهٔ کوتاه‌مدت برای باکت خصوصی

---

## راه‌اندازی سریع

```bash
# ۱. نصب وابستگی‌ها (همان فلگی که vercel.json استفاده می‌کند)
npm install --ignore-scripts

# ۲. متغیرهای محیطی
cp .env.example .env.local     # مقادیر واقعی را بگذارید؛ برای دمو می‌توانید خالی بگذارید

# ۳. اجرا
npm run dev                    # http://localhost:5173
```

برای بیلد پروداکشن:

```bash
npm run build                  # tsc -b && vite build  → dist/
npm run start                  # سرو کردن dist/ + API با Node، روی $PORT
```

> `npm run build` حتماً به `VITE_SUPABASE_URL` نیاز دارد (پلاگین CSP در `vite.config.ts` از آن origin می‌سازد). در حالت دمو همان `https://example.supabase.co` کافی است.

---

## متغیرهای محیطی

توضیح کامل در `.env.example`. خلاصه:

| متغیر | سمت | اجباری | کاربرد |
|---|---|---|---|
| `VITE_SUPABASE_URL` | کلاینت | بله | آدرس پروژهٔ Supabase |
| `VITE_SUPABASE_ANON_KEY` | کلاینت | بله | کلید عمومی (anon) |
| `NEXT_PUBLIC_SUPABASE_URL` | سرور | بله | همان URL برای هندلرهای `api/` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | سرور | بله | همان anon key برای `api/` |
| `SUPABASE_SERVICE_ROLE_KEY` | سرور | بله | کلید سرویس — RLS را دور می‌زند، **هرگز در کلاینت نگذارید** |
| `VITE_GOOGLE_CLIENT_ID` | کلاینت | خیر | ورود با گوگل |
| `VITE_GOOGLE_AUTH_PROXY` | کلاینت | خیر | آدرس بازگشت OAuth |
| `FULLSTACK_PROJECT_REF` | سرور | خیر | بیدارکردن دیتابیس خواب‌رفته |
| `FULLSTACK_RESTORE_API_URL` | سرور | خیر | API بازیابی دیتابیس |
| `PORT` | سرور | خیر | پورت `scripts/render-server.mjs` (پیش‌فرض ۱۰۰۰۰) |

پیشوندهای مجاز در Vite: `VITE_` و `NEXT_PUBLIC_` (در `envPrefix` تنظیم شده). در بیلد، هر متغیری که با این دو پیشوند شروع شود به‌صورت `process.env.*` هم تزریق می‌شود تا هندلرهای سرور در محیط Vercel کار کنند.

---

## اسکریپت‌ها

| دستور | کار |
|---|---|
| `npm run dev` | Vite + پلاگین `dev-api` روی `0.0.0.0:5173` (API دمو/واقعی هم‌زمان) |
| `npm run build` | `tsc -b` (typecheck) سپس بیلد Vite در `dist/` |
| `npm run start` | سرور Node برای `dist/` + مسیرهای `/api/*` + `/healthz` |
| `npm run preview` | پیش‌نمایش بیلد با Vite |
| `npm run lint` | ESLint 9 (flat config) |

---

## ساختار پروژه

```
api/            توابع سرورلس (Vercel-style handler): account, catalog, estates,
                leads, publications, reference, team, upload
                + db-client.js (کلاینت سرویس) و db-wake.js (بیدارکردن دیتابیس)
server/         منطق مشترک سرور: activity, intake, office, photos, publication,
                records, security (احراز هویت، rate-limit، HMAC)
shared/         کد مشترک سرور/کلاینت (intake, sensitive)
src/
  components/   کامپوننت‌های UI (Hero, Properties, Workspace, Manager, Assistants, …)
  contexts/     AuthContext, Office (state مرکزی)، useUpdates، useTeamTimeout
  lib/          api, supabase, googleAuth, photos, insights, install (PWA), types
  styles/       CSS بخش‌ها (manager, intake, studio, panels, guides, install)
scripts/        dev-api.ts (پلاگین API در dev)، demo-data.ts، tabriz-areas.ts،
                render-server.mjs (سرور پروداکشن)
public/         تصاویر تبریز و املاک (webp)، manifest، service worker، آیکون‌ها
```

---

## بک‌اند

**جداول Supabase** که کد به آن‌ها تکیه دارد:

| جدول | کاربرد |
|---|---|
| `estates` | آگهی‌های ملک (`state`: `public`/…) |
| `inquiries` | سرنخ‌ها/درخواست‌های مشتری با کد رهگیری |
| `estate_saves` | املاک ذخیره‌شدهٔ کاربر |
| `office_catalog` | دیکشنری مرجع (خدمات، ویژگی‌ها، مراحل، کانال‌ها…) |
| `team_access` | اعضای تیم و نقش‌شان (`manager` / `member` / `pending`) |
| `publication_queue` | صف انتشار در کانال‌ها با وضعیت و نسخه |

**Storage**: باکت خصوصی `listing-media-private` برای عکس آگهی‌ها؛ نمایش با لینک امضاشدهٔ ۱۰ دقیقه‌ای.

**سیاست نوشتن**: هر رکورد با `version` و `stamp` (امضای HMAC با `SUPABASE_SERVICE_ROLE_KEY`) مهر می‌شود؛ یعنی دستکاری مستقیم از سمت کلاینت بی‌اثر است و به‌روزرسانی‌ها با کنترل نسخه انجام می‌شود.

**مسیرهای API** (همه زیر `/api/`): `account`, `catalog`, `estates`, `leads`, `publications`, `reference`, `team`, `upload`. در پروداکشن `/healthz` هم برای health check هست.

---

## استقرار (Deploy)

**Vercel** — `vercel.json` فقط `installCommand: npm install --ignore-scripts` را ست می‌کند؛ بقیه پیش‌فرض است. متغیرهای محیطی را در Project Settings اضافه کنید.

**سرور Node** (Render و مانند آن):
```bash
npm run build
npm run start          # روی $PORT گوش می‌دهد، 0.0.0.0
```
سرور خودش `Content-Type`، `nosniff`، کش دارایی‌های هش‌دار و محدودیت حجم بدنه (۲.۷ مگابایت) را اعمال می‌کند.

---

## امنیت

- **CSP سخت‌گیرانه** فقط در بیلد پروداکشن تزریق می‌شود (`vite.config.ts`): `default-src 'self'`، بدون `unsafe-inline` برای اسکریپت، `connect-src` محدود به origin خودی + Supabase (+ `wss:`)، `img-src` فقط self/داده/باکت Supabase، و **حذف هر اسکریپت inline** از HTML.
- `SUPABASE_SERVICE_ROLE_KEY` فقط در `api/` و `server/` استفاده می‌شود؛ هیچ کلیدی در مخزن کامیت نشده است.
- ورودی‌ها در `server/security.js` اعتبارسنجی می‌شوند: بررسی `Origin`، rate-limit بر اساس IP هش‌شدهٔ HMAC، تأیید ایمیل/گوگل و بررسی نقش عضو تیم.
- `meta referrer = no-referrer` و `Content-Security-Policy` پایه در `index.html`.

---

## کارهای باقی‌مانده

- [ ] تست خودکار (هیچ تستی در پروژه نیست؛ `tsc -b` تنها شبکهٔ اطمینان است)
- [ ] مستندسازی نقشهٔ Supabase / SQL مهاجرت‌ها در مخزن
- [ ] پوشش دمو برای `team`، `publications` و `upload`
- [ ] یکسان‌سازی پایان خط‌ها (فایل‌های فعلی CRLF هستند؛ `git diff` را شلوغ می‌کند)
- [ ] افزودن `LICENSE` و اطلاعات تماس حقوقی

---

## English summary

3paye (`3paye.ir`) is a bilingual (fa/en) RTL React 19 + TypeScript + Vite PWA for an engineering-contracting
and real-estate office in Tabriz. Supabase provides Postgres, Auth and a private storage bucket; serverless
handlers under `api/` (mirrored by a plain Node server in `scripts/render-server.mjs`) enforce roles, rate limits
and HMAC-signed records. `npm install --ignore-scripts` → `npm run dev` runs the whole app against demo data
with no database; real Supabase credentials switch it to live mode. See `.env.example` for every variable.
