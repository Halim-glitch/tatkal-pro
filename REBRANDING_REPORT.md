# REBRANDING_REPORT.md — TATKAL PRO -> HUMERA PRO

> **Status:** Prepared during Phase 9 of `C:\TATKAL_PRO_REBUILD`. No rebranding changes have been applied yet; all original **TATKAL PRO** branding is preserved.

## 1. Website (`C:\TATKAL_PRO_REBUILD\web\`)
| Category | File Path | What to Update |
|---|---|---|
| HTML Page Title & Favicon | `web/index.html` | `<title>` and `<link rel="icon">` |
| Brand Logo Component | `web/src/components/BrandLogo.tsx` | `alt` text and SVG paths (`/brand/humera-pro-logo-*.svg`) |
| Brand SVG Assets | `web/public/brand/` | Already includes `humera-pro-app-icon.svg`, `humera-pro-logo-dark-text.svg`, `humera-pro-logo-light-text.svg` |
| Login Screen | `web/src/pages/LoginPage.tsx` | Portal headings, demo key helper text, and support copy |
| Dashboard Shell | `web/src/components/DashboardShell.tsx` | Sidebar subtitle (`LICENSING CONSOLE`) and footer/branding |
| Demo Success Generator | `web/src/components/DemoSuccessGenerator.tsx` | Watermark/brand label on generated demo screenshots |
| Software Download Section | `web/src/components/SoftwareDownloadSection.tsx` | Installer display name and release channel labels |
| Package & Cloudflare Name | `web/package.json`, `web/wrangler.toml` | `name` field (if renaming project/worker) |

## 2. Desktop Application (`C:\TATKAL_PRO_REBUILD\desktop\`)
| Category | File Path | What to Update |
|---|---|---|
| Package & Installer Metadata | `desktop/package.json` | `name`, `description`, `productName`, `author`, `build.appId`, `build.productName`, `build.nsis.shortcutName` |
| App Icon & Brand SVGs | `desktop/icon.ico`, `desktop/assets/brand/` | Replace `icon.ico` and select `humera-pro-*.svg` |
| Main Window & Dialogs | `desktop/main.js` | Window titles, tray/dialog titles (`TATKAL PRO — Update Failed`, etc.) |
| Main UI & Title | `desktop/index.html`, `desktop/renderer.js` | `<title>TATKAL PRO</title>`, header logo, and UI labels |
| License Gate Window | `desktop/license.html`, `desktop/license.js`, `desktop/license-gate.js` | Window title, logo, and activation prompt text |
| Updater Window | `desktop/ocean-updater.html`, `desktop/ocean-updater.js`, `desktop/ocean-updater-ui.js` | Updater window title and log prefixes |
| Ticket Printer & Results | `desktop/ticket-panel.html`, `desktop/ticket-print-logos.js`, `desktop/results.html` | Printed ticket header/logo |
| News & Direct Host | `desktop/news.html`, `desktop/direct-host.html` | Window titles and headers |

## 3. Backend & Database (`C:\TATKAL_PRO_REBUILD\web\migrations\` & `functions/`)
| Category | File Path | What to Update |
|---|---|---|
| Default License Key Format | `web/migrations/0001_init.sql`, `web/functions/api/licenses.ts` | `license_format` setting (`HUMERA-XXXXXXXX-...`) |
| Health / Service Name | `web/functions/api/health.ts` | `service` identifier string |
| Custom Domain (Optional) | Cloudflare Pages Dashboard | Custom domain binding & `API_BASE_URL` in `desktop/config/server.json` |
