<p align="center">
  <img src="docs/icon.svg" alt="GTD App Icon" width="104" height="104" />
</p>

# 🧭 GTD App — Getting Things Done® Productivity System

> A modern, offline-first GTD productivity web application featuring interactive Horizons of Focus visualization (Graph, Kanban & Cards), unified project & next action tracking, guided weekly reviews, and least-privilege two-way Google Sheets synchronization.

**[Live App](https://anshulk.github.io/gtd/)** · **[Privacy Policy](https://anshulk.github.io/gtd/privacy.html)** · **[Terms of Service](https://anshulk.github.io/gtd/terms.html)**

---

## ✨ Overview

**GTD App** is a faithful, end-to-end digital implementation of David Allen's **Getting Things Done (GTD)** methodology. It bridges high-altitude long-term purpose and vision with ground-level runway execution, providing a calm, uncluttered workspace to capture open loops, clarify next actions, and stay aligned across every horizon.

Designed with a dark obsidian & champagne gold aesthetic, it runs 100% client-side in your browser and works seamlessly on desktop and mobile devices as an installable Progressive Web App (PWA).

---

## 📸 App Preview & Screenshots

<p align="center">
  <img src="docs/screenshots/horizons-matrix-desktop.png" alt="GTD Horizons of Focus Matrix (Desktop)" width="100%" />
  <br />
  <em>Desktop View: Horizons of Focus organizing H5 Purpose &amp; H4 Vision, H2 Areas of Focus, H3 1–2Y Goals, and H1 Projects &amp; Runway actions with vertical alignment.</em>
</p>

<br />

<p align="center">
  <img src="docs/screenshots/cockpit-mobile.png" alt="GTD Flight Control Cockpit (Mobile)" width="380" />
  <br />
  <em>Mobile View: Responsive Flight Control Cockpit displaying horizon tallies, weekly review status badges, and one-tap quick capture.</em>
</p>

---

## 🚀 Key Features

### 1. 🎛️ Flight Control Cockpit (`Cockpit`)
- **6-Domain Balance Radar (`CockpitSpiderChart`)**: Visualizes horizon & project coverage across core life domains.
- **System Health Alerts**: Highlights stalled active projects (missing a Next Action) and Weekly Review cadence status.
- **Quick Triage & Tag Filtering**: Jump directly into high-priority runway tasks, filter by tags, or capture thoughts on the fly.

### 2. 🏔️ Horizons of Focus (All 6 Altitudes)
Connect every task from Ground to 50,000+ ft:
- **Horizon 5 (50,000+ ft) — Purpose & Principles**: Core mission, non-negotiable values, and guiding principles.
- **Horizon 4 (40,000 ft) — Vision**: Long-term directional outcomes (3–5+ years) — serves as the primary authority for **Life Domain**, automatically inherited down through H2 Areas, H3 Goals, and H1 Projects.
- **Horizon 3 (30,000 ft) — Goals & Objectives**: Tangible 1–2 year milestones aligned with your visions.
- **Horizon 2 (20,000 ft) — Areas of Focus & Responsibility**: Ongoing roles and maintenance standards.
- **Horizon 1 (10,000 ft) — Current Projects**: Multi-step outcomes achievable within a year.
- **Runway (Ground) — Next Actions**: Concrete, physical next steps.

Includes **3 interactive view modes** — **Graph** (expandable/collapsible hierarchy tree with 75%–125% zoom controls), **Kanban** (Altitude Cascade columns), and **Cards** — plus a collapsible filter bar for Search, Life Domain, and Altitude.

### 3. 📋 Projects & Unified Detail Modal
- **Single Project Modal Workflow**: Clicking any project card anywhere in the app (Projects, Horizons Graph/Kanban/Cards, Cockpit, Actions, or Global Search) opens the unified `ProjectDetailModal`.
- **Inline Icon Field Editing**: Edit project title, horizon alignment, status, priority, target date, desired outcome, and notes directly inline via field-level edit icons.
- **Cascading Project Completion**: Marking a project complete triggers a confirmation dialog (`ConfirmProjectCompleteModal`) and automatically marks all incomplete child action items as completed.
- **Stalled Project Detection**: Automatically flags active projects that have no open Next Actions.

### 4. ⚡ Actions & Lists (`Actions & Lists`)
- **Dedicated Lists**: Switch smoothly between **Next Actions**, **Inbox**, **Waiting For**, and **Someday / Maybe**.
- **Collapsible Add Action Bar**: Keep your workspace clean—use the **Add Action** button (or project group `+` triggers) to expand the action creation card when needed.
- **Unified Multi-Tag System**: Organize actions with `@computer`, `#urgent`, or custom tags via a compact, collapsible `TagInput` across modals and list filters.
- **Project Grouping & Recurring Streaks**: Toggle between **Group by Project** and flat grid views, and build consistency with recurring habits and streak tracking (`RecurringStreakBadge`).

### 5. 🧹 Mind Sweep & Clarify Engine
- **Quick Capture (`C`)**: Instantly capture any idea or commitment into your Inbox from anywhere in the app.
- **Mind Sweep Modal**: Curated trigger lists covering professional and personal obligations to empty your head completely.
- **Clarify Decision Tree**: Guided processing for Inbox items (*Trash*, *Someday/Maybe*, *Reference*, *< 2-min Do It*, *Delegate / Waiting For*, *Next Action*, or *Create Project*).

### 6. 📅 Guided Weekly Review Wizard
Step-by-step interactive workflow to keep your GTD system current:
1. **Get Clear**: Run a Mind Sweep and clear loose inputs.
2. **Get Current**: Process your Inbox to zero and review active lists.
3. **Review Waiting For & Projects**: Check delegated items and resolve stalled projects.
4. **Review Someday / Maybe & Horizons**: Align weekly priorities and rate horizon progress.
5. **Review History & Cadence**: Persist completed reviews, track review intervals, and celebrate completion with confetti.

### 7. 📊 Least-Privilege Two-Way Google Sheets Sync
- **Scoped `drive.file` Access + Google Picker**: Uses direct client-side **Google Identity Services (OAuth 2.0)** with least-privilege `https://www.googleapis.com/auth/drive.file` scope (plus `userinfo.email` and `userinfo.profile`). The app only accesses spreadsheets it creates or spreadsheets you explicitly select via the **Google Picker API**—never requesting broad access to your entire Google Drive.
- **Item-Wise Non-Destructive Sync**: Updates rows granularly via **Google Sheets API v4** across 5 tabs (`Actions`, `Projects`, `Horizons`, `Reviews`, and `Meta`) in `"GTD Horizon & Review Hub"` or any selected sheet, preserving formatting and timestamps.
- **Offline Queue & JSON Backups**: Changes queue offline and sync when reconnected; full workspace JSON export/import is always available.

### 8. 📱 Offline-First PWA
- Installable on iOS, Android, macOS, and Windows via Web App Manifest and Service Worker (`public/sw.js`), with full `localStorage` persistence.

---

## 🛠️ Tech Stack

- **Framework**: [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool**: [Vite 6](https://vite.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Effects**: [canvas-confetti](https://www.npmjs.com/package/canvas-confetti)
- **Google Integrations (Client-Side)**: Google Identity Services (OAuth 2.0), Google Picker API, Google Sheets API v4

---

## 📂 Project Structure

```text
├── docs/                       # App icon & preview screenshots
├── public/                     # Static PWA assets, manifest.json, sw.js, privacy.html, terms.html
├── scripts/                    # Icon & screenshot generation scripts
├── src/
│   ├── components/
│   │   ├── DashboardView.tsx           # Cockpit overview, alerts & stats
│   │   ├── CockpitSpiderChart.tsx      # 6-domain radar/spider chart
│   │   ├── HorizonsView.tsx            # Horizons filters & view mode switcher
│   │   ├── HorizonsMap.tsx             # Graph, Kanban & Cards horizon views
│   │   ├── HorizonItemModal.tsx        # Create/edit H2–H5 horizon items
│   │   ├── HorizonMappingSelector.tsx  # Parent horizon & domain selector
│   │   ├── ProjectsView.tsx            # Active/someday/completed projects view
│   │   ├── ProjectCard.tsx             # Project summary card
│   │   ├── ProjectDetailModal.tsx      # Unified project modal with inline icon editing
│   │   ├── ProjectModal.tsx            # New project creation modal
│   │   ├── ConfirmProjectCompleteModal.tsx # Project + child action completion confirmation
│   │   ├── ConfirmDeleteModal.tsx      # Deletion & reset confirmation dialog
│   │   ├── NextActionsView.tsx         # Actions, Inbox, Waiting For & Someday lists
│   │   ├── ActionEditModal.tsx         # Edit action details, tags & recurrence
│   │   ├── RecurringStreakBadge.tsx    # Recurring habit streak badge
│   │   ├── TagInput.tsx                # Collapsible multi-tag picker & creator
│   │   ├── ReviewsView.tsx             # Weekly review history & cadence metrics
│   │   ├── WeeklyReviewModal.tsx       # Multi-step guided Weekly Review wizard
│   │   ├── MindSweepModal.tsx          # Trigger list-driven brain dump
│   │   ├── ClarifyModal.tsx            # GTD Inbox clarify decision tree
│   │   ├── QuickCaptureModal.tsx       # Fast keyboard-driven Inbox capture
│   │   ├── GlobalSearchModal.tsx       # Command palette search across all items
│   │   ├── GoogleAuthModal.tsx         # Google OAuth, Picker & Sheets sync settings
│   │   ├── PWAInstallModal.tsx         # App installation guide modal
│   │   ├── PrivacyPolicyView.tsx       # In-app Privacy Policy view
│   │   ├── TermsOfServiceView.tsx      # In-app Terms of Service view
│   │   └── Navbar.tsx                  # Top navigation, badges, sync & quick actions
│   ├── context/
│   │   └── GTDContext.tsx              # Central GTD state, persistence & sync orchestration
│   ├── data/
│   │   └── gtdData.ts                  # Horizon definitions, life domains & starter data
│   ├── hooks/
│   │   └── usePWAInstall.ts            # PWA install prompt hook
│   ├── services/
│   │   ├── googleAuth.ts               # Google Identity Services (GSI) OAuth client
│   │   ├── googlePicker.ts             # Google Picker API spreadsheet selector
│   │   ├── googleSheets.ts             # Item-wise Google Sheets API v4 sync engine
│   │   └── analytics.ts                # Event tracking helpers
│   ├── types/
│   │   └── gtd.ts                      # TypeScript domain types & interfaces
│   ├── utils/
│   │   ├── domainHierarchy.ts          # H4-inherited Life Domain helpers
│   │   ├── offlineSync.ts              # Offline sync queue & conflict merging
│   │   ├── projectUtils.ts             # Stalled project detection helpers
│   │   ├── registerServiceWorker.ts    # Service worker registration
│   │   ├── sampleDataGuard.ts          # Sample dataset detection & sanitization
│   │   └── streakUtils.ts              # Date helpers & recurring streak calculations
│   ├── App.tsx                         # Root layout, routing & global modals
│   ├── main.tsx                        # Application entry point
│   └── index.css                       # Global typography & Tailwind CSS v4 styles
├── index.html                  # HTML entry point & PWA/meta tags
├── metadata.json               # Application metadata
├── package.json                # Dependencies & npm scripts
├── tsconfig.json               # TypeScript configuration
└── vite.config.ts              # Vite bundler configuration
```

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `C` | Open Quick Capture modal (when not typing in a field) |
| `Ctrl + K` / `Cmd + K` or `/` | Open Global Search across actions, projects & horizons |
| `↑` / `↓` & `Enter` | Navigate and open results in Global Search |
| `Esc` | Close any open modal or clear active search |

---

## 🏁 Getting Started

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm** (or bun / yarn / pnpm)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/anshulk/gtd.git
   cd gtd
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   The application runs at `http://localhost:3000`.

4. **Type-check & lint:**
   ```bash
   npm run lint
   ```

5. **Build for production:**
   ```bash
   npm run build
   ```

6. **Preview production build:**
   ```bash
   npm run preview
   ```

---

## 📑 Google Sheets Sync Configuration (Optional)

All GTD data is stored locally in your browser by default. To enable two-way synchronization with your personal Google Sheets:

1. Click **Google Sync** in the top navigation bar.
2. Sign in with your Google account via Google Identity Services (`drive.file` least-privilege scope).
3. Either **create a new GTD spreadsheet** (`GTD Horizon & Review Hub`) or pick an **existing spreadsheet via Google Picker** / Sheet ID.
4. The app manages five structured tabs:
   - `Actions`: Next actions, inbox items, waiting for, someday/maybe, tags, and recurring streaks.
   - `Projects`: Active/someday/completed outcomes, horizon links, priorities, target dates, and notes.
   - `Horizons`: H5 Purpose, H4 Visions, H3 Goals, and H2 Areas of Focus.
   - `Reviews`: Weekly review logs, focus areas, and horizon ratings.
   - `Meta`: Sync timestamps and metadata.

> If deploying your own instance, configure `VITE_GOOGLE_CLIENT_ID` (or update `firebase-applet-config.json`) with an authorized OAuth 2.0 Web Client ID that allows your deployment origin and has the **Google Sheets API** and **Google Picker API** enabled.

---

*Getting Things Done® and GTD® are registered trademarks of the David Allen Company. This application is an independent productivity tool designed to support the methodology.*
