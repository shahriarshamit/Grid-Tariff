# GridTariff — Bangladesh Retail Electricity Bill Calculator & Tariff SaaS

A static **JavaScript + jQuery + Tailwind CSS** electricity bill calculator and local-database SaaS web application built around Bangladesh's official **BERC (Bangladesh Energy Regulatory Commission)** retail electricity tariff schedule. Designed to run directly on **GitHub Pages** with zero backend dependencies.

---

## Features

### 1. Official BERC Tariff Engine (Bilingual EN / বাংলা)
- **All 6 Power Distributors**: BPDB, BREB (Palli Bidyut / PBS), DPDC, DESCO, WZPDCL, and NESCO — plus admin ability to add new distributors.
- **All 4 Voltage Tiers & 23 Consumer Classes**:
  - **LT (230/400 V)**: LT-A Residential (default **4 kW** sanctioned load), LT-B Irrigation, LT-C1 Small Industry, LT-C2 Construction, LT-D1 Education/Religious/Charity/Hospital, LT-D2 Street Light & Water Pump, LT-D3 EV Charging, LT-E Commercial, LT-T Temporary.
  - **MT (11 kV)**: MT-1 through MT-8.
  - **HT (33 kV)**: HT-1 through HT-4.
  - **EHT (132 / 230 kV)**: EHT-1 and EHT-2.
- **Cumulative Progressive Slabs (LT-A)**:
  - `00–50` units @ `৳4.63` (Lifeline)
  - `51–75` units @ `৳5.26`
  - `76–200` units @ `৳8.50`
  - `201–300` units @ `৳9.10`
  - `301–400` units @ `৳9.62`
  - `401–600` units @ `৳15.01`
  - `601+` units @ `৳17.35`
- **Demand Charge Modes**: Standard Sanctioned Load (`kW × Rate`) and **MD Meter / MDI Mode** (`max(MDI, floor % × Sanctioned Load)` + **2× penalty** on demand above sanctioned load).
- **Time-of-Day (TOD)** support: Flat, Off-Peak, Super Off-Peak (EV Charging), and Peak registers, plus meter rent presets and **mandatory 5% VAT** (configurable rate in Admin).

### 2. Subscriber Accounts & Auto-Calculation
- **Quick Registration & Login**: Register with just **Name, Email, and Password**, then configure **Client ID, Meter No, Billing Month & Year, Power Distributor, Voltage Tier, Consumer Category, and Sanctioned Load** inside Settings.
- **Auto-Calculated Calculator**: Logged-in subscribers have their meter defaults automatically pre-loaded — just verify the billing month & year calendar and enter monthly meter readings (`Previous` / `Current` or `Direct kWh`).
- **Profile & Personal Bill History**: View monthly saved breakdowns stored under the user's ID, export CSV, re-open & print statements, or email any bill.
- **Guest & User Email Support**: Both logged-in users and non-logged-in visitors can send formatted itemized bills to any provided email address (with clipboard copy and `mailto:` mail-client launch).
- **Settings Page**: Update saved meter profile, default distributor/category, load, or password.

### 3. Master Admin Panel
- **Users & Data**: Search users, inspect any user's saved bill records, edit user meter profiles, **Ban / Unban** accounts, or delete users.
- **Tariffs & Distributors**: Edit rates for any existing category (single rates, TOD rates, or LT-A slab tiers + demand charges), **add new Power Distributors**, and **add new Tariff Categories**.
- **Full Audit Logs & DB Export**: Tracks logins, registrations, calculations, saved/deleted bills, printed/emailed statements, and all admin actions, with both **JSON backup export** and **`.sqlite` binary database export**.
- **In-Page Site, Design & Email Template Editor**: Live customization of brand wordmark, hero title/subtitle, footer text, VAT %, **page background color, card surface color, border color, font/text color, accent color, whole-site font family, whole-site base font size**, card corner radius, and **customizable Bill Email Template** (subject, body, and dynamic placeholder variables).

---

## Embedded SQLite Database (GitHub Pages Compatible)

Because GitHub Pages serves static files without a server database, GridTariff embeds a real relational **SQLite** engine compiled to WebAssembly (**`sql.js`**) inside the browser, storing structured tables (`users`, `bills`, `distributors`, `categories`, `logs`, `site_config`) and persisting the SQLite binary in `localStorage` (`gridtariff_sqlite_db_v1`).

### Pre-Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Master Admin** | `admin@gridtariff.local` | `Admin@1234` |
| **Subscriber Demo** | `user@gridtariff.local` | `User@1234` |

---

## Project Structure

```text
├── index.html                 # Static entry page (relative ./ paths for GitHub Pages)
├── .nojekyll                  # Disables Jekyll processing on GitHub Pages
├── assets/
│   └── styles.css             # Pre-compiled Tailwind CSS v4 bundle
├── vendor/
│   ├── jquery.min.js          # Local jQuery bundle (no CDN required)
│   ├── sql-wasm.js            # Local sql.js SQLite WebAssembly loader
│   └── sql-wasm.wasm          # Local SQLite WebAssembly binary
└── src/
    ├── main.js                # Application state, DB bootstrap, and jQuery event handlers
    ├── index.css              # Tailwind source CSS & global site theme CSS variables
    └── js/
        ├── tariffs.js         # BERC distributors, voltage tiers, and 23 tariff categories
        ├── calculator.js      # Progressive slab, TOD, MDI demand, VAT & email formatter
        ├── db.js              # Embedded SQLite (sql.js) persistence, CRUD & audit logs
        ├── renderers.js       # Calculator, Bill Statement, Tariff Chart & Email Modal UI
        ├── accountRenderers.js# Login/Register, Profile, Settings & Master Admin UI
        └── icons.js           # Inline SVG icon set
```

---

## Deploying to GitHub Pages

You can deploy this repository directly from the root branch (no build step required on GitHub Pages):
1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** (`main` / `root`).
4. Save and visit `https://<username>.github.io/<repo-name>/`.

*(Optional)* If you prefer building `dist/` via Vite:
```bash
npm install
npm run build
```

---

## Updating Compiled CSS After UI Edits

If you add new Tailwind utility classes in `index.html` or `src/**/*.js`, regenerate `assets/styles.css` so raw GitHub Pages serves the updated styles:

```bash
node -e '
const fs = require("fs");
const path = require("path");
(async () => {
  const twNode = await import("@tailwindcss/node");
  const { Scanner } = await import("@tailwindcss/oxide");
  const cssInput = fs.readFileSync("src/index.css", "utf8");
  const scanner = new Scanner({
    sources: [
      { base: process.cwd(), pattern: "index.html", negated: false },
      { base: path.join(process.cwd(), "src"), pattern: "**/*.js", negated: false }
    ]
  });
  const compiler = await twNode.compile(cssInput, { base: path.join(process.cwd(), "src"), onDependency: () => {} });
  fs.writeFileSync("assets/styles.css", compiler.build(scanner.scan()));
})();
'
```
