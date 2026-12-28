[README.md](https://github.com/user-attachments/files/36912282/README.md)
<a id="english"></a>

# Personal Finance & Work Time Tracker · محفظتي

**English** · [العربية](#arabic)

An offline-first Progressive Web App (PWA) for tracking personal money in two currencies (Syrian pound and US dollar) together with work hours, wages, advances and bonuses. It also tracks debts and savings circles ("associations" / *jam'iyyat*). Everything is stored on the device in IndexedDB. Optionally it syncs to **your own** Google Sheet through a Google Apps Script web app and keeps scheduled backups in your Google Drive. There is no third-party backend and no account.

The UI is Arabic (RTL) by default and also available in English (LTR), with light and dark themes. It is built for phones (Android/Chrome first) and works fully offline after the first load.

> Status: three releases are done (V1 → V3). All automated tests pass; see [Testing](#testing) and [Known limits](#known-limits).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Deploying](#deploying)
- [Google Sheets sync (optional)](#google-sheets-sync-optional)
- [Backups](#backups)
- [Upgrading without losing data](#upgrading-without-losing-data)
- [Testing](#testing)
- [Security and privacy](#security-and-privacy)
- [Known limits](#known-limits)
- [Documentation](#documentation)

## Features

**Wallets and money (V1)**
- Two separate wallets (SYP and USD). Income, expenses, categories, opening balances.
- Currency exchange as its own operation, with a rate you enter and an optional fee. Exchanges never count as income or expense. No exchange rates are built in.
- Statistics and charts per period; CSV export for transactions and work days.

**Work time and wages (V1, extended in V2/V3)**
- Clock in/out (overnight shifts handled), breaks, manual days, time corrections.
- Hourly rate is copied onto each day, so changing it never touches earlier days.
- Advances (paid into the wallet immediately by default). At settlement only the **net** is added, so nothing is counted twice; an advance larger than the day's wage carries over to the next days.
- Optional bonus per day (V2). The wage is added to the wallet once, using a stable id derived from the day.
- **Net-wage rounding (V3):** none / down / up, with 0, 1 or 2 decimals. It applies to the net wage only, before it reaches the wallet; hours and rate are untouched; the calculated and the rounded amount are both shown. Each settled day stores the setting it was settled with, so changing the setting later never alters old days.

**Debts (V2, people list in V3)**
- Money you owe and money owed to you, with due dates and partial payments. Status and the remaining amount are derived from the payments; overpaying is refused.
- Debts are not income or expense: they create cash movements that change the wallet only. A switch lets you record an old debt without touching the wallet.
- **People list (V3):** every debt points to a person with a stable id. New names are saved automatically, suggestions appear while typing (ignoring diacritics and alef/ya variants), picking an existing person never creates a duplicate, and renaming a person updates all their debts in one operation. Phone and notes are optional. Old debts are linked to people automatically after the update.

**Associations (V2, flexible in V3)**
- Traditional savings circles: participants, instalment schedule, your turn, expected payout, instalments, payout, net result.
- **Investment associations (V3):** no end date, instalments, participants or turn required. Each payment is recorded independently; profit, loss and withdrawals are entered by you (nothing is assumed). Shows total paid, profit, loss, net result and current recorded value. A paid-in amount is not income, and a recorded profit or loss never moves the wallet.
- **Wallet effect per payment (V3):** "Record the amount in the wallet" is a switch on every payment/payout/withdrawal. Off = documentation only. Real operation dates are kept independently of the entry date, so old payments can be recorded without a second effect on the wallet.
- **Show/hide (V3):** hide the whole associations section from Settings, or hide individual fields of one association (participants, instalments, my turn, dates, amounts, frequency, organizer, notes). Hiding is display-only and never deletes a value.

**Platform**
- Installable PWA, works offline, update banner when a new version is available.
- Arabic RTL / English LTR, light / dark, small-phone layouts (checked down to 320 px).
- Optional PIN lock (PBKDF2-SHA256). It stops casual browsing; it does not encrypt the data.
- Backup and restore (merge or replace), automatic local backups, and optional Google Drive backups.

## Tech stack

| Area | Choice |
|---|---|
| UI | React 19 + TypeScript |
| Build | esbuild (`scripts/build.mjs`), no framework tooling |
| Storage | Raw IndexedDB (database version 3) |
| Offline | Service Worker with a content-hashed cache, Background Sync |
| Cross-tab | BroadcastChannel and Web Locks (`pf-write`, `pf-sync`) |
| Cloud (optional) | Google Apps Script web app writing to Google Sheets and Google Drive |
| Tests | `node:test` via `tsx`, Playwright + Chromium |

Runtime dependencies are only `react` and `react-dom`.

## Architecture

```
src/domain   pure, framework-free business rules (money, ledger, work, debts,
             associations, parties, statistics, validation)
src/data     IndexedDB, actions, sync, backup and restore
src/ui       React screens and components
src/i18n     Arabic and English strings
backend/     Code.gs — the optional Google Apps Script server
```

Principles the code follows:

- **Money is stored as integer minor units**, so there are no floating-point errors.
- **Balances are never stored.** They are computed from the ledger (transactions, exchanges and derived cash movements), so they can always be re-derived and checked.
- **Actions are pure functions** `(data, context, input) => Change[]`, run under a write lock. A user action produces one *change set* that is committed to the local database and the sync outbox in a single transaction.
- **Records are soft-deleted** and carry a version; wallet-affecting rows have deterministic ids (for example the wage of a day), so the same thing cannot be added twice, even from two devices.
- **Derived `movements`** (debt borrow/repay/lend/collect, association payment/payout) are built from their source rows in the same change set, and validation checks they always match.
- **Sync sends whole groups** (a work day with its breaks and wage, a debt with its payments, an association with its instalments and payments) and the server accepts or refuses a group as a unit. Conflicts are never overwritten silently; they are shown so you can keep yours or the cloud's.
- **Migrations are additive.** The IndexedDB upgrades 1 → 2 → 3 only create new stores; no row is rewritten. Backups carry a schema version and older files (V1, V2) are migrated when read.

## Repository layout

```
backend/            Code.gs and appsscript.json (Google Apps Script)
docs/               release reports (Arabic) and the Arabic user guide
public/             index.html, manifest, icons, boot script
scripts/            build.mjs, serve.mjs, icon generator
src/domain/         money.ts, ledger.ts, movements.ts, work.ts, debts.ts, parties.ts,
                    associations.ts, stats.ts, validate.ts, types.ts, ...
src/data/           db.ts, actions.ts, sync.ts, units.ts, backup.ts
src/ui/             pages, forms, settings, charts, store
src/i18n/           ar.json, en.json
src/sw.ts           Service Worker
tests/              unit, property, integration and browser tests
AUDIT.md            audit report (Arabic)
```

## Getting started

Requires a current Node.js LTS (developed and tested with Node 22).

```bash
npm install
npm run build        # writes dist/
npm run preview      # serves dist/ at http://localhost:4173
npm run typecheck    # app and Service Worker
npm test             # unit, property and integration tests
```

`dist/` is a build artifact and is listed in `.gitignore`.

## Deploying

The app is static: publish the **contents** of `dist/` on any HTTPS host. All paths are relative, so it also works from a sub-folder (for example `https://user.github.io/repo/`).

- **Cloudflare Pages:** Workers & Pages → Create → Pages → Upload assets → drag the files inside `dist/`.
- **GitHub Pages:** publish the contents of `dist/` to a branch (or a folder) and enable Pages for it. Because `dist/` is ignored by git, copy its contents to the publishing branch, or remove that line from `.gitignore`.

Open the URL in Chrome on the phone and choose **Install app**. After the first load it works without internet.

## Google Sheets sync (optional)

1. Go to <https://script.google.com> → **New project**, replace the code with `backend/Code.gs`, and paste `backend/appsscript.json` into the manifest (Project Settings → show `appsscript.json`).
2. Run the function `setup` once and grant the permissions (Sheets, Drive). Copy the **secret token** from the execution log. A spreadsheet with all required sheets is created for you.
3. **Deploy → New deployment → Web app**: execute as **me**, access **anyone**. Copy the URL ending with `/exec`.
4. In the app: **Settings → Backup → Connect Google**, paste the URL and the token, then press *Connect and test*.

How it is protected: the URL is public but every request without the token is rejected. The token lives in the script properties and on your device only — never in the app files. If you think it leaked, run `resetToken` and enter the new token in the app. The script validates every record, uses `LockService`, and checks relations (a payment needs its debt, a debt needs its person, a cash movement must match its source) before writing.

The spreadsheet is for reading only: the source of truth is the `json` column of each sheet. Do not edit or delete rows by hand.

After changing `Code.gs`: **Deploy → Manage deployments → Edit → New version** (the URL stays the same).

## Backups

- **Download backup** saves `PersonalFinance_Backup_YYYY-MM-DD.json` with a checksum; tampered, corrupted or newer-than-supported files are rejected.
- **Restore** offers *merge* (no duplicates; a person with the same name is reused) or *replace*. A copy of the current data is saved first and balances are re-checked after restoring.
- **Automatic backups** (daily/weekly) run when the app opens. With Google connected, a time-based trigger also saves to the Drive folder "Personal Finance Backups".

## Upgrading without losing data

1. Take a backup (Settings → Backup → Download).
2. If you use Google sync, paste the new `Code.gs`, run `setup` once (safe, keeps data and the token), then **Manage deployments → Edit → New version**. Update the script **before** using new features; an old script refuses new tables (the data waits on the phone and is not lost).
3. Upload the new contents of `dist/` over the old ones. Open the app and tap **Update** on the banner. IndexedDB upgrades itself; old debts are linked to people after the first sync.

Never use "Clear site data" in the browser unless you have a backup: it deletes the local database.

## Testing

```bash
npm test               # 144 unit, property and integration tests
npm run typecheck
npm run e2e            # full journey in real Chromium with a simulated Google backend
npm run e2e:v2         # debts, associations, bonuses, sync, V1 backup restore
npm run e2e:v3         # V3: associations, people, rounding, connect-to-cloud, EN/dark/320px
npm run e2e:sync       # Service Worker uploads while the app is closed
npm run e2e:pwa        # installability, sub-folder hosting, offline
npm run audit:ui       # tour of every screen: 2 languages × 2 themes × 2 widths
V2_DIST=/path/to/v2/dist npm run e2e:upgrade:v3   # real IndexedDB upgrade 2 → 3
V1_DIST=/path/to/v1/dist npm run e2e:upgrade      # real IndexedDB upgrade 1 → 2
```

Browser tests need Chromium once (`npx playwright install chromium`) and a fresh `npm run build`.

What the suites cover:

- Randomised long chains of operations (including operations that must fail) with invariants checked after every step against an independent model of the wallet: debts, associations (wallet effect, investments, hidden fields), people, wage rounding, backups, and the cloud script.
- Migration: V1 and V2 backups, a V2 sheet upgraded in place by the V3 script, and real IndexedDB upgrades with identical balances.
- The Google script is tested against a simulator of Google's services (`tests/fake-google.ts`) that loads `Code.gs` itself.

See `AUDIT.md` and `docs/V3-RELEASE-AR.md` for the details.

## Security and privacy

- No analytics, no third-party servers. Data stays on the device, plus your own Google account if you connect it.
- No keys or credentials are shipped in the frontend. Financial and work data are never put in `localStorage` (only a theme/language hint).
- Apps Script validates input, uses locks, UUIDs and `created_at` / `updated_at`.
- CSV export neutralises cells that start with `=`, `+`, `-` or `@`.

## Known limits

- The PIN lock deters casual browsing only; it does not encrypt data.
- `Code.gs` was tested on a simulator of Google services, not on Google's servers: after deploying, press *Connect and test* and confirm a new record shows up in the sheet. The app has not been verified on a physical phone.
- Background sync when the app is closed depends on browser support (Chrome on Android supports it); otherwise it syncs on the next open.
- Two devices that create a person with the same name while offline may show a duplicate after syncing. No money is lost; rename one and pick the other in the debts.
- Two offline payments on one debt can together exceed what is left: they are not refused, a warning is shown.
- Settings sync as a single record; changing them on two offline devices produces a conflict you resolve from the Backup page.

## Documentation

- [`docs/V3-RELEASE-AR.md`](docs/V3-RELEASE-AR.md) — V3 release report (Arabic): features, database changes, tests, upgrade steps.
- [`docs/V2-RELEASE-AR.md`](docs/V2-RELEASE-AR.md) — V2 release report (Arabic).
- [`docs/USER-GUIDE-AR.md`](docs/USER-GUIDE-AR.md) — detailed deployment and usage guide (Arabic).
- [`AUDIT.md`](AUDIT.md) — audit report (Arabic).

---

<a id="arabic"></a>

<div dir="rtl">

# محفظتي — إدارة الأموال وتتبع ساعات العمل

[English](#english) · **العربية**

تطبيق ويب تقدمي (PWA) يعمل دون اتصال لإدارة الأموال الشخصية بعملتين (الليرة السورية والدولار) وتتبع ساعات العمل والأجور والسلف والمكافآت، إضافةً إلى الديون والجمعيات. تُحفظ البيانات على جهازك في IndexedDB، واختيارياً تُزامَن مع **ملف Google Sheets الخاص بك** عبر Google Apps Script، مع نسخ احتياطية مجدولة في Google Drive. لا يوجد خادم طرف ثالث ولا حساب.

الواجهة عربية (من اليمين لليسار) افتراضياً، ومتوفرة بالإنجليزية أيضاً، مع ثيمين فاتح وداكن. صُمم للهاتف (أندرويد/Chrome أولاً) ويعمل دون إنترنت بعد أول تحميل.

> الحالة: اكتمل ثلاثة إصدارات (V1 ← V3). كل الاختبارات الآلية ناجحة؛ انظر [الاختبارات](#الاختبارات) و[حدود يجب معرفتها](#حدود-يجب-معرفتها).

## المحتويات

- [المزايا](#المزايا)
- [التقنيات](#التقنيات)
- [البنية](#البنية)
- [هيكل المستودع](#هيكل-المستودع)
- [البدء](#البدء)
- [النشر](#النشر)
- [الربط مع Google Sheets (اختياري)](#الربط-مع-google-sheets-اختياري)
- [النسخ الاحتياطي](#النسخ-الاحتياطي)
- [الترقية دون فقدان البيانات](#الترقية-دون-فقدان-البيانات)
- [الاختبارات](#الاختبارات)
- [الأمان والخصوصية](#الأمان-والخصوصية)
- [حدود يجب معرفتها](#حدود-يجب-معرفتها)
- [التوثيق](#التوثيق)

## المزايا

**المحافظ والأموال (V1)**
- محفظتان منفصلتان (ليرة ودولار). دخل ومصروف وتصنيفات ورصيد افتتاحي.
- التحويل بين العملتين عملية مستقلة بسعر تدخله أنت ورسوم اختيارية، ولا يُحسب دخلاً ولا مصروفاً. لا توجد أسعار صرف مضمنة.
- إحصاءات ومخططات حسب الفترة، وتصدير CSV للعمليات وأيام العمل.

**ساعات العمل والأجور (V1 وتوسّعت في V2/V3)**
- تسجيل حضور وانصراف (الدوام الليلي مدعوم)، فترات استراحة، أيام يدوية، تصحيح الأوقات.
- أجرة الساعة تُنسخ إلى كل يوم، فتغييرها لا يمس الأيام السابقة.
- السلف تدخل المحفظة فور تسجيلها افتراضياً، وعند التسوية يُضاف **الصافي فقط** فلا يُحتسب شيء مرتين؛ والسلفة الأكبر من أجر اليوم يُرحَّل باقيها للأيام التالية.
- مكافأة اختيارية لكل يوم (V2). يُضاف الأجر للمحفظة مرة واحدة بمعرّف ثابت مشتق من اليوم.
- **تقريب صافي الأجر (V3):** بدون تقريب / إلى الأسفل / إلى الأعلى، مع 0 أو 1 أو 2 منزلة عشرية. يُطبَّق على صافي الأجر فقط قبل المحفظة؛ الساعات والأجرة لا تتغير؛ ويُعرض المبلغ المحسوب والمبلغ بعد التقريب. كل يوم مُسوّى يحفظ الإعداد الذي سُوّي به، فتغيير الإعداد لاحقاً لا يغيّر الأيام القديمة.

**الديون (V2، وقائمة الأشخاص في V3)**
- ما عليك وما لك، مع تواريخ استحقاق ودفعات جزئية. الحالة والمتبقي مشتقان من الدفعات، وتُرفض الدفعة الأكبر من المتبقي.
- الدين ليس دخلاً ولا مصروفاً: يُنشئ حركة نقدية تغيّر المحفظة فقط. ويمكن تسجيل دين قديم دون أن يمس المحفظة.
- **قائمة الأشخاص (V3):** كل دين مرتبط بشخص بمعرّف ثابت. الأسماء الجديدة تُحفظ تلقائياً، وتظهر اقتراحات أثناء الكتابة (مع تجاهل التشكيل والفروق بين أ/إ/آ/ا وى/ي)، واختيار شخص موجود لا يُنشئ نسخة مكررة، وتعديل الاسم يحدّث كل ديونه دفعة واحدة. الهاتف والملاحظات اختياريان. تُربط الديون القديمة بالأشخاص تلقائياً بعد التحديث.

**الجمعيات (V2، ومرنة في V3)**
- الجمعية التقليدية: المشاركون وجدول الأقساط ودورك والقبض المتوقع والأقساط والقبض والصافي.
- **الجمعية الاستثمارية (V3):** لا تحتاج تاريخ نهاية ولا أقساطاً ولا مشاركين ولا دوراً. كل دفعة تُسجَّل مستقلة، والأرباح والخسائر والسحوبات تدخلها أنت (لا شيء يُفترض). تعرض إجمالي المدفوع والربح والخسارة والصافي والقيمة الحالية المسجلة. المبلغ المدفوع ليس دخلاً، والربح أو الخسارة المسجلان لا يحرّكان المحفظة.
- **«تسجيل المبلغ في المحفظة» لكل دفعة (V3):** مفتاح على كل دفعة/قبض/سحب؛ مغلق = توثيق فقط. يُحفظ تاريخ العملية الفعلي مستقلاً عن تاريخ الإدخال، فتُسجَّل الدفعات القديمة دون أثر مضاعف.
- **الإظهار والإخفاء (V3):** إخفاء قسم الجمعيات كله من الإعدادات، أو إخفاء حقول جمعية بعينها (المشاركون، الأقساط، دوري، التواريخ، المبالغ، الدورية، المسؤول، الملاحظات). الإخفاء عرض فقط ولا يحذف أي قيمة.

**المنصة**
- PWA قابل للتثبيت، يعمل دون إنترنت، وشريط تحديث عند صدور إصدار جديد.
- عربي RTL / إنجليزي LTR، فاتح / داكن، وتخطيطات للهواتف الصغيرة (مفحوصة حتى عرض 320 بكسل).
- قفل برمز سري اختياري (PBKDF2-SHA256): يمنع التصفح العابر ولا يشفّر البيانات.
- نسخ احتياطي واستعادة (دمج أو استبدال)، ونسخ محلي تلقائي، ونسخ اختياري إلى Google Drive.

## التقنيات

| المجال | الاختيار |
|---|---|
| الواجهة | React 19 + TypeScript |
| البناء | esbuild (`scripts/build.mjs`) |
| التخزين | IndexedDB مباشرة (إصدار القاعدة 3) |
| العمل دون اتصال | Service Worker بذاكرة تخزين مؤقت مرتبطة بهاش المحتوى، وBackground Sync |
| بين التبويبات | BroadcastChannel وWeb Locks (`pf-write`, `pf-sync`) |
| السحابة (اختياري) | تطبيق ويب Google Apps Script يكتب في Google Sheets وDrive |
| الاختبارات | `node:test` عبر `tsx`، وPlaywright + Chromium |

الاعتماديات وقت التشغيل: `react` و`react-dom` فقط.

## البنية

```
src/domain   قواعد العمل النقية بلا أطر (المال، السجل، العمل، الديون،
             الجمعيات، الأشخاص، الإحصاءات، التحقق)
src/data     IndexedDB والإجراءات والمزامنة والنسخ والاستعادة
src/ui       شاشات ومكونات React
src/i18n     النصوص العربية والإنجليزية
backend/     Code.gs — خادم Google Apps Script الاختياري
```

المبادئ التي يتبعها الكود:

- **المبالغ أعداد صحيحة بأصغر وحدة**، فلا أخطاء كسور عشرية.
- **الرصيد لا يُخزَّن أبداً**؛ يُحسب من السجل (العمليات والتحويلات والحركات النقدية المشتقة)، فيمكن إعادة اشتقاقه والتحقق منه دائماً.
- **الإجراءات دوال نقية** `(data, context, input) => Change[]` تُنفَّذ تحت قفل كتابة. كل إجراء ينتج «مجموعة تغييرات» تُحفظ في القاعدة المحلية وصندوق المزامنة في معاملة واحدة.
- **الحذف ناعم** ولكل سجل رقم إصدار؛ والصفوف المؤثرة على المحفظة لها معرّفات حتمية (مثل أجر اليوم) فلا يمكن إضافة الشيء نفسه مرتين حتى من جهازين.
- **الحركات المشتقة** (اقتراض وتسديد وإقراض وتحصيل، وأقساط الجمعيات وقبضها) تُبنى من مصادرها في مجموعة التغييرات نفسها، ويتحقق التطبيق دائماً من تطابقها.
- **المزامنة ترسل مجموعات كاملة** (يوم عمل مع استراحاته وأجره، دين مع دفعاته، جمعية مع أقساطها ودفعاتها) ويقبلها الخادم أو يرفضها كوحدة. لا يُستبدل تعارض بصمت، بل يُعرض لتختار نسختك أو السحابة.
- **الترحيل إضافي فقط.** ترقية IndexedDB من 1 إلى 2 إلى 3 تُنشئ مخازن جديدة ولا تعيد كتابة أي صف. للنسخ الاحتياطية رقم مخطط، وتُرحَّل ملفات V1 وV2 عند قراءتها.

## هيكل المستودع

```
backend/            Code.gs وappsscript.json (Google Apps Script)
docs/               تقارير الإصدارات ودليل المستخدم (بالعربية)
public/             index.html والمانيفست والأيقونات
scripts/            build.mjs وserve.mjs ومولّد الأيقونات
src/domain/         money.ts, ledger.ts, movements.ts, work.ts, debts.ts, parties.ts,
                    associations.ts, stats.ts, validate.ts, types.ts, ...
src/data/           db.ts, actions.ts, sync.ts, units.ts, backup.ts
src/ui/             الصفحات والنماذج والإعدادات والمخططات والمخزن
src/i18n/           ar.json, en.json
src/sw.ts           الـService Worker
tests/              اختبارات الوحدات والعشوائية والتكامل والمتصفح
AUDIT.md            تقرير الفحص
```

## البدء

يتطلب Node.js بإصدار LTS حديث (طُوّر واختُبر على Node 22).

```bash
npm install
npm run build        # يكتب المجلد dist/
npm run preview      # يخدم dist/ على http://localhost:4173
npm run typecheck    # التطبيق والـService Worker
npm test             # اختبارات الوحدات والعشوائية والتكامل
```

المجلد `dist/` ناتج بناء وهو مُدرج في `.gitignore`.

## النشر

التطبيق ملفات ثابتة: انشر **محتويات** `dist/` على أي استضافة HTTPS. كل المسارات نسبية فيعمل أيضاً من مجلد فرعي (مثل `https://user.github.io/repo/`).

- **Cloudflare Pages:** Workers & Pages ← Create ← Pages ← Upload assets ← اسحب الملفات داخل `dist/`.
- **GitHub Pages:** انشر محتويات `dist/` على فرع (أو مجلد) وفعّل Pages له. ولأن `dist/` مُتجاهَل في git، انسخ محتوياته إلى فرع النشر أو احذف ذلك السطر من `.gitignore`.

افتح الرابط في Chrome على الهاتف واختر **تثبيت التطبيق**. بعد أول تحميل يعمل دون إنترنت.

## الربط مع Google Sheets (اختياري)

1. افتح <https://script.google.com> ← **مشروع جديد**، واستبدل الكود بمحتوى `backend/Code.gs`، والصق `backend/appsscript.json` في ملف المانيفست (إعدادات المشروع ← إظهار `appsscript.json`).
2. شغّل الدالة `setup` مرة واحدة ووافق على الصلاحيات (Sheets وDrive). انسخ **المفتاح السري** من سجل التنفيذ. يُنشأ لك ملف جداول بكل الأوراق المطلوبة.
3. **نشر ← نشر جديد ← تطبيق ويب**: التنفيذ بصفتي **أنا**، والوصول **أي شخص**. انسخ الرابط الذي ينتهي بـ `/exec`.
4. في التطبيق: **الإعدادات ← النسخ الاحتياطي ← ربط Google**، الصق الرابط والمفتاح ثم «ربط واختبار».

الحماية: الرابط عام لكن كل طلب بلا المفتاح السري يُرفض. المفتاح محفوظ في خصائص السكربت وعلى جهازك فقط، ولا يوجد في ملفات التطبيق. إن شككت بتسرّبه شغّل `resetToken` وأدخل المفتاح الجديد في التطبيق. يتحقق السكربت من كل سجل، ويستخدم `LockService`، ويفحص العلاقات (الدفعة تحتاج دينها، والدين يحتاج شخصه، والحركة النقدية يجب أن تطابق مصدرها) قبل الكتابة.

الجدول للاطلاع فقط: المصدر الفعلي للبيانات عمود `json` في كل ورقة، فلا تعدّل الصفوف ولا تحذفها يدوياً.

بعد تعديل `Code.gs`: **نشر ← إدارة عمليات النشر ← تعديل ← إصدار جديد** (يبقى الرابط نفسه).

## النسخ الاحتياطي

- **تنزيل النسخة** يحفظ `PersonalFinance_Backup_YYYY-MM-DD.json` مع بصمة تحقق؛ يُرفض الملف التالف أو المعدَّل أو الأحدث مما يدعمه التطبيق.
- **الاستعادة**: *دمج* (بلا تكرار، ويُعاد استخدام شخص بالاسم نفسه) أو *استبدال*. تُحفظ نسخة من بياناتك الحالية أولاً وتُفحص الأرصدة بعد الاستعادة.
- **النسخ التلقائي** (يومي/أسبوعي) يعمل عند فتح التطبيق. ومع ربط Google يضيف مشغّل زمني حفظاً في مجلد Drive باسم «Personal Finance Backups».

## الترقية دون فقدان البيانات

1. خذ نسخة احتياطية (الإعدادات ← النسخ الاحتياطي ← تنزيل).
2. إن كنت تستخدم المزامنة: الصق `Code.gs` الجديد، شغّل `setup` مرة واحدة (آمن ولا يمس البيانات ولا المفتاح)، ثم **إدارة عمليات النشر ← تعديل ← إصدار جديد**. حدّث السكربت **قبل** استخدام الميزات الجديدة؛ فالسكربت القديم يرفض الجداول الجديدة (تنتظر بياناتها على الهاتف ولا تضيع).
3. ارفع محتويات `dist/` الجديدة فوق القديمة، وافتح التطبيق واضغط **تحديث** في الشريط. تُرقّى IndexedDB تلقائياً، وتُربط الديون القديمة بالأشخاص بعد أول مزامنة.

لا تستخدم «مسح بيانات الموقع» في المتصفح دون نسخة احتياطية، فهو يحذف القاعدة المحلية.

## الاختبارات

```bash
npm test               # 144 اختباراً: وحدات وعشوائية وتكامل
npm run typecheck
npm run e2e            # رحلة كاملة في Chromium حقيقي مع خادم Google محاكى
npm run e2e:v2         # الديون والجمعيات والمكافآت والمزامنة واستعادة نسخة V1
npm run e2e:v3         # V3: الجمعيات والأشخاص والتقريب وربط السحابة والإنجليزية/الداكن/320
npm run e2e:sync       # الـService Worker يرفع التغييرات والتطبيق مغلق
npm run e2e:pwa        # قابلية التثبيت والعمل من مجلد فرعي ودون إنترنت
npm run audit:ui       # جولة على كل الشاشات: لغتان × ثيمان × عرضان
V2_DIST=/path/to/v2/dist npm run e2e:upgrade:v3   # ترقية IndexedDB حقيقية 2 ← 3
V1_DIST=/path/to/v1/dist npm run e2e:upgrade      # ترقية IndexedDB حقيقية 1 ← 2
```

اختبارات المتصفح تحتاج Chromium مرة واحدة (`npx playwright install chromium`) وبناءً حديثاً (`npm run build`).

ما تغطيه:

- سلاسل عشوائية طويلة من العمليات (بما فيها عمليات يجب أن تُرفض) مع التحقق بعد كل خطوة من ثوابت مقابل نموذج مستقل للمحفظة: الديون والجمعيات (تأثير المحفظة، الاستثمار، الحقول المخفية) والأشخاص وتقريب الأجر والنسخ الاحتياطي وسكربت السحابة.
- الترحيل: نسخ V1 وV2 الاحتياطية، وجدول V2 يُرقّى في مكانه بسكربت V3، وترقيات IndexedDB الحقيقية بأرصدة متطابقة.
- سكربت Google يُختبر على محاكٍ لخدمات Google (`tests/fake-google.ts`) يحمّل `Code.gs` نفسه.

التفاصيل في `AUDIT.md` و`docs/V3-RELEASE-AR.md`.

## الأمان والخصوصية

- لا تحليلات ولا خوادم طرف ثالث. تبقى البيانات على الجهاز، وفي حساب Google الخاص بك إن ربطته.
- لا مفاتيح ولا بيانات اعتماد في ملفات الواجهة. لا تُحفظ البيانات المالية ولا بيانات الحضور في `localStorage` (فقط تلميح الثيم واللغة).
- Apps Script يتحقق من المدخلات ويستخدم الأقفال ومعرّفات UUID وحقلي `created_at` و`updated_at`.
- تصدير CSV يعطّل الخلايا التي تبدأ بـ `=` أو `+` أو `-` أو `@`.

## حدود يجب معرفتها

- قفل الرمز السري يمنع التصفح العابر فقط ولا يشفّر البيانات.
- اختُبر `Code.gs` على محاكٍ لخدمات Google وليس على خوادم Google نفسها: بعد النشر اضغط «ربط واختبار» وأضف عملية وتأكد من ظهورها في الجدول. ولم يُتحقق من التطبيق على هاتف حقيقي.
- المزامنة الخلفية عند إغلاق التطبيق تعتمد على دعم المتصفح (Chrome على أندرويد يدعمها)، وإلا تتم عند الفتح التالي.
- إن أنشأ جهازان دون اتصال شخصاً بالاسم نفسه فقد يظهر مكرراً بعد المزامنة. لا يضيع مال؛ غيّر اسم أحدهما واختر الآخر في الديون.
- دفعتان دون اتصال لدين واحد قد يتجاوز مجموعهما المتبقي: لا تُرفضان، بل يظهر تنبيه.
- الإعدادات تُزامَن كسجل واحد؛ تغييرها من جهازين دون اتصال ينتج تعارضاً يُحَل من صفحة النسخ الاحتياطي.

## التوثيق

- [`docs/V3-RELEASE-AR.md`](docs/V3-RELEASE-AR.md) — تقرير الإصدار 3: الميزات وتغييرات قاعدة البيانات والاختبارات وخطوات الترقية.
- [`docs/V2-RELEASE-AR.md`](docs/V2-RELEASE-AR.md) — تقرير الإصدار 2.
- [`docs/USER-GUIDE-AR.md`](docs/USER-GUIDE-AR.md) — دليل النشر والاستخدام التفصيلي.
- [`AUDIT.md`](AUDIT.md) — تقرير الفحص.

</div>
