# CareerOS — Unified AI Career Readiness & Role Discovery Operating System

CareerOS helps students, graduates, and career switchers bridge the gap between academic learning and career readiness. Instead of fragmented spreadsheets, static roadmaps, and guesswork, CareerOS connects role discovery, structured milestone roadmaps, skill-gap tracking, portfolio proof-of-work, live hackathons/opportunities, ATS-ready identity generation, mock interviews, and an action-capable AI Career Agent inside one cohesive workspace.

---

## Problem Statement & Solution Overview

Students across Tech, Hybrid, and Non-Tech streams frequently struggle with four disconnected problems:
1. **Unclear Role Fit:** Knowing which career track fits their degree, work style, and domain interests (spanning Software, AI/Data, Product, Design, Finance, Consulting, Operations, Healthcare, and Legal/Policy).
2. **Skill-to-Job Disconnect:** Understanding which skills actually close readiness gaps for target roles and seeing real market expectations.
3. **Weak Proof of Work:** Translating classroom learning into verifiable projects, hackathon submissions, and ATS-ready resume narratives.
4. **Static Guidance:** Chatbots that give generic advice without updating the user's roadmap, skill matrix, or target role.

**CareerOS Solution:** A unified client-first operating system powered by a centralized Readiness Score engine (`45%` weighted role skills, `30%` active roadmap milestones, `25%` portfolio projects), 18 curated role tracks across Tech, Hybrid, and Non-Tech domains, live public API integrations (ESCO, Remotive, Arbeitnow, Devpost, optional YouTube Data API v3), and an AI Career Agent (`@google/genai` with deterministic zero-key Demo AI fallback) that executes workspace actions directly.

---

## Key Modules & Architecture

CareerOS is organized around **7 interactive modules** plus a persistent **AI Career Agent** copilot:

1. **Discover & Role Fit (`src/components/modules/DiscoverModule.tsx`)**
   - 18 curated roles across **Tech** (8), **Hybrid** (3), and **Non-Tech** (7) domains with domain-accurate imagery (`RoleImage` with offline category fallback).
   - 4-step interactive Discovery Assessment modal (Academic Background, Domain Curiosity, Searchable Skill Inventory, Scenario Aptitude).
   - Role detail drawer enriched with live **ESCO Occupation API** data and **"Watch on YouTube"** role discovery guides.
2. **Roadmap (`src/components/modules/RoadmapModule.tsx`)**
   - Multi-phase milestone progression tree tailored to the active target role, updating Readiness Score live as milestones move between `upcoming`, `in_progress`, and `completed`.
3. **Skills & Learning (`src/components/modules/SkillsModule.tsx`)**
   - Weighted Role Skill Gap Matrix comparing current proficiency against target proficiency, paired with curated resources and role-specific YouTube crash courses.
4. **Projects (`src/components/modules/ProjectsModule.tsx`)**
   - Guided starter project templates plus custom project creation, GitHub/live demo link verification, and one-click Resume Sync.
5. **Opportunities (`src/components/modules/OpportunitiesModule.tsx`)**
   - Hackathons, fellowships, and competitions fetched from live public feeds with skill-match scoring and offline catalog fallback, plus bookmark and application tracking.
6. **Identity & Resume (`src/components/modules/IdentityModule.tsx`)**
   - Live ATS-friendly LinkedIn bio and executive summary generator synced with learned skills and resume-ready projects.
7. **Jobs & Mock Interview (`src/components/modules/JobsModule.tsx`)**
   - Role-matched job & internship listings from **Remotive** and **Arbeitnow** APIs (with offline seed fallback), skill-match breakdowns, and an interactive Mock Interview evaluator.
8. **AI Career Agent Copilot (`src/components/agent/AgentDrawer.tsx`)**
   - Persistent drawer accepting open-ended career questions for any of the 18 catalog roles or any custom role. Supports one-click executable actions (`SWITCH_TRACK`, `LEARN_SKILL`, `COMPLETE_MILESTONE`, `NAVIGATE_MODULE`, `TAILOR_RESUME`, etc.).

### State & Scoring Architecture
- **`src/context/CareerOSContext.tsx`**: Central React Context store persisted to `localStorage` (`careeros_state_v1`) via safe JSON deserialization and input sanitization.
- **`src/utils/calculations.ts`**: Pure deterministic readiness, job-match, track-scoring, and LinkedIn bio calculations.
- **`src/services/geminiService.ts`**: Dual-mode AI service (`gemini-2.5-flash` via `@google/genai` when a user supplies an API key or `VITE_GEMINI_API_KEY`, or deterministic Demo AI offline engine).
- **`src/services/externalApiService.ts` & `src/services/youtubeService.ts`**: `localStorage` TTL-cached API integrations (`Live API` / `Cached` / `Demo Fallback` modes).

---

## Tech Stack

- **Frontend:** React 19, TypeScript (`~5.8.3`, strict mode), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts
- **Build & Tooling:** Vite 6, ESLint 9 (`@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`)
- **AI & External Integrations:** `@google/genai`, European Commission ESCO REST API, Remotive API, Arbeitnow API, Devpost feed, YouTube Data API v3 (optional)
- **Testing:** Vitest 3, React Testing Library, `@testing-library/jest-dom`, `jsdom`, `@vitest/coverage-v8`
- **Container Runtime:** Multi-stage Docker build (`node:20-alpine` -> `nginx:alpine` on port `8080`)

---

## Security Architecture

- **Input Sanitization (`src/utils/security.ts`):** All user-entered profile edits, custom projects, mock interview answers, and agent prompts pass through `sanitizeText` to strip HTML angle brackets and disallowed control characters.
- **Safe External URL Validation:** All user-supplied and external links are checked with `isSafeExternalUrl` / `toSafeExternalUrl` (allowing only `http:` and `https:` protocols, blocking `javascript:`, `data:`, and malformed URIs) and opened with `rel="noopener noreferrer"`.
- **Safe Storage & Error Handling:** `safeJsonParse` prevents crashes or prototype issues on corrupted `localStorage` payloads. Root `<ErrorBoundary />` prevents raw stack traces from leaking in the UI.
- **HTTP Security Headers (`Dockerfile`):** Nginx serves production builds with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, and a strict `Content-Security-Policy` (`default-src 'self'; script-src 'self'; frame-ancestors 'none'; ...`).
- **Zero Hardcoded Secrets:** API keys (`VITE_GEMINI_API_KEY`, `VITE_YOUTUBE_API_KEY`) are strictly optional environment variables or user-provided runtime settings, never committed to source control.

---

## Accessibility Standards (WCAG 2.1 AA)

- **Landmarks & Skip Navigation:** Root layout includes a keyboard-accessible `"Skip to main content"` link targeting `<main id="main-content">`, semantic `<aside>`, `<header>`, and `<nav>` landmarks with `aria-current="page"`.
- **Keyboard & Focus Management:** Global `:focus-visible` outlines and `@media (prefers-reduced-motion: reduce)` rules in `src/index.css`; `Escape` key dismissal on modals and drawers (`TopStatusBar`, `ProjectsModule`, `DiscoverModule`, `AgentDrawer`).
- **Screen Reader Semantics:** Dialogs implement `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`; progress indicators (`ProgressRing`, skill gap bars, milestone progress, aptitude bars) use `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, and `aria-valuemax`; icon-only buttons and inputs carry descriptive `aria-label` or explicit `<label htmlFor>` associations.

---

## Testing Setup

The automated suite covers pure scoring & security helpers, AI/Demo fallback service behavior, React Context state transitions & corrupted-storage recovery, and end-to-end UI navigation/accessibility smoke checks:

```bash
# Run all tests once
npm test

# Run tests with V8 coverage report
npm run test:coverage
```

Test suites:
- `src/utils/calculations.test.ts` — readiness score boundaries, job matching, assessment track ranking, bio generation, and `security.ts` sanitization/URL/JSON helpers
- `src/services/geminiService.test.ts` — Demo AI fallback, custom/non-tech role handling, comparison & opportunity intents, mocked `@google/genai` calls, error fallback, and mock interview scoring
- `src/context/CareerOSContext.test.tsx` — context initialization, target role switching, milestone/skill persistence, corrupted `localStorage` recovery, and URL/input sanitization
- `src/App.test.tsx` — shell landmarks, skip link, module navigation, theme toggle, AI drawer open/close, and zero-`console.error` verification

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Optional: configure .env (works cleanly with zero keys in Demo AI mode)
cp .env.example .env

# 3. Start Vite dev server (http://localhost:5173)
npm run dev

# 4. Run linter, automated tests, and production TypeScript + Vite build
npm run lint
npm test
npm run build
```

---

## Deployment (Google Cloud Run / Docker)

The repository includes a production-hardened multi-stage `Dockerfile` serving static assets via `nginx:alpine` on port `8080`:

```bash
# Build and run locally with Docker
docker build -t careeros:latest .
docker run -p 8080:8080 careeros:latest

# Or deploy directly to Google Cloud Run
gcloud run deploy careeros --source . --port 8080 --allow-unauthenticated
```
