# Bomba Fitness Gym — Update Logs

## 2026-11-27 — Stiff Barbell Shaft in Why Train Showcase
- **Removed Barbell Whip/Bend ([buildWhyBombaScenes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/sections/WhyBombaShowcase/buildWhyBombaScenes.js), [WhyBombaShowcase.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/sections/WhyBombaShowcase/WhyBombaShowcase.jsx))**:
  - Replaced the 44-segment vertex-deforming barbell shaft and `s1Whip` flex animation in Scene 01 with a rigid `CylinderGeometry(0.072, 0.072, 6.7, 24, 1)` shaft so the Olympic barbell stays stiff on impact.

## 2026-11-27 — Three.js + GSAP ScrollTrigger 4-Scene Showcase ("Why Train At Bomba Fitness")
- **Modular 3D WebGL & GSAP Scroll Showcase ([WhyBombaShowcase.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/sections/WhyBombaShowcase/WhyBombaShowcase.jsx), [buildWhyBombaScenes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/sections/WhyBombaShowcase/buildWhyBombaScenes.js), [why-bomba-showcase.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/sections/WhyBombaShowcase/why-bomba-showcase.css), [HomePage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/public/HomePage/HomePage.jsx))**:
  - Installed `three` and `gsap` in `client/` and replaced `#why-bomba` with a `520vh` sticky full-viewport (`100% × 100dvh`) 4-scene scrubbed storyboard:
    1. **01 — Serious Iron & Maintained Racks**: Wide-angle Olympic barbell with a single continuous 44-segment vertex-deforming steel shaft (co-planar with sleeves so bar whip bends seamlessly without stair-step breaks) drops from above with floor shockwaves and 36 procedural chalk/smoke sprites billowing from left and right crash points.
    2. **02 — Zero-Ego Local Floor Culture**: Deep-dish 45LB (`STANDARD / BARBELL · 45 LB. / 20.4 KG.`) cast-iron Olympic plate (`plateR = 1.50`, `plateFloorY = -3.20` raised slightly off the bottom edge while clearing upper-stage copy) rolls in from left to right with no-slip rotation and a 34-sprite billowing floor smoke wake.
    3. **03 — Live Floor Transparency**: 3D architectural gym-floor diorama unfolds as a Championship Gold laser sweeps across miniature racks/benches/cables, synced with live `currentOccupancy`, before collapsing cleanly.
    4. **04 — Straightforward ₱80 Day Pass**: Brushed-iron 3D `₱80` day-pass monolith with instanced 3D QR cubes rises while a vertical gold scanner sweeps across the QR matrix.
  - Added a `48px` light-gray architectural CSS grid background across the entire `#why-bomba` stage (and reduced-motion fallback), `IntersectionObserver` render-loop pausing when off-screen, full WebGL disposal on unmount, and aspect-aware camera distance scaling.
- **Sticky Compatibility Fix ([index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css))**:
  - Changed `body` `overflow-x: hidden` to `overflow-x: clip` so `position: sticky` functions reliably without creating a nested scroll container.

## 2026-11-27 — 50/50 Split Login Page Redesign & Scrollbar Gutter Fix
- **50/50 Split Login Page ([LoginPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/auth/LoginPage/LoginPage.jsx), [login-page.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/auth/LoginPage/login-page.css))**:
  - Redesigned `/login` into a full-bleed 50/50 architectural split layout with the monochrome hex-dumbbell photograph (`client/public/assets/bomba-login.jpg`) and restrained brand/hours caption on the left plane, and an unboxed, accessible sign-in form with hairline quick-fill rows on the right plane (zero inline styles, zero decorative badges or fabricated stats).
- **Peak Check-In Hour Stat Card & Scrollbar Gutter ([AdminReports.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminReports/AdminReports.jsx), [admin-reports.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminReports/admin-reports.css), [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css))**:
  - Updated **Peak Check-In Hour** in EOD Reports to use standard `.stat-value` typography/color.
  - Added `scrollbar-gutter: stable;` on `html` to prevent horizontal layout shift when the vertical scrollbar toggles.

## 2026-11-26 — Separated JSX Inline Styles into Colocated CSS Files
- **JSX-to-CSS Extraction (30 JSX files across components, layouts, and pages)**:
  - Extracted all static and conditional inline `style={...}` declarations out of 30 JSX files into their respective colocated kebab-case stylesheets with file-scoped class prefixes (zero global class collisions).
  - Created 20 new colocated CSS files: `protected-route.css`, `qr-code-display.css`, `pricing-page.css`, `equipment-page.css`, `products-page.css`, `announcements-page.css`, `login-page.css`, `register-qr-page.css`, `force-change-password-page.css`, `admin-dashboard.css`, `admin-reports.css`, `admin-clients.css`, `admin-client-detail.css`, `admin-staff.css`, `admin-logs.css`, `admin-equipment.css`, `admin-equipment-detail.css`, `admin-inventory-detail.css`, `admin-announcements.css`, and `attendant-page.css`.
  - Updated 10 existing colocated CSS files: `dashboard-charts.css`, `file-dropzone.css`, `skeleton.css`, `public-layout.css`, `staff-layout.css`, `home-page.css`, `announcement-detail-page.css`, `admin-coaches.css`, `admin-inventory.css`, and `client-portal-page.css`.
  - Preserved only dynamic prop-driven inline styles (`--drawer-width` in [Modal.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Modal/Modal.jsx) and caller override props in [Skeleton.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Skeleton/Skeleton.jsx)) plus the standalone print-HTML popup string in [AdminReports.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminReports/AdminReports.jsx).
- **Verification**:
  - Audited all `client/src/**/*.jsx` files confirming zero remaining static inline styles and verified Vite production build (`npm --prefix client run build`) succeeded cleanly.

## 2026-11-26 — Admin Inventory Card Listing with Inline Stock Stepper
- **Inventory Card Grid & Inline Stock Spinner ([AdminInventory.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminInventory/AdminInventory.jsx), [admin-inventory.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminInventory/admin-inventory.css))**:
  - Replaced the Admin Inventory table view with a responsive 3-column `.grid-3` card listing matching the Industrial Iron & Championship Gold design system.
  - Each card displays the product image (or fallback icon), category, status badge, product title link, PHP price, an inline **Current Stock** spinner (`+` / numeric spinbutton / `-`) with a dirty-aware **Save** `LoadingButton` (`POST /api/inventory/:id/stock` using `ADJUSTMENT` so counter `SALE` revenue metrics stay accurate), a **Log Sale / Move** trigger for reasoned stock movements, and the 3 quick action buttons (**History**, **Edit**, **Archive**) underneath.
  - Preserved search debouncing, category `FilterChips`, **Low Stock Only** filtering, `Skeleton` card loaders, `EmptyState`, and `Pagination` (9 cards per page).

## 2026-11-26 — Comprehensive Project Documentation (`README.md`)
- **Elaborate Project README ([README.md](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/README.md))**:
  - Created a decorated, structured `README.md` documenting the current state of the Bomba Fitness Gym platform, including the Industrial Iron & Championship Gold design identity, Mermaid system architecture diagram, tech stack, role-based feature breakdown (Public, Client Portal, Attendant Terminal, Admin Command Center), reusable UI component library, security/RBAC model, directory structure, API route overview, and setup/verification instructions.

## 2026-11-26 — Admin Dashboard 50/50 Analytics Graphs (Recharts + Range Toggle)
- **Backend Summary Charts Aggregation ([dashboardRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/dashboardRoutes.js))**:
  - Extended `GET /api/dashboard/summary` with an optional `?days=7|14|30` parameter (default `7`) returning `charts.attendanceTrend` (daily `Asia/Manila` check-ins split into `memberCheckIns` vs `dayPassCheckIns`), `charts.salesTrend` (daily `revenuePhp`, `unitsSold`, and `salesCount` computed from `inventoryLogs` `SALE` entries × `products.pricePhp`), and `charts.totals`.
- **Recharts 50/50 Dashboard Section ([DashboardCharts.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/DashboardCharts/DashboardCharts.jsx), [dashboard-charts.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/DashboardCharts/dashboard-charts.css), [AdminDashboard.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminDashboard/AdminDashboard.jsx))**:
  - Installed `recharts` in `client/` and built `DashboardCharts` in a 50/50 `.grid-2` layout featuring a stacked **Attendance Trend** bar chart (Monthly Members vs Day Pass) and a **Counter Sales Revenue** area chart (PHP), complete with a `7D / 14D / 30D` range toggle via `FilterChips`, Obsidian & Gold custom tooltips, `EmptyState` fallbacks, and reduced-motion awareness.
  - Updated `Skeleton` (`type="dashboard"`) in [Skeleton.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Skeleton/Skeleton.jsx) to include the 50/50 chart placeholder row.

## 2026-11-26 — Sticky Collapsible Mobile Navbar for Admin, Attendant & Client Views
- **Staff & Admin Mobile Navbar ([StaffLayout.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/layouts/StaffLayout/StaffLayout.jsx), [staff-layout.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/layouts/StaffLayout/staff-layout.css))**:
  - Made `.staff-sidebar` sticky (`position: sticky; top: 0; z-index: 50`) on mobile (`<= 68rem`), collapsed `.staff-sidebar-body` by default with `position: fixed; top: 4.25rem` when open (no layout shift), and added a `Menu`/`X` toggle button that closes automatically when selecting a route.
- **Client Portal Mobile Navbar ([ClientPortalPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/client/ClientPortalPage/ClientPortalPage.jsx), [client-portal-page.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/client/ClientPortalPage/client-portal-page.css))**:
  - Added a `Menu`/`X` toggle and collapsible `position: fixed; top: 5.25rem` `.portal-mobile-drawer` inside the sticky `.site-header` on mobile (`<= 48rem`) housing the portal tabs, live occupancy readout, and logout action.

## 2026-11-26 — Reduced Global REM Font Scale
- **Root Font Scaling ([index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css))**:
  - Reduced base `html` font size from `16px` to `14px` and scaled responsive breakpoints down (`13.5px` at `80rem`, `13px` at `68rem`, `12.5px` at `48rem`, `12px` at `30rem`).

## 2026-11-26 — Colocated Component/Layout/Page Folders & Modular CSS Split
- **Per-File Folder Organization (`client/src/components/`, `client/src/layouts/`, `client/src/pages/`)**:
  - Moved all 37 component, layout, and page JSX files into matching per-file folders (e.g., `components/ui/Modal/Modal.jsx`, `layouts/PublicLayout/PublicLayout.jsx`, `pages/public/HomePage/HomePage.jsx`) and updated all relative imports across [App.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/App.jsx) and moved modules.
- **Modular CSS Extraction (`client/src/styles/index.css` → 14 colocated stylesheets)**:
  - Extracted component-, layout-, and page-specific rules out of [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) (reduced from 2,492 lines to 654 lines of global tokens, resets, typography, and shared UI primitives) into 14 colocated kebab-case CSS files:
    - UI components: `empty-state.css`, `file-dropzone.css`, `filter-chips.css`, `live-occupancy-pill.css`, `loading-button.css`, `modal.css`, `pagination.css`, `search-bar.css`, `skeleton.css`.
    - Layouts: `public-layout.css`, `staff-layout.css`.
    - Pages: `home-page.css`, `announcement-detail-page.css`, `admin-coaches.css`.
  - Moved `import './styles/index.css'` ahead of `import App` in [main.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/main.jsx) so global base styles always load before colocated component/page overrides, and imported `filter-chips.css` directly in [ClientPortalPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/client/ClientPortalPage/ClientPortalPage.jsx).
- **Verification**:
  - Verified Vite production build (`npm run build`) succeeded cleanly with zero missing CSS class selectors.

## 2026-11-26 — Inventory EOD Report Type & Additional EOD Statistics
- **Backend EOD Report Endpoints (`inventoryRoutes.js`, `attendanceRoutes.js`)**:
  - Added Admin-only `GET /api/inventory/report` in [inventoryRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/inventoryRoutes.js) supporting Single Day and Date/Time Range filtering (Asia/Manila PHT) and action filtering (`ALL`, `SALE`, `ADDITION`, `ADJUSTMENT`), with movement, sales revenue, top-sold item, net delta, stock alert, and current catalog value statistics.
  - Appended additional attendance statistics (`qrCheckIns`, `manualCheckIns`, `peakHourLabel`, `longestDurationMinutes`) to `GET /api/attendance/report` in [attendanceRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/attendanceRoutes.js).
- **Unified EOD Report Page (`AdminReports.jsx`, `StatusBadge.jsx`)**:
  - Added an **Attendance / Inventory** report type switcher to [AdminReports.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminReports.jsx) sharing the same date/time controls, appending a second statistics row for both types, and adapting the table, **Export Excel** (CSV), and **Export PDF** layouts per report type.
  - Added `ADDITION`, `SALE`, and `ADJUSTMENT` tag styles to [StatusBadge.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/StatusBadge.jsx).

## 2026-11-26 — Coach Card Drag-and-Drop Reordering & Removal of Form Display Order
- **Coach Form & Backend Auto-Order (`AdminCoaches.jsx`, `coachRoutes.js`)**:
  - Removed the manual **Display Order** field from the Add/Edit Coach form in [AdminCoaches.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminCoaches.jsx) and from `coachSchema` in [coachRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/coachRoutes.js); newly created coaches are automatically assigned `maxOrder + 1`.
- **Drag-and-Drop Reorder & Persist (`AdminCoaches.jsx`, `coachRoutes.js`, `index.css`)**:
  - Added drag-and-drop reordering across coach cards in [AdminCoaches.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminCoaches.jsx) with a **Save Order** `LoadingButton` that stays disabled until the card order is changed.
  - Added Admin-only `PATCH /api/coaches/reorder` in [coachRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/coachRoutes.js) using `dbAdapter.runTransaction` to atomically update each coach's `displayOrder` in Firestore (and local persistent store) and record a `COACH_REORDERED` audit log.
  - Added draggable card, grip handle, and drop-target highlight styles in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css).

## 2026-11-26 — Right Slide-In Form Panels & Dashed File Dropzone with Local Previews
- **Right Slide-In Drawer Panels (`Modal.jsx`, `index.css`)**:
  - Replaced centered popup modals in [Modal.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Modal.jsx) with full-height right slide-in panels (`drawer-backdrop`, `drawer-panel`, `drawer-header`, `drawer-body`) featuring smooth `translateX` slide-in and slide-out-to-right closing transitions, gold top accent rule, Escape-key dismiss, body scroll lock, and `role="dialog"` / `aria-modal="true"` accessibility.
  - Styled drawer layouts and form spacing in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) to match the Industrial Iron & Championship Gold design system with zero rounded-card AI slop.
- **Reusable File Dropzone & Deferred Upload Previews (`FileDropzone.jsx`)**:
  - Created [FileDropzone.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/FileDropzone.jsx) with a dashed border drag-and-drop / click-to-browse zone, client-side MIME/size/count validation, local `URL.createObjectURL` image/video thumbnail previews (with cleanup on unmount), and saved-media previews in edit mode.
  - Wired into [AdminAnnouncements.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminAnnouncements.jsx), [AdminCoaches.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminCoaches.jsx), [AdminEquipment.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminEquipment.jsx), and [AdminInventory.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminInventory.jsx). Files remain staged locally in React state and are only uploaded via `FormData` when the form is submitted to the backend.

## 2026-11-25 — Mobile Navbar Solid State & Smooth Transition
- **Mobile Dropdown Navbar Transition (`PublicLayout.jsx`, `index.css`)**:
  - Updated [PublicLayout.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/layouts/PublicLayout.jsx) so `.site-header-solid` is applied whenever `menuOpen` is `true` on the landing page, making the navbar non-transparent over the hero section while the mobile menu is open and reverting to transparent when closed.
  - Updated `.site-header-overlay` and `.site-header-overlay.site-header-solid` in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) to transition `background-color` smoothly, and added a `mobileNavSlideDown` animation for `.nav-links.open`.

## 2026-11-25 — Custom Rounded-Rectangle Gold Scrollbar
- **Scrollbar Styling (`index.css`)**:
  - Added custom WebKit (`::-webkit-scrollbar`, `::-webkit-scrollbar-track`, `::-webkit-scrollbar-thumb`) and Firefox (`scrollbar-width`, `scrollbar-color`) styles in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) with a rounded-rectangle gold thumb (`var(--gold-primary)` / `var(--gold-bright)` on hover, `border-radius: 9999px`) and dark gray slider/track (`#141414`).

## 2026-11-25 — End of Day Report Records (Excel/PDF), Sticky Hero Navbar & Solid Square Tags
- **End of Day Report Records (`/admin/reports`)**:
  - Added Admin-only `GET /api/attendance/report` in [attendanceRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/attendanceRoutes.js) supporting single-day or date/time range filtering (Asia/Manila PHT), pass-type filtering (`ALL`, `MEMBER`, `NON_MEMBER`), and attendance KPI summaries.
  - Created [AdminReports.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminReports.jsx) and wired `/admin/reports` in [App.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/App.jsx) and **EOD Reports** in [StaffLayout.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/layouts/StaffLayout.jsx) with **Export Excel** (UTF-8 BOM CSV) and **Export PDF** (print layout containing the Bomba Fitness Gym logo, name, address, report period/time, KPI strip, and attendance table).
- **Sticky Navbar with Hero Scroll Transition (`PublicLayout.jsx`, `index.css`)**:
  - Made `.site-header` sticky to the top across all public pages; on the landing page, [PublicLayout.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/layouts/PublicLayout.jsx) tracks scroll position against `.hero-banner` to transition smoothly between transparent (`.site-header-overlay`) over the hero and solid (`.site-header-solid`) once scrolled past it.
- **Solid Square Tags (`index.css`)**:
  - Redesigned `.badge`, `.badge-gold`, `.badge-success`, `.badge-warning`, and `.badge-danger` in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) to solid color squares (`border-radius: 0`) with `#0a0a0a` black text.

## 2026-11-25 — QR Pass Export, Membership Type Filtering, Responsive Typography & Announcement Media/Detail Page
- **QR Pass PNG Export (`QRCodeDisplay.jsx`, `ClientPortalPage.jsx`)**:
  - Added native HTML5 Canvas PNG export (`exportable` prop) to [QRCodeDisplay.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/QRCodeDisplay.jsx) and enabled **Export QR Pass (PNG)** on the Member Portal QR Pass tab in [ClientPortalPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/client/ClientPortalPage.jsx).
- **Membership Type (`MEMBER` / `NON_MEMBER`) & Pass Filters**:
  - Added editable `membershipType` (`MEMBER` = Monthly Membership, `NON_MEMBER` = Day Pass) to client records across [clientRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/clientRoutes.js), [authRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/authRoutes.js), [userProjection.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/services/userProjection.js), [attendanceRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/attendanceRoutes.js), [dashboardRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/dashboardRoutes.js), and [seedData.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/services/seedData.js) (server enforces Admin-only updates to `membershipType`).
  - Added Day Pass / Monthly Membership filter chips to **Currently Training Inside** in [AttendantPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/attendant/AttendantPage.jsx), **Centralized History & Logs** in [AdminLogs.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminLogs.jsx), and **Clients Management** in [AdminClients.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminClients.jsx), plus editable Membership Type select in [AdminClientDetail.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminClientDetail.jsx) and walk-in registration forms.
- **Responsive Font Scaling (`index.css`)**:
  - Added proportional REM root font-size scaling (`16px` → `15px` at `80rem` → `14.5px` at `68rem` → `14px` at `48rem` → `13.5px` at `30rem`) and tightened display heading clamps at mobile breakpoints in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css).
- **Announcement Pictures & Videos with Size Limits**:
  - Extended [magicBytes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/utils/magicBytes.js) and [uploadMiddleware.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/middleware/uploadMiddleware.js) with magic-byte validation for images (JPEG, PNG, WebP — max 5 MB each) and videos (MP4, WebM, MOV — max 25 MB each, up to 8 files per announcement).
  - Updated [announcementRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/announcementRoutes.js) (`GET /:id`, multi-media `media[]`, optional `tags[]`) and [AdminAnnouncements.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/admin/AdminAnnouncements.jsx) with client-side size/type validation and removable media lists.
- **Announcement Detail Page (`/announcements/:id`)**:
  - Created [AnnouncementDetailPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/public/AnnouncementDetailPage.jsx) with a two-column hero (Picture/Video Carousel on the left, Title & Body on the right), full-width Tags & Information footer bar, and 4-column **Recent Announcements** grid below.
  - Wired route in [App.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/App.jsx) and linked announcements from [HomePage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/public/HomePage.jsx), [AnnouncementsPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/public/AnnouncementsPage.jsx), and [ClientPortalPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/client/ClientPortalPage.jsx).

## 2026-11-25 — Fix QR Camera Stop Button & Scan Preview Trigger
- **QR Scanner Lifecycle Fix (`AttendantPage.jsx`)**:
  - Updated `stopCamera` in [AttendantPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/attendant/AttendantPage.jsx) to set `cameraActive` to `false` immediately (so the **Stop Camera** button never lingers during async `html5-qrcode` teardown) and cancel pending/in-flight camera starts via `cameraSessionRef` and `startTimerRef`.
  - Added single-scan lock (`scanLockRef`), trimmed decoded QR payloads, and triggered `requestPreview({ qrPayload })` directly without blocking on `await stopCamera()`, ensuring valid scanned attendance codes immediately populate the input and open the Step 2 confirmation card.

## 2026-11-25 — Disabled & Loading States for All Async Action Buttons
- **Reusable Component (`LoadingButton.jsx`)**:
  - Created [LoadingButton.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/LoadingButton.jsx) to automatically disable async action buttons (`disabled={disabled || loading}`, `aria-busy="true"`), show an inline spinner (`.btn-spinner`), and display clear in-progress text (`loadingText`).
  - Added `.btn:disabled` grayscale/opacity, `.btn-loading` (`cursor: wait`), and `.btn-spinner` animation in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css) (respecting `prefers-reduced-motion`).
- **Wired Across All Async Buttons (15 files)**:
  - Auth & Layouts: `LoginPage.jsx`, `RegisterQrPage.jsx`, `ForceChangePasswordPage.jsx`, `StaffLayout.jsx`.
  - Portal & Attendant: `ClientPortalPage.jsx`, `AttendantPage.jsx`.
  - Admin: `AdminDashboard.jsx`, `AdminClients.jsx`, `AdminClientDetail.jsx`, `AdminStaff.jsx`, `AdminCoaches.jsx`, `AdminEquipment.jsx`, `AdminEquipmentDetail.jsx`, `AdminInventory.jsx`, `AdminAnnouncements.jsx`.

## 2026-11-25 — Reusable Pagination & Empty State ("No Records Found") Across Tables and Record Pages
- **Reusable Components & Hook**:
  - Created [usePagination.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/hooks/usePagination.js) with `usePagination(items, pageSize, resetKey)` (auto-clamps on list shrink, resets to page 1 on filter/search change) and `getPageRange(currentPage, totalPages)` for ellipsis page windows.
  - Created [Pagination.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Pagination.jsx) (`Showing X–Y of N`, Prev/Next, numbered pages with `aria-current="page"`, keyboard focus ring, and responsive compact controls).
  - Created [EmptyState.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/EmptyState.jsx) rendering a clean centered "No Records Found" display with an SVG `Inbox` icon in both table-row (`colSpan`) and standalone panel modes.
  - Added docked table pagination and empty-state styling matching the Industrial Iron & Championship Gold design system in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css).
- **Wired Across All Tables & Record Pages (15 pages / 16 lists)**:
  - Admin: `AdminClients.jsx`, `AdminStaff.jsx`, `AdminCoaches.jsx`, `AdminEquipment.jsx`, `AdminInventory.jsx`, `AdminAnnouncements.jsx`, `AdminLogs.jsx`, `AdminClientDetail.jsx`, `AdminEquipmentDetail.jsx`, `AdminInventoryDetail.jsx`.
  - Attendant & Portal: `AttendantPage.jsx` (Member Lookup + Currently Training Inside), `ClientPortalPage.jsx` (Personal Attendance History).
  - Public: `EquipmentPage.jsx`, `ProductsPage.jsx`, `AnnouncementsPage.jsx`.

## 2026-11-25 — Reusable Skeleton Loaders Across All Data-Fetching Views
- **Reusable Component (`Skeleton.jsx`)**:
  - Built [Skeleton.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/Skeleton.jsx) with 10 types (`text`, `rect`/`image`, `circle`/`avatar`, `card`, `stat`, `table`, `table-rows`, `list`, `detail`, `dashboard`) and customizable props (`animation: 'shimmer' | 'pulse' | 'none'`, `width`, `height`, `size`, `radius`, `aspectRatio`, `count`, `rows`, `columns`, `lines`, `gap`, `showImage`, `imageHeight`, `showFooter`, `showAvatar`, `showTrailing`, `divided`, `label`, `className`, `style`).
  - Added obsidian-and-gold shimmer/pulse styles, `.sr-only` screen-reader labels (`role="status"`, `aria-busy="true"`), and `@media (prefers-reduced-motion: reduce)` fallbacks in [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css).
- **Wired Across All External Data-Fetching Views (19 components/pages)**:
  - Public: `HomePage.jsx`, `EquipmentPage.jsx`, `ProductsPage.jsx`, `AnnouncementsPage.jsx`.
  - Auth & Portals: `ProtectedRoute.jsx`, `RegisterQrPage.jsx`, `ClientPortalPage.jsx`, `AttendantPage.jsx`.
  - Admin: `AdminDashboard.jsx`, `AdminClients.jsx`, `AdminClientDetail.jsx`, `AdminStaff.jsx`, `AdminCoaches.jsx`, `AdminEquipment.jsx`, `AdminEquipmentDetail.jsx`, `AdminInventory.jsx`, `AdminInventoryDetail.jsx`, `AdminAnnouncements.jsx`, `AdminLogs.jsx`.

## 2026-11-24 — Login Resilience & Credential Auto-Fill
- **Login UX & Visibility**:
  - Added "Show / Hide Password" toggle to the login form in [LoginPage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/auth/LoginPage.jsx).
  - Added a "Quick Login Accounts (Click to Auto-Fill)" panel allowing one-click credential auto-fill for Admin, Attendant, and Client without typos.
  - Added username resolution endpoint `/api/auth/lookup-identifier` in [authRoutes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/routes/authRoutes.js) so users can log in with either their username (`bomba_admin`, `desk_attendant`, `juan_lifter`) or their email address (`admin@bombafitnessgym.com`, etc.) seamlessly even when Firebase Auth is active.
- **Firebase Authentication Accounts Created & Synchronized**:
- **Firebase Auth Accounts Provisioned**:
  - Successfully created Firebase Auth accounts with custom user claims (`role`) and synchronized matching user profiles in Cloud Firestore via [seedAuthUsers.mjs](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/scripts/seedAuthUsers.mjs):
    1. **Admin**: `admin@bombafitnessgym.com` / `Admin@Bomba2026!` (UID: `admin-bomba-01`, Role: `ADMIN`)
    2. **Gym Attendant**: `desk@bombafitnessgym.com` / `Attendant@Bomba2026!` (UID: `attendant-bomba-01`, Role: `ATTENDANT`)
    3. **Client**: `juan@example.com` / `Client@Bomba2026!` (UID: `client-bomba-01`, Role: `CLIENT`)

## 2026-11-24 — Cloud Firestore Connection, Auto-Seeding & Security Rules Fix
- **Cloud Firestore Auto-Seed**:
  - Implemented automatic database seeding in [firebase.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/config/firebase.js): on server start, if `gymStats/live` does not exist in Cloud Firestore, the server populates `gymStats/live`, starter coaches, equipment items, maintenance logs, inventory products, stock logs, announcements, and staff accounts in a single batch.
- **Environment & Key Sanitization**:
  - Enhanced [env.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/config/env.js) to load root `.env` as a fallback when `server/.env` is unconfigured, and added auto-sanitization to strip trailing characters after `-----END PRIVATE KEY-----`.
  - Removed accidental trailing `\nY` from `FIREBASE_PRIVATE_KEY` in [.env](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/.env) and synced to [server/.env](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/.env).
- **Client Real-Time Listener Resilience**:
  - Added safe error callback to `onSnapshot` in [useLiveOccupancy.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/hooks/useLiveOccupancy.js) to eliminate uncaught permission-denied console exceptions when Firestore rules are not yet published.
- **Documentation**:
  - Recorded findings and preventive measures in [lessons-learned.md](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/lessons-learned.md).

## 2026-11-24 — Initial Production Build & Security Verification
- **Landing Page & Hero Redesign (`/anti-ui-slop` + `/ui-ux-pro-max`)**:
  - Replaced split hero with a 100%-width full-bleed cinematic hero ([HomePage.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/pages/public/HomePage.jsx)) featuring centered italicized uppercase display typography, crisp primary CTA, overlaid transparent-to-dark navbar, flush edge-to-edge top utility bar, and a gradual fade-to-black bottom gradient into `#0a0a0a`.
  - Removed AI-slop pulsing spot markers, pill badges, and repetitive boxed card grids across the landing page ([LiveOccupancyPill.jsx](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/components/ui/LiveOccupancyPill.jsx), [index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css)).
  - Expanded public layout and landing page containers to span the full available viewport width with clean responsive edge padding (`clamp(1.25rem, 3.2vw, 3.25rem)`) and no heavy side borders.
- **Asset Update**:
  - Updated all references to the gym logo from `bomba-logo.jpg`/`bomba-logo.jpeg` to `bomba-logo.png` across `client/index.html`, `PublicLayout.jsx`, `StaffLayout.jsx`, and `ClientPortalPage.jsx`.
- **Repository & Secrets Hygiene**:
  - Created [.gitignore](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/.gitignore) excluding `.env`, `.env.*`, `client/.env*`, `server/.env*`, service account JSONs, `node_modules/`, `dist/`, `server/uploads/`, and `server/data/local-db.json`.
  - Created root [.env](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/.env), [server/.env](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/.env), and [client/.env](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/.env) with documented placeholders for Firebase Admin SDK and Firebase Client SDK.
  - Added [firestore.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/firestore.rules) and [storage.rules](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/storage.rules) denying all client-side writes ("Never Trust the Client") and exposing only `gymStats/live` and approved public catalogs for read access.
- **Backend API (`server/`)**:
  - Built Express + Firebase Admin SDK API with automatic local persistent JSON datastore fallback when `.env` contains placeholder Firebase credentials ([firebase.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/config/firebase.js)).
  - Implemented strict RBAC (`ADMIN`, `ATTENDANT`, `CLIENT`), IDOR ownership checks, rate limiting, and magic-byte binary image signature validation ([magicBytes.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/src/utils/magicBytes.js)).
  - Implemented 30-minute single-use QR registration tokens, offline walk-in registration with one-time temporary passwords and forced first-login password change, two-step QR/manual attendance with 60-second duplicate-scan cooldown, overnight stale-session auto-checkout (`reconcileStaleSessions`), non-negative inventory stock transactions, equipment maintenance logs, staff account management, and append-only `auditLogs`.
- **Frontend (`client/`)**:
  - Built an Industrial Iron & Championship Gold REM-based design system ([index.css](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/styles/index.css)) incorporating the official Bomba Fitness Gym logo and flexing athlete hero photograph.
  - Implemented Public Website (`/`, `/pricing`, `/equipment`, `/products`, `/announcements`, `/login`, `/register`), Client Portal (`/portal`, `/change-password`), Gym Attendant Terminal (`/attendant`), and Admin Panel (`/admin/*`).
  - Integrated Firestore `onSnapshot` live occupancy tracking ([useLiveOccupancy.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/hooks/useLiveOccupancy.js)) and 300ms debounced search across tables/catalogs ([useDebounce.js](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/client/src/hooks/useDebounce.js)).
- **Verification**:
  - Verified Vite production build (`client/dist/` built cleanly in 11.88s).
  - Executed [verify.mjs](file:///c:/Users/Isaac/Downloads/BombaFitnessGym/server/scripts/verify.mjs) covering 401/403 RBAC & IDOR checks, single-use 30m QR registration, walk-in forced password change, two-step attendance + 60s cooldown, negative stock rejection, and magic-byte upload blocking — all 8 test groups passed.
