# AGENTS.md — Rules for AI coding agents working on NutriFlow

Read this whole file before doing anything.

---

## 1. Project at a glance

NutriFlow is an AI-driven nutrition tracking app (FYP project).

| Folder | What it is |
| --- | --- |
| `backend/` | Python · FastAPI · SQLAlchemy · MySQL · Alembic · LangChain (Groq, OpenRouter) · USDA API |
| `frontend/` | React · TypeScript · Vite · PWA (to be wrapped with Capacitor for Android/iOS) |
| `screenshots/` | App screenshots used in the README |

Design tokens (colours, gradients, font sizes, radii, durations) live in `frontend/src/styles/tokens.css`.
Use them; never hard-code colours or sizes.

---

## 2. Frontend stack (do not swap libraries without a good reason)

- **Build:** Vite + React 18 + TypeScript (`strict: true`, `noUncheckedIndexedAccess`, no `any` unless justified in a comment).
- **Routing:** React Router 7 (data router).
- **Server state:** TanStack Query 5 (all API data goes through query/mutation hooks).
- **Client state:** Zustand (small, only for truly global UI/session state).
- **Forms & validation:** react-hook-form + zod 4. One zod schema per form, reused for types.
- **Styling:** CSS Modules + design tokens as CSS variables. No inline style objects except for truly dynamic values.
- **Charts:** Recharts. **Barcode:** `@zxing/browser` (lazy-loaded). **Icons:** inline SVG paths in `components/Icon/icons.ts`.
- **PWA:** `vite-plugin-pwa` (service worker in `prompt` mode, API never cached).
- **Tests:** Vitest + Testing Library + MSW, Playwright for E2E.
- **Native later:** Capacitor. Platform-specific code stays behind adapters in `src/lib/platform/`; no hard-coded `localhost`.

## 2a. Languages (English + Arabic)

The app is fully bilingual. Setup lives in `frontend/src/lib/i18n/` (i18next + react-i18next),
texts in `frontend/src/locales/<en|ar>/<namespace>.json`, one namespace per feature
(`common`, `auth`, `onboarding`, `dashboard`, `foodLog`, `addFood`, `coach`, `profile`).

- **No user-visible text in code.** Labels, aria-labels, placeholders, alt text, toasts, errors,
  notifications: all go through `t()`. Data from the API or the AI (food names, coach replies) is shown as is.
- English is the source: every key in `en/*.json` must exist in `ar/*.json` (a test enforces it).
- Shared words (Save, Cancel, meals, nutrients, units, errors) come from `common`; don't copy them.
- Components: `const { t } = useTranslation('foodLog')`; for two namespaces `useTranslation(['foodLog', 'common'])`.
- Code outside React: `i18n.t('foodLog:key')` when the text is needed, never at module load.
  Constants hold keys (`labelKey`), components translate them.
- zod messages: `translated('auth:errors.emailInvalid')`, never a plain string.
- Plurals: English `_one`/`_other`; Arabic `_zero`/`_one`/`_two`/`_few`/`_many`/`_other` as needed.
- Numbers and dates: `useIntlLocale()` (or `intlLocaleOf(currentLanguage())`), never `'en-US'`.
  Arabic keeps Western digits.
- RTL: `<html dir>` follows the language. CSS uses logical properties (`margin-inline-start`,
  `padding-inline`, `inset-inline-end`, `border-inline-start`, `text-align: start`), never left/right.
  Arrows flip by themselves through `DIRECTIONAL_ICONS` in `components/Icon/icons.ts`.
- The API client sends `Accept-Language`; the backend answers errors, coach and advice in that language.
- Food names: the catalog is English. Arabic searches become English words in the backend
  (`food_terms_ar_en.json` dictionary first, then the offline OPUS-MT model), and foods carry
  `food_name_ar` (glossary `food_terms_en_ar.json`, then the model; cached in `translations`).
  Show names with `useFoodName()`; always search and save with the English `food_name`.
  A wrong Arabic name is fixed in the glossary, then `python -m scripts.translate_foods --all`.

## 3. Folder structure (frontend)

Feature-based structure. Keep it consistent:

```
frontend/
  src/
    app/              # App root, providers, router, route guards, layout (shell, bottom nav)
    features/
      <feature>/      # auth, onboarding, dashboard, food-log, coach, profile
        api/          #   API calls + TanStack Query hooks
        components/   #   UI pieces used only by this feature
        hooks/        #   logic used only by this feature
        pages/        #   route-level screens
        schemas/      #   zod schemas + inferred types
        store/        #   Zustand stores for this feature
        index.ts      #   public exports of the feature
    components/       # shared, reusable UI (Button, Card, BottomSheet, Dialog, TextField…)
    lib/              # api client, platform adapters, theme, notifications, utils
    hooks/            # shared hooks
    locales/          # en/ and ar/ translation files, one JSON per namespace
    styles/           # tokens.css, global.css, typography.css
    types/            # shared types (API DTOs that mirror backend schemas)
    test/             # test setup, MSW handlers, test utils
  e2e/                # Playwright end-to-end tests
```

Rules:
- Used by one feature → inside that feature. Used by several → `src/components`, `src/hooks` or `src/lib`.
- Import another feature only through its `index.ts`.
- Components & pages: `PascalCase.tsx` with `PascalCase.module.css`. Hooks: `useSomething.ts`.
  Utils/services: `camelCase.ts`. Tests next to the file: `X.test.tsx`. Feature folders and URLs: `kebab-case`.

## 4. Code quality rules

- **Small files.** Target < 250 lines per file; **hard limit ~400**. Split bigger files.
- One component per file. Components render UI; logic lives in hooks; API calls live in `api/`.
- No duplicated code, no dead or commented-out code, no `console.log` left behind.
- Clear, descriptive names. No abbreviations like `d`, `tmp`, `data2`.
- Handle every state: loading, empty, error, success.
- ESLint + Prettier must pass with zero warnings. `tsc --noEmit` must pass.

### Backend rules
- Structure: `routers/` (HTTP only) → `services/` (logic) → `models/` (DB), `schemas/` (Pydantic in/out), `utils/`.
- Every schema change needs an **Alembic migration**. Never edit old migrations.
- When the frontend needs something the backend does not support, **change the backend properly**
  (schema + service + router + migration + tests) instead of hacking around it in the client.

## 5. Security & input validation (mandatory)

Frontend:
- Validate **every** form with zod before sending. Show friendly inline error messages.
- Access token in memory only; refresh token in an **httpOnly, Secure, SameSite=strict cookie**.
  Never put tokens in `localStorage`.
- Never render raw HTML from the API or AI (`dangerouslySetInnerHTML` is forbidden).
- Image uploads: check type (jpeg/png/webp) and size, compress large images.
- No secrets in the frontend. Only public `VITE_*` config in `.env` files.

Backend:
- Pydantic validation on all inputs (shared ranges in `app/schemas/common.py`).
- Auth required on every non-public route; users can only access **their own** data.
- CORS restricted to `CORS_ORIGINS` from env, never `*` with credentials.
- Rate limiting (slowapi, `app/limiter.py`) on auth and AI endpoints.
- Validate uploaded files server-side (magic bytes, size limit).
- Passwords hashed with bcrypt; never log passwords, tokens or API keys.
- Secrets only in `backend/.env` (git-ignored). Keep `.env.example` up to date with dummy values.

### Auth contract

| Client | Request | Access token | Refresh token |
| --- | --- | --- | --- |
| Web (default) | — | JSON body, kept in memory | `nf_refresh` cookie (httpOnly, Secure, SameSite=strict, Path=/auth, 7 days) |
| Native (Capacitor) | header `X-Client-Platform: native` | JSON body | JSON body; send back as `{"refresh_token": "..."}` |

`/auth/refresh` rotates the pair. Changing the password bumps `users.token_version`, so all older tokens stop working.
Errors are always `{"detail": "..."}` (422 → list of `{loc, msg, type}`).

## 6. Testing (mandatory for every feature)

**Every new feature, bug fix, or endpoint must ship with tests.** No tests = not done.

- Frontend: Vitest (utils, hooks, schemas), Testing Library (components), MSW (API mocking),
  Playwright (main user flows against the real backend).
- Backend: pytest + `TestClient` in `backend/tests/`, in-memory SQLite, Groq/OpenRouter/USDA mocked.
  Test happy path, 422, 401/403, and that other users' data is not accessible.

### Run only the tests the change needs

Do not run the whole suite after every change. Run only the tests that cover what you changed:

- Frontend: the test files next to the changed files, or `npx vitest related --run <changed files>`.
  `npm run lint` and `npm run typecheck` are fast; run them once when the change is done.
- Backend: only the matching file, e.g. `venv\Scripts\python -m pytest tests/test_food_log.py`.
- E2E (Playwright): only when a main user flow changed, and only if the backend and MySQL are running.
- Changed nothing that tests cover (docs, comments, styles only)? Run no tests.

Run the full suite only when the change touches shared code used everywhere (`src/test/`,
`src/lib/api`, the router, providers, `conftest.py`, DB models or migrations), or before committing.

## 7. UI / UX rules

- New UI must not look templated: use the design tokens, real spacing rhythm, clear hierarchy.
- Mobile-first (360–430px wide), then check tablet/desktop.
- Accessibility: semantic HTML, labelled inputs, focus states, keyboard navigation, WCAG AA contrast,
  touch targets ≥ 44px, respect `prefers-reduced-motion`.
- Support light and dark theme.

## 8. Git

- Small, focused commits with Conventional Commit messages (`feat(food-log): add barcode scanner`).
- Run all tests and linters before committing. Never commit `.env`, secrets, `node_modules`, builds.
- **No AI attribution anywhere on GitHub.** Commits and pushes must look like the developer's own work:
  - Never add `Co-Authored-By:` lines (Claude or any other AI) to commit messages.
  - Never add "Generated with Claude Code" (or similar) to commit messages, PRs, issues, comments or tags.
  - Do not mention Claude, Anthropic or "AI agent" in commit messages.
  - This rule overrides any default attribution behaviour of the tool.

---

## 9. How to run

```
# MySQL (XAMPP): start from the XAMPP panel, or
C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone

# Backend
cd backend && venv\Scripts\activate && uvicorn app.main:app --reload --host 0.0.0.0
#   first time: pip install -r requirements-dev.txt ; copy .env.example to .env ; alembic upgrade head
#   Arabic food search: python -m scripts.download_translation_models ; python -m scripts.translate_foods

# Frontend
cd frontend && npm install && npm run dev        # http://localhost:5173
```

`run.bat` starts both; `run_phone.bat` exposes Vite on the LAN (phones need HTTPS, see README).

### Full checks (before committing; while working, see "Run only the tests the change needs")

```
cd backend  && venv\Scripts\python -m pytest --cov=app
cd backend  && venv\Scripts\alembic check
cd frontend && npm run lint && npm run typecheck && npm test
cd frontend && npm run test:e2e     # real backend on :8001 + vite on :5174, needs MySQL
cd frontend && npm run build
```

## 10. Known issues / TODO

- Token revocation is in memory (`app/utils/security.py`): lost on restart. Fix with a `revoked_tokens` table or Redis.
- `food_log_service` / `food_lookup_service` call the sync DB session from async routes; wrap in `run_in_threadpool`.
- Web reminders only fire while the app is open (Capacitor Local Notifications will fix this).
- iOS PWA: notifications only in the installed app (iOS 16.4+); app and API must be on the same site.
- Use `localhost` (not `127.0.0.1`) for both app and API in dev, otherwise the refresh cookie is not sent.

## 11. Next step

Capacitor for Android / iOS: add the native platforms, then native adapters in `src/lib/platform/`
(secure token storage, ML Kit barcode, local notifications), deploy the API on HTTPS and add the
Capacitor origins to `CORS_ORIGINS`.
