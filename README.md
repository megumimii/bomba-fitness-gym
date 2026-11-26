<div align="center">

<img src="client/public/assets/bomba-logo.png" alt="Bomba Fitness Gym Logo" width="120" />

# BOMBA FITNESS GYM
### Full-Stack Gym Management System, Member Portal & Public Showcase
**Turo, Bocaue, Bulacan**

[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=0A0A0A)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.4.11-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4.21.1-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?style=for-the-badge&logo=firebase&logoColor=0A0A0A)](https://firebase.google.com/)
[![Recharts](https://img.shields.io/badge/Recharts-3.11.1-D4AF37?style=for-the-badge)](https://recharts.org/)
[![Security](https://img.shields.io/badge/Security-RBAC_%2B_Zero_Client_Writes-10B981?style=for-the-badge)](#security--data-integrity)

---

*An **Industrial Iron & Championship Gold** web platform unifying a public fitness showcase, real-time occupancy tracking, QR-powered member attendance, front-desk walk-in operations, counter inventory POS, and executive analytics.*

[Overview](#-overview--design-identity) •
[Architecture](#-system-architecture) •
[Features by Role](#-features-by-role) •
[UI System](#-reusable-ui-component-library) •
[Security](#-security--data-integrity) •
[Project Structure](#-project-structure) •
[API Surface](#-api-endpoints-overview) •
[Getting Started](#-getting-started)

</div>

---

## ⚡ Overview & Design Identity

**Bomba Fitness Gym** is built around an **Industrial Iron & Championship Gold** aesthetic (`#0a0a0a` obsidian surfaces, `#d4af37` / championship gold accents, sharp architectural borders, and solid square status tags) with zero generic rounded-card clutter.

- **Typography**: `Barlow Condensed` (italicized uppercase display headings), `Plus Jakarta Sans` (clean UI body), and `JetBrains Mono` (telemetry, timestamps, IDs, and financial figures).
- **Responsive Scaling**: Proportional `rem` root scaling (`14px` base stepping down to `12px` at `30rem`), sticky collapsible mobile navigation across Public, Client, Attendant, and Admin views, and a custom rounded-rectangle gold scrollbar.
- **Modular Frontend Styles**: Global tokens and primitives live in [`client/src/styles/index.css`](client/src/styles/index.css), paired with **colocated component, layout, and page stylesheets** inside per-file folders.
- **Hybrid Cloud + Local Resilience**: Connects to **Cloud Firestore**, **Firebase Auth**, and **Firebase Storage** in production, with an automatic **local persistent JSON datastore & local `/uploads` fallback** when placeholder Firebase credentials are detected.

---

## 🏗 System Architecture

The application strictly enforces a **"Never Trust the Client"** model: the React client performs authenticated reads (and real-time `onSnapshot` subscriptions for live occupancy), while **all Create, Update, and Delete (CUD) operations** flow through the hardened Express API.

```mermaid
flowchart LR
    subgraph Client["Frontend (React 18 + Vite)"]
        Public["Public Website"]
        Portal["Client Portal"]
        Desk["Attendant Terminal"]
        Admin["Admin Panel + Recharts"]
    end

    subgraph Realtime["Firebase Client SDK"]
        FSRead["Firestore onSnapshot (gymStats/live)"]
        FBAuth["Firebase Auth (ID Tokens)"]
    end

    subgraph API["Backend (Express 4 + Node.js)"]
        Guards["Helmet + CORS + Rate Limiter"]
        AuthMW["RBAC & IDOR Middleware"]
        Zod["Zod Validation + Magic-Byte Check"]
        Routes["REST API Routes (/api/*)"]
    end

    subgraph Data["Persistence & Media"]
        Firestore["Cloud Firestore (or Local JSON Fallback)"]
        Storage["Firebase Storage (or Local /uploads)"]
    end

    Client -->|HTTPS /api/* + Bearer Token| Guards
    Guards --> AuthMW --> Zod --> Routes
    Routes -->|Admin SDK Transactions| Firestore
    Routes -->|Validated Media| Storage
    Client -->|Real-time Read| FSRead
    Client -->|Sign In| FBAuth
```

---

## 🛠 Tech Stack

| Layer | Technologies & Libraries |
| :--- | :--- |
| **Frontend Core** | React `^18.3.1`, React Router DOM `^6.28.0`, Vite `^5.4.11` |
| **Data Visualization & QR** | Recharts `^3.11.1`, `html5-qrcode` `^2.3.8`, `qrcode.react` `^4.1.0`, `lucide-react` `^0.460.0` |
| **Backend Core** | Node.js (ESM), Express `^4.21.1`, `dotenv` `^16.4.5` |
| **Security & Validation** | `helmet` `^8.0.0`, `cors` `^2.8.5`, `express-rate-limit` `^7.4.1`, `zod` `^3.23.8`, `multer` `^1.4.5-lts.1` |
| **Cloud & Auth** | `firebase` `^11.0.1` (Client SDK), `firebase-admin` `^13.0.1` (Admin SDK) |

---

## 🎯 Features by Role

### 1. Public Website (`/`, `/pricing`, `/equipment`, `/products`, `/announcements`, `/announcements/:id`)
- **Cinematic Full-Bleed Hero**: Edge-to-edge hero banner on `/` with centered display typography, primary CTA, and a sticky navbar that smoothly transitions from transparent over the hero to solid obsidian on scroll (or when the mobile menu opens).
- **Live Gym Occupancy (`LiveOccupancyPill`)**: Real-time member count inside the gym powered by Firestore `onSnapshot` on `gymStats/live` (with safe error fallback).
- **Public Catalogs**: Searchable, paginated views for **Gym Equipment**, **Counter Products**, **Membership Pricing**, and **Announcements**.
- **Announcement Detail Page (`/announcements/:id`)**: Two-column hero featuring a **Picture/Video Media Carousel** alongside article body, tags/metadata footer bar, and a 4-column **Recent Announcements** grid.
- **Authentication & Self-Registration**:
  - `/login`: Supports **email or username** login (`/api/auth/lookup-identifier`), show/hide password toggle, and quick-fill demo account buttons.
  - `/register`: Single-use **30-minute QR token** self-registration flow.

### 2. Client Member Portal (`/portal`, `/change-password`)
- **Mandatory Password Gate (`/change-password`)**: Walk-in accounts provisioned with one-time temporary passwords are automatically gated until they set a personal password.
- **Personal QR Pass & PNG Export**: Displays the member's HMAC-signed QR code with native **HTML5 Canvas PNG export (`Export QR Pass`)**.
- **Membership & Attendance**: Displays `MEMBER` (Monthly Membership) vs `NON_MEMBER` (Day Pass) status, personal paginated attendance history, gym announcements, and a sticky collapsible mobile drawer navbar.

### 3. Gym Attendant Floor Terminal (`/attendant`)
- **Two-Step Attendance Check-In / Check-Out**:
  - Live webcam QR scanner (`html5-qrcode`) with instant teardown (`Stop Camera`) and single-scan lock, plus manual member lookup.
  - Step 2 confirmation preview before committing check-in/out, enforced by a **60-second duplicate-scan cooldown**.
- **Currently Training Inside**: Real-time floor roster with **All / Monthly Membership / Day Pass** filter chips and one-click check-out.
- **Walk-In Registration**: On-the-spot client onboarding with automatic one-time temporary password generation.

### 4. Admin Command Center (`/admin/*`)
| Route | Module | Key Capabilities |
| :--- | :--- | :--- |
| `/admin/dashboard` | **Executive Dashboard** | Live KPIs + **50/50 Recharts Analytics** (`Attendance Trend` stacked bar chart: Monthly vs Day Pass; `Counter Sales Revenue` area chart in PHP) with **`7D / 14D / 30D` range toggle**. |
| `/admin/clients` & `:id` | **Client Management** | Full member directory, pass-type filtering, `MEMBER` / `NON_MEMBER` updates, detail history, and 30-minute QR registration token generation. |
| `/admin/staff` | **Staff Management** | Provision and manage `ADMIN` and `ATTENDANT` accounts. |
| `/admin/coaches` | **Coach Profiles** | **Drag-and-drop card reordering** persisted atomically via `PATCH /api/coaches/reorder` (`runTransaction`), plus photo uploads and auto-assigned display order. |
| `/admin/equipment` & `:id` | **Equipment & Maintenance** | Equipment catalog, availability status (`AVAILABLE`, `UNDER_MAINTENANCE`, etc.), and per-machine maintenance logs. |
| `/admin/items` & `:id` | **Counter Inventory & POS** | Product catalog, non-negative stock enforcement, additions, adjustments, and counter sales logging. |
| `/admin/announcements` | **Announcements CMS** | Multi-media publishing (up to 8 files: JPEG/PNG/WebP `<= 5 MB`, MP4/WebM/MOV `<= 25 MB`), optional tags, and live preview. |
| `/admin/reports` | **Unified EOD Reports** | Switchable **Attendance** & **Inventory** End-of-Day reports with Single Day or Date/Time Range filtering (`Asia/Manila` PHT), dual KPI rows, **Export Excel (UTF-8 BOM CSV)**, and branded **Export PDF** print layout. |
| `/admin/logs` | **Centralized Logs** | Append-only `auditLogs` and unified operational history with search, pagination, and pass-type filters. |

---

## 🧩 Reusable UI Component Library

Located in `client/src/components/ui/`:

- **`DashboardCharts`**: Responsive 50/50 Recharts visualizations (`BarChart` + `AreaChart`) with Obsidian & Gold custom tooltips, `EmptyState` fallbacks, and `prefers-reduced-motion` support.
- **`Modal` (Slide-In Drawer)**: Full-height right slide-in form panels with smooth `translateX` transitions, gold top accent rule, `Escape` dismiss, scroll lock, and `aria-modal` accessibility.
- **`FileDropzone`**: Dashed drag-and-drop / click-to-browse uploader with client-side MIME/size/count checks and local `URL.createObjectURL` previews (deferred upload on form submit).
- **`Skeleton`**: 10 layout presets (`text`, `rect`, `circle`, `card`, `stat`, `table`, `table-rows`, `list`, `detail`, `dashboard`) with shimmer/pulse modes and screen-reader status labels.
- **`LoadingButton`**: Async action button with automatic `disabled` + `aria-busy` lock and inline `.btn-spinner`.
- **`Pagination` & `usePagination`**: Docked table/list pagination with ellipsis page windows, auto-clamping, and automatic page-1 reset on filter/search changes.
- **`EmptyState`**: Consistent "No Records Found" display for both table (`colSpan`) and standalone panel contexts.
- **`SearchBar`, `FilterChips`, `StatusBadge`, `QRCodeDisplay`, `LiveOccupancyPill`**: Standardized, composable UI primitives with `300ms` debounced search (`useDebounce`).

---

## 🔒 Security & Data Integrity

- **Zero Client-Side Writes (`firestore.rules` & `storage.rules`)**: All Firestore collections and Storage buckets deny client writes (`allow write: if false;`). Only `gymStats/live` and approved non-archived public catalogs are readable by the public; private collections enforce strict ownership or staff roles.
- **Role-Based Access Control (RBAC) & IDOR Protection**: Every protected API route verifies Firebase ID tokens (or signed local auth tokens) and enforces `ADMIN`, `ATTENDANT`, or `CLIENT` permissions plus resource ownership.
- **Input & Upload Hardening**:
  - Request schemas validated with **Zod** (`validate.js`).
  - Uploaded images and videos validated by **binary magic-byte signatures** (`magicBytes.js`) — not just file extensions or MIME headers.
  - Rate limiting (`express-rate-limit`), HTTP security headers (`helmet`), and strict CORS origin allowlisting.
- **Operational Safeguards**:
  - **HMAC-Signed QR Codes** (`qrCrypto.js`) to prevent forged attendance passes.
  - **60-Second Attendance Cooldown** & **Overnight Stale-Session Auto-Checkout** (`reconcileStaleSessions`).
  - **Transactional Stock & Reorder Operations** preventing negative inventory counts or partial updates.
  - **Append-Only Audit Trail (`auditLogs`)** recording administrative and operational mutations.

---

## 📁 Project Structure

```text
BombaFitnessGym/
├── client/                         # React + Vite Frontend
│   ├── public/assets/              # Official logo (bomba-logo.png) & static media
│   └── src/
│       ├── components/
│       │   ├── ProtectedRoute/     # Role & force-password-change route guard
│       │   └── ui/                 # 12 colocated reusable UI components + CSS
│       ├── config/firebase.js      # Firebase Client SDK initialization
│       ├── context/AuthContext.jsx # Auth state, token management & profile sync
│       ├── hooks/                  # useDebounce, useLiveOccupancy, usePagination
│       ├── layouts/                # PublicLayout, StaffLayout (+ colocated CSS)
│       ├── pages/
│       │   ├── public/             # Home, Pricing, Equipment, Products, Announcements
│       │   ├── auth/               # Login, RegisterQr, ForceChangePassword
│       │   ├── client/             # ClientPortalPage (+ CSS)
│       │   ├── attendant/          # AttendantPage (QR scanner + floor roster)
│       │   └── admin/              # 12 Admin pages (Dashboard, Reports, CRUD, Logs)
│       ├── styles/index.css        # Global design tokens, typography & base primitives
│       └── utils/formatters.js     # PHP currency, PHT date/time & formatting helpers
│
├── server/                         # Express + Firebase Admin Backend
│   ├── scripts/
│   │   ├── seedAuthUsers.mjs       # Provisions Admin, Attendant & Client auth accounts
│   │   └── verify.mjs              # End-to-end security & functional verification suite
│   └── src/
│       ├── config/                 # env.js (sanitized env loader), firebase.js (DB + auto-seed)
│       ├── middleware/             # authMiddleware, rateLimiter, uploadMiddleware, validate
│       ├── routes/                 # 9 modular REST route files
│       ├── services/               # auditService, occupancyService, seedData, userProjection
│       ├── utils/                  # appError, magicBytes, passwordGen, qrCrypto
│       └── server.js               # Express app entry point (Port 5000)
│
├── firestore.rules                 # Cloud Firestore security rules
├── storage.rules                   # Firebase Storage security rules
├── update-logs.md                  # Chronological engineering changelog
└── lessons-learned.md              # Accumulated debugging & architecture lessons
```

---

## 🔌 API Endpoints Overview

All routes are served under `/api` (proxied from Vite `http://localhost:5173/api` -> `http://localhost:5000/api` in development):

| Prefix | Route File | Responsibility |
| :--- | :--- | :--- |
| `GET /api/health` | `server.js` | API health check & location metadata |
| `/api/auth` | `authRoutes.js` | Mode detection, username-to-email lookup, QR token registration, password change |
| `/api/clients` | `clientRoutes.js` | Client CRUD, walk-in onboarding, membership type updates, QR token issuance |
| `/api/staff` | `staffRoutes.js` | Admin/Attendant staff account listing, creation, and status updates |
| `/api/attendance` | `attendanceRoutes.js` | Two-step QR/manual preview & commit, active floor roster, EOD attendance reports |
| `/api/equipment` | `equipmentRoutes.js` | Equipment catalog CRUD, status updates, and maintenance log entries |
| `/api/inventory` | `inventoryRoutes.js` | Product catalog CRUD, stock additions/sales/adjustments, EOD inventory reports |
| `/api/coaches` | `coachRoutes.js` | Coach CRUD, photo uploads, and atomic drag-and-drop `PATCH /reorder` |
| `/api/announcements` | `announcementRoutes.js` | Announcement CRUD, multi-media (image/video) uploads, public feed & detail |
| `/api/dashboard` & `/api/logs` | `dashboardRoutes.js` | Dashboard KPIs, `7D/14D/30D` Recharts trend aggregation, and audit logs |

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** `v18+` (recommended `v20+`) and **npm**
- *(Optional)* A **Firebase** project with Firestore, Authentication, and Storage enabled. If omitted or left with placeholders, the backend automatically runs with a **local persistent JSON datastore** and local `/uploads` directory.

### 2. Install Dependencies
```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

### 3. Environment Variables
Configure `.env` files (never commit secrets — `.env*` files are gitignored):

- **Backend (`server/.env` or root `.env`)**:
  - `PORT` (default: `5000`)
  - `CLIENT_ORIGIN` (default: `http://localhost:5173`)
  - `QR_HMAC_SECRET`
  - `AUTH_TOKEN_SECRET`
  - `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET`
- **Frontend (`client/.env`)**:
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`

### 4. Run in Development
Open two terminals:

```bash
# Terminal 1 — Start Express API (http://localhost:5000)
cd server
npm run dev
```

```bash
# Terminal 2 — Start Vite Frontend (http://localhost:5173)
cd client
npm run dev
```

### 5. Build, Seed & Verify
```bash
# Production frontend build (outputs to client/dist)
cd client && npm run build

# Provision Firebase Auth demo accounts (when Firebase is configured)
cd server && node scripts/seedAuthUsers.mjs

# Run automated RBAC, IDOR, QR, attendance, stock & magic-byte verification
cd server && node scripts/verify.mjs
```

---

<div align="center">

**Bomba Fitness Gym** • *Turo, Bocaue, Bulacan*

</div>
