# LifeOS Design System — Soft Blue Bento

Single unified visual system for **Laptop Web** and **Capacitor Android**.
There is only **one** theme architecture (`Light` / `Dark` mode via `ThemeContext`). Legacy Classic / Studio style switchers have been removed (`origin/old-backup` preserves pre-redesign history on GitHub).

---

## 1. Color & Surface Tokens (`src/index.css` & `tailwind.config.js`)

| Token | CSS Variable | Tailwind Class | Light (Default) | Dark |
|---|---|---|---|---|
| Canvas | `--bg-canvas` | `bg-canvas` | `#F4F7FB` | `#0E121B` |
| Surface / Card | `--bg-surface` | `bg-surface` | `#FFFFFF` | `#161C29` |
| Soft Tint Surface | `--bg-subtle` | `bg-subtle` / `.bento-tint` | `#EEF3FB` | `#1D2638` |
| Hairline Border | `--border-subtle` | `border-line` | `#E4EAF3` | `#263147` |
| Text Primary | `--text-primary` | `text-ink` | `#141522` | `#F3F5FA` |
| Text Secondary | `--text-secondary` | `text-ink-secondary` | `#5B6175` | `#9CA3B8` |
| Text Muted | `--text-muted` | `text-ink-muted` | `#8E94A8` | `#6B728A` |
| Primary Blue | `--accent` | `bg-accent` / `text-accent` | `#2563EB` | `#2563EB` |
| Accent Hover | `--accent-hover` | `hover:bg-accent-hover` | `#1D4ED8` | `#3B82F6` |
| Accent Soft | `--accent-soft` | `bg-accent-soft` | `#EFF6FF` | `rgba(37,99,235,0.18)` |
| Positive / Mint | `--positive` | `text-positive` / `bg-positive-soft` | `#059669` | `#2DD4BF` |
| Negative / Rose | `--negative` | `text-negative` / `bg-negative-soft` | `#E11D48` | `#FB7185` |
| Warning / Amber | `--warning` | `text-warning` / `bg-warning-soft` | `#D97706` | `#F59E0B` |
| Deep Dark CTA | `#141522` | — | `#141522` | `#6C6CE5` |

> **Compatibility Aliases:** `--bento-*`, `--bg-primary`, `--bg-secondary`, `--border-color`, `--success`, and `--danger` all map onto the unified tokens above.

---

## 2. Typography, Radii & Utilities

- **Font Family:** `Inter`, system-ui fallback (`font-sans`).
- **Tabular Numerals:** `.num` / `.tabular` applies `font-variant-numeric: tabular-nums` on every ₹ currency figure, percentage, counter, streak, and date column.
- **Bento Cards:** `.bento-card` — `rounded-3xl`, subtle hairline border, whisper-soft elevation (`shadow-[0_8px_30px_rgba(20,21,34,0.04)]`).
- **Soft Tint Surface:** `.bento-tint` — `#EEF3FB` (light) / `#1D2638` (dark) for Quick Add tile, secondary pills, and soft buttons.
- **Controls:** `h-11` (`44px`) on mobile / Capacitor Android, `md:h-10` (`40px`) on desktop, `rounded-[10px]` / `rounded-full` for pills.
- **Safe Areas & Motion:** `.pt-safe` / `.pb-safe` for Capacitor Android insets; thin styled scrollbars + `.no-scrollbar`; global `prefers-reduced-motion` support and WCAG 2.2 AA `:focus-visible` outlines.

---

## 3. Navigation Shell & Unified Capture

### Desktop (`lg+`, `src/components/layout/DesktopShell.jsx`)
- **Curved Soft Blue Left Icon Rail (`64px` wide, pure navigation):** Fixed organic wave-capped `#2563EB` icon dock below the top bar with crisp white monochrome Lucide icons, floating white rounded-2xl active pill tile (`layoutId="desktop-rail-active"`), live **`G` + key** navigation chords (`G D`, `G R`, `G H`, `G G`, `G F`, `G A`, `G L`, `G N`, `G V`, `G S`), and dark hover tooltips with keycap chords. Zero footer clutter — Settings, Theme, and Profile live in the top navbar.
- **Single-Row `64px` Sticky Top Utility Bar:**
  - Left: LifeOS brand logo (`logo.webp` light / `logo-white.webp` dark) + contextual module sub-tabs (`Finance`, `Investments`, `Routine`) or minimal quick workspace links (`Dashboard`, `Finance`, `Investments`, `Routine`).
  - Center: Sleek rounded-full **`⌘K`** Command & AI Capture trigger pill.
  - Right: Segmented **`Light | Dark`** pill toggle (`bg-accent` sliding pill), conditional `OfflineSyncPill`, notification bell, **Settings** icon button, **Profile** avatar dropdown (XP bar, Account, Preferences, Sign out), and high-contrast rounded-full **`+ Quick Add`** CTA (`#141522` light / `bg-accent` dark).
  - Scroll-aware frosted backdrop & hairline border when `scrollY > 8`.

### Mobile & Capacitor Android (`< lg`, `src/components/layout/Navbar.jsx`)
- **Slim Sticky Top Header:** Page title, conditional `OfflineSyncPill variant="dot"`, Search icon, and compact blue `+` Quick Add button.
- **5-Slot Translucent Bottom Tab Bar:** **`Home | Focus | Habits | Finance | More`** (no center `+` button). `More` opens a bottom sheet drawer for `Investments & IPOs`, `Business Khata`, `Health`, `Notes`, `Weekly Review`, `Reminders`, `Settings`, and the `Light | Dark` toggle.

### Unified Capture
- **`CommandPalette.jsx`:** `Ctrl K` opens instant navigation, live records search, and inline AI quick capture.
- **`QuickAddModal.jsx`:** Tabbed `ResponsiveModal` (`Expense | Task | Habit Log | Note | AI Parse`). Mounted lazily only when open.

---

## 4. 3-Row Soft Blue Bento Dashboard (`src/pages/Dashboard.jsx`)

Fully responsive 12-column grid (`grid-cols-12`, stacking cleanly on `< lg` with zero horizontal overflow at `360px`/`768px`):

1. **Row 1 (`BentoHeroRow`):** Greeting + daily summary (`lg:col-span-4`), soft-tint `+ Quick Add` tile (`lg:col-span-2`), and 3 stat/shortcut cards (`lg:col-span-6`: Cashflow, Portfolio & IPOs, Habits Streak).
2. **Row 2:** `SmartAlertsCard` (`lg:col-span-4`), `PriorityFocusCard` (`lg:col-span-4`), `WeeklyRoutineCard` (`lg:col-span-4` with interactive Mon–Sun strip and dotted timeline).
3. **Row 3:** `TodayProgressCard` (`lg:col-span-6` with All/Habits/Tasks filter), tall solid `#2563EB` `SpotlightXpCard` (`lg:col-span-2`), and `BentoRightMetrics` (`lg:col-span-4` with 2 circular SVG progress rings + Next Checkpoint card).

---

## 5. Sub-Page Tabs & Reusable Primitives (`src/components/ui/ds/`)

Module sub-tabs (`Finance`, `Investments`, `Routine`) live **inside each page** below `PageHeader` using Framer Motion `SegmentedTabs` so the `56px` desktop header stays strictly 3-zone and clutter-free.

| Module | Exports | Purpose |
|---|---|---|
| `Layout.jsx` | `PageContainer`, `PageHeader`, `SectionHeader` | Consistent page framing & title hierarchy |
| `Card.jsx` | `Card`, `KpiCard` | Hairline cards & tabular-nums KPI stat tiles |
| `SegmentedTabs.jsx` | `SegmentedTabs` | Sliding pill tab switcher (scrollable on mobile) |
| `Controls.jsx` | `Button`, `Badge`, `ProgressBar` | Unified buttons (`44px`/`40px`), semantic badges, progress bars |
| `FormFields.jsx` | `Input`, `Select`, `SearchInput` | Accessible inputs, native Android selects, clearable search |
| `Feedback.jsx` | `EmptyState`, `ResponsiveModal` | Centered desktop dialog / native mobile bottom sheet |
