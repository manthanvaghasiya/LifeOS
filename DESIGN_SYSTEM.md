# LifeOS Design System Reference (`Studio` & `Classic`)

Use this single source of truth whenever building, updating, or polishing any LifeOS page or component.
- Say **"Studio"** → follow the **Studio (Minimal SaaS)** spec.
- Say **"Classic"** → follow the **Classic (Floating Pill & Glow)** spec.
- Both styles share the exact same routes, APIs, React Query cache, offline queue, and data logic — only visual tokens and shell layout change via `uiStyle` (`'minimal'` | `'classic'`) from `src/context/ThemeContext.jsx` and `data-ui-style` on `<html>`.

---

## Quick Comparison

| Aspect | **Studio** (`uiStyle = 'minimal'`) | **Classic** (`uiStyle = 'classic'`) |
|---|---|---|
| Vibe | Linear / Stripe / Notion / Apple minimalism | Vibrant, glassmorphic, energetic LifeOS original |
| Desktop Nav | Collapsible left sidebar (`236px` ↔ `68px`) + `56px` topbar | Centered floating pill top navbar (`max-w-7xl`) |
| Mobile Nav | Docked clean bottom bar (`border-t`, 5 tabs) | Floating rounded pill bottom bar (`rounded-[2rem]`, 5 tabs) |
| Background | Solid neutral `#F7F8FA` / `#10141D` | `#F8FAFC` / `#020617` + animated ambient blur blobs |
| Primary Accent | `#4263EB` (light) / `#7592FF` (dark) | `#2563EB` (light) / `#60A5FA` (dark) |
| Card Radius | `14px` (`ds-card`) | `24px` (`rounded-[1.5rem]` / `rounded-[2rem]`) |
| Control Radius | `8–10px` | `12–16px` / pills (`rounded-full`) |
| Shadows | Minimal hairline border (`shadow-xs`) | Soft elevated glass shadows + blur |
| Balance Hero Card | Clean neutral `ds-card` with subtle accent icon | Blue-to-indigo gradient hero (`from-blue-600 to-indigo-700`) |
| Page Title | `26–30px`, `font-semibold`, tight tracking (`-0.02em`) | `30–36px`, `font-black`, optional gradient highlight |
| Persistence | `localStorage['lifeos_ui_style'] = 'minimal'` | `localStorage['lifeos_ui_style'] = 'classic'` |

---

## 1. Studio Design Style (`data-ui-style="minimal"`)

### Exact Color Tokens (`src/index.css`)
**Light Mode**
- Canvas (`--bg-primary`): `#F7F8FA`
- Subtle / Secondary (`--bg-secondary`): `#EEF1F5`
- Surface / Cards (`--bg-surface`): `#FFFFFF`
- Primary Text (`--text-primary`): `#172033`
- Secondary Text (`--text-secondary`): `#707B8C`
- Border (`--border-color`): `#E6E9EF`
- Accent (`--accent`): `#4263EB` (hover: `#364FC7`, soft: `rgba(66, 99, 235, 0.10)`)
- Success (`--success`): `#16A36A` (soft: `rgba(22, 163, 106, 0.10)`)
- Warning (`--warning`): `#E6A23C` (soft: `rgba(230, 162, 60, 0.12)`)
- Danger (`--danger`): `#E05252` (soft: `rgba(224, 82, 82, 0.10)`)

**Dark Mode**
- Canvas (`--bg-primary`): `#10141D`
- Subtle / Secondary (`--bg-secondary`): `#171D29`
- Surface / Cards (`--bg-surface`): `#1C2432`
- Primary Text (`--text-primary`): `#F3F5F9`
- Secondary Text (`--text-secondary`): `#A1AABA`
- Border (`--border-color`): `#2B3545`
- Accent (`--accent`): `#7592FF` (hover: `#8FA7FF`, soft: `rgba(117, 146, 255, 0.14)`)
- Success (`--success`): `#2BC48A` (soft: `rgba(43, 196, 138, 0.14)`)
- Warning (`--warning`): `#F0B44C` (soft: `rgba(240, 180, 76, 0.14)`)
- Danger (`--danger`): `#F06A6A` (soft: `rgba(240, 106, 106, 0.14)`)

### Layout Shell (`Navbar.jsx` + `App.jsx`)
- **Sidebar (`lg+`):** Fixed left, `w-[236px]` expanded / `w-[68px]` collapsed (`localStorage['lifeos_sidebar_collapsed']`), `200ms ease-out` transition, tooltips when collapsed.
  - **MAIN:** Overview (`/`), My Day (`/routine`), Notes & Leads (`/notes`)
  - **MONEY:** Finance (`/transactions`), Khata (`/transactions?tab=khata`), Investments (`/assets`)
  - **LIFESTYLE:** Habits (`/habits`), Tasks (`/routine?tab=tasks`), Goals (`/routine?tab=goals`), Health (`/health`)
  - **MANAGEMENT:** Reports (`/review`), Settings (`/settings`)
- **Topbar (`lg+`):** Fixed `h-14` (`56px`), offset left by sidebar width. Left: breadcrumb (`LifeOS / Page`). Right: `Studio | Classic` switch, `Ctrl+K` Search, `+ Quick Add` button, Reminders bell, Theme toggle.
- **Content Area:** `max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6`.

### Preferred Classes & Primitives
- Use semantic Tailwind tokens: `bg-canvas`, `bg-subtle`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-accent`, `text-accent`, `text-success`, `text-warning`, `text-danger`.
- Use utility classes: `ds-card`, `ds-card-hover`, `ds-btn-primary`, `ds-btn-secondary`, `ds-input`, `ds-page-title`, `ds-section-title`, `ds-stat-value`, `tabular`.
- Use shared React primitives from `src/components/ui/ds/index.jsx`: `Card`, `Button`, `Badge`, `ProgressBar`, `SectionHeader`, `EmptyState`.

### Do / Don't (Studio)
- **Do:** Calm borders, whitespace, `tabular-nums` for currency/stats, compact 4px spacing scale, clear active tint (`bg-accent-soft text-accent`), crisp focus rings (`:focus-visible`).
- **Don't:** Animated background blobs, neon glows, oversized `rounded-[2.5rem]` cards, bouncing icons, excessive gradients, or decorative clutter.

---

## 2. Classic Design Style (`data-ui-style="classic"`)

### Exact Color Tokens (`src/index.css`)
**Light Mode**
- Canvas (`--bg-primary`): `#F8FAFC`
- Subtle (`--bg-secondary`): `#F1F5F9`
- Surface (`--bg-surface`): `#FFFFFF`
- Primary Text (`--text-primary`): `#0F172A`
- Secondary Text (`--text-secondary`): `#64748B`
- Border (`--border-color`): `#E2E8F0`
- Accent (`--accent`): `#2563EB` (hover: `#1D4ED8`, soft: `rgba(37, 99, 235, 0.10)`)

**Dark Mode**
- Canvas (`--bg-primary`): `#020617`
- Subtle (`--bg-secondary`): `#0F172A`
- Surface (`--bg-surface`): `rgba(15, 23, 42, 0.72)` with `backdrop-filter: blur(14px)`
- Primary Text (`--text-primary`): `#F8FAFC`
- Secondary Text (`--text-secondary`): `#94A3B8`
- Border (`--border-color`): `#1E293B`
- Accent (`--accent`): `#60A5FA` (hover: `#3B82F6`, soft: `rgba(96, 165, 250, 0.14)`)

### Layout Shell (`Navbar.jsx` + `App.jsx`)
- **Desktop Navbar (`lg+`):** Fixed top floating glass pill container (`max-w-7xl mx-auto rounded-2xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl shadow-lg`), centered pill nav links (`Home`, `Health`, `Assets`, `Focus`, `Habits`, `Finance`, `Notes`), right XP bar (`2xl+`), `Studio | Classic` switch, Search icon, Theme toggle, gradient-ring avatar.
- **No left sidebar offset** (`lg:pl-0` automatically via `ShellContainer`).
- **Ambient Background (`AmbientBackground.jsx`):** Soft animated radial blur blobs (`blue`, `rose`, `indigo`, `violet`, `animate-blob`) rendered strictly in Classic mode.
- **Mobile Bottom Nav (`< lg`):** Floating rounded pill bar (`left-3 right-3 rounded-[2rem] shadow-2xl`) with blue filled active tab pills (`bg-blue-600 text-white`).

### Signature Visuals (Classic)
- **Hero Balance Card:** `bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[2rem] text-white shadow-xl shadow-blue-500/20`.
- **Greeting Header:** Bold `text-3xl md:text-4xl font-black` with blue-to-indigo gradient name highlight and solid dark/white pill `Quick Spend` CTA.
- **Cards:** `rounded-[1.5rem]` / `rounded-[2rem]`, elevated soft shadow (`0 4px 20px -4px rgba(15, 23, 42, 0.08)`), dark-mode glass blur.

---

## 3. Soft Indigo Bento Desktop Design (`lg+`, Default in `uiStyle = 'minimal'`)

Laptop/desktop (`1024px+`) uses the **Soft Indigo Bento** shell & 3-row 12-column Overview dashboard while keeping mobile (`< lg`), bottom navigation, `ModalBottomSheet`, and `Classic` mode completely intact.

### Color Tokens (`tailwind.config.js` & `src/index.css`)
- **Canvas (`--bento-canvas` / `bg-bento-canvas`):** `#F5F6FA` (light) / `#0F111A` (dark)
- **Card (`--bento-card` / `.bento-card`):** `#FFFFFF` (light) / `#171A26` (dark), `rounded-3xl`, `shadow-[0_8px_30px_rgba(20,21,34,0.04)]`, `border border-slate-200/50 dark:border-slate-800/60`
- **Soft Tint Surface (`--bento-tint` / `.bento-tint`):** `#F1F2FA` (light) / `#202436` (dark)
- **Primary Indigo (`--bento-indigo`):** `#6C6CE5` (hover `#5A5AD6`)
- **Deep Dark CTA (`--bento-dark`):** `#141522`
- **Semantics:** Mint `#2DD4BF` (positive / habits ring), Soft Rose `#FB7185` (urgent / budget or SIPs ring)

### Desktop Shell (`src/components/layout/DesktopShell.jsx`)
- **Left Curved Indigo Icon Rail (`hidden lg:flex`):** `72px` wide fixed `#6C6CE5` dock with rounded corners, monochrome white Lucide icons + hover tooltips, active route in crisp white `rounded-2xl` tile (`Dashboard`, `Finance`, `Assets & IPOs`, `Habits`, `Routines`, `Goals`, `Health`, `Notes & Leads`, `Settings`).
- **Top Utility Bar (`hidden lg:flex`):**
  - Left: Dynamic page-wise sub-navigation tabs (`Finance`: `Overview & Ledger`, `Business Khata`, `Budgets`, `Recurring Bills`; `Investments`: `Holdings`, `SIP Schedules`, `Gold & Silver`, `Mainboard IPOs`; `Focus`: `Daily Routine`, `Tasks`, `Goals`) or crisp page title + context subtitle on single-view pages. In-page tab bars hide on `lg+` in Bento mode (`lg:hidden`) to avoid duplication.
  - Center: Rounded-full search / command pill (`Ctrl+K`)
  - Right: Segmented `Light | Dark` pill, Reminders bell, soft-indigo JSON `Export` pill, `#141522` `+ Quick Add` CTA pill (no duplicate Settings button — Settings lives on the left indigo rail).
- **Content Offset:** `ShellContainer` applies `lg:pl-[96px]` across all authenticated pages when `!isClassic`.

### Overview Bento Grid (`src/pages/Dashboard.jsx` < 200 lines + `src/components/dashboard/bento/`)
- **Row 1 (`BentoHeroRow`):** `col-span-4` greeting + summary, `col-span-2` soft-tint `+ Quick Add` tile, `col-span-6` 3 white shortcut/stat cards (`Cashflow`, `Portfolio & IPOs`, `Habits Streak`).
- **Row 2 (3 equal `col-span-4`):** `SmartAlertsCard`, `PriorityFocusCard`, `WeeklyRoutineCard`.
- **Row 3 (`6 + 2 + 4`):** `TodayProgressCard`, `SpotlightXpCard` (solid `#6C6CE5` vertical card with Level, XP, Streak & `#141522` `Open Review` pill), `BentoRightMetrics` (Habits `%` teal SVG ring, Budget/SIPs `%` rose SVG ring, `NextCheckpointCard` with `Snooze` & `Confirm`).

---

## 4. Shared Rules (All Styles)
- **Typography:** `Inter` (`font-sans`), `tabular-nums` on every ₹ value, percentage, date counter, and streak.
- **Motion:** 100–150ms button feedback, 150–200ms hover/modal/page transitions, 180–220ms sidebar collapse. Always respect `@media (prefers-reduced-motion: reduce)`.
- **Accessibility:** WCAG 2.2 AA contrast, semantic HTML, visible `:focus-visible` outlines, `aria-label` on icon-only buttons, never convey status by color alone.
- **Mobile & Capacitor:** Safe-area inset padding (`env(safe-area-inset-*)`), `44px+` touch targets, `no-scrollbar` momentum scrolling, bottom sheets via `ModalBottomSheet.jsx`.
- **Data Honesty:** Never fabricate KPIs, trends, or live-price labels (explicitly mark manually updated prices as `Manual prices`).
- **Switch Implementation:** Always import `{ useTheme }` from `src/context/ThemeContext.jsx` to read `uiStyle` (`'minimal'` = Studio, `'classic'` = Classic) and update via `setUiStyle` / `toggleUiStyle`.
- **Core Files:**
  - Tokens: `src/index.css`, `tailwind.config.js`
  - State: `src/context/ThemeContext.jsx`
  - Primitives: `src/components/ui/ds/index.jsx`
  - Shell: `src/components/layout/Navbar.jsx`, `src/App.jsx` (`ShellContainer`)
  - Background: `src/components/ui/AmbientBackground.jsx`
  - Overview: `src/components/dashboard/DashboardHeader.jsx`, `DashboardStats.jsx`, `OverviewSummaryWidgets.jsx`, `DashboardCustomizer.jsx`
  - Settings picker: `src/pages/Settings.jsx` (Appearance tab)
