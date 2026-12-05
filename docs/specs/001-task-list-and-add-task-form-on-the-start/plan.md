---
spec_id: 001-task-list-and-add-task-form-on-the-start
shape: web-nextjs
spec_hash: 1a9d3568f1a0
summary: Start page lists tasks from the Task API and adds tasks through a server action, with validation and error states
tasks:
  - id: t1
    title: Add the task model, title check and Task API answer mapping
    files: [lib/tasks/model.ts]
    covers: [AC-001.4, AC-001.5, AC-001.7]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Add the server-side Task API client and document TASK_API_URL
    files: [lib/tasks/api.ts, docs/env-vars.md]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t3
    title: Add the task list component and the page styles
    files: [app/_components/task-list.tsx, app/globals.css]
    covers: [AC-001.1, AC-001.2, AC-001.6]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t4
    title: Add the add-task form and wire the contract adapter
    files: [app/_components/add-task-form.tsx, tests/contract/adapter.ts]
    covers: [AC-001.3, AC-001.4, AC-001.5, AC-001.7]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t5
    title: Compose the start page with the server action and task board
    files: [app/actions.ts, app/_components/task-board.tsx, app/page.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7]
    parallel_safe: false
    depends_on: [t2, t3, t4]
    done: true
---

# Plan — 001 Task list and add-task form on the start page

Contract, module interfaces and DOM selectors: [design.md](design.md). Screens, states and focus rules: [ux.md](ux.md).

## t1 — Add the task model, title check and Task API answer mapping

**Files:** lib/tasks/model.ts
**Covers:** AC-001.4, AC-001.5, AC-001.7
**Goal:** the pure, I/O-free core every other task builds on: types, the user-facing texts, the title check, the list parser and the mapping of a `POST /tasks` answer to `AddTaskResult`, exactly as design.md "lib/tasks/model.ts" defines them.

**Implementation notes:**
- Export the types and constants verbatim from design.md (texts must match the spec character for character; `Adding…` is not here, it belongs to the form).
- `validateTaskInput`: missing / non-string / whitespace-only / more than 200 code points (`Array.from`) → `{ title: TITLE_MESSAGE }`; never trims the value it returns or sends.
- `parseTaskList`: strict shape check per element; anything else → `null`.
- `interpretCreateResponse`: `201`+Task → created; `422` with `detail[]` → field messages by last `loc` element or string `loc`, `title`/`due_date` only, joined with a space; no known field → failed; everything else → failed.
- No imports from `next`, `react` or `process.env` (the client bundle imports this module).

**Done when:** the unit-level acceptance tests for the title check (AC-001.4) and the answer mapping (AC-001.5, AC-001.7) pass; `devbox run typecheck` is clean.

## t2 — Add the server-side Task API client and document TASK_API_URL

**Files:** lib/tasks/api.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.5, AC-001.6, AC-001.7
**Goal:** `listTasks()` and `createTask(input)` call the Task API from the server with a 5 second total timeout, never throw, and map every outcome to the model's result types.

**Implementation notes:**
- Read `process.env.TASK_API_URL` at call time; strip a trailing `/`; unset → error/failed result plus a warn log.
- `fetch` with `cache: "no-store"` and `signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS)`; read the body inside the same try so a slow body also times out.
- `POST` headers and body exactly as design.md; `due_date` always present (`null` when empty).
- Parse JSON defensively (non-JSON → `undefined`), then `parseTaskList` / `interpretCreateResponse`.
- One `logger.warn("task api call failed", {...})` per failure, with `operation`, `status` or `error` (the error name); no titles.
- `docs/env-vars.md`: new section "Task API" with `TASK_API_URL` (no default, server-only, set by the system's gitops repo, e.g. `http://taskboard36-api:8080`).

**Done when:** the acceptance tests on the client with a mocked `fetch` pass: list `200`/array → ok, any other status, non-array, rejection or timeout → error (AC-001.6); `POST` body and headers as specified (AC-001.3); `201`/`422`/`503`/rejection mapped (AC-001.5, AC-001.7).

## t3 — Add the task list component and the page styles

**Files:** app/_components/task-list.tsx, app/globals.css
**Covers:** AC-001.1, AC-001.2, AC-001.6
**Goal:** `TaskList({ state })` renders the "Your tasks" section in exactly one of its three bodies, and `globals.css` gets every style the new page needs (list and form), so t4 only uses class names.

**Implementation notes:**
- `<section aria-labelledby="task-list-title">` with `h2#task-list-title` `Your tasks` (`.section-title`).
- `ok` with tasks → `<ol>` of `<li>`: `<strong>` title, then `<time dateTime={d}>{d}</time>` or muted `<span>No due date</span>`; the date string is shown as received.
- `ok` with `[]` → muted `<p>No tasks yet</p>`, no `<ol>`; `error` → `<p>` with `LOAD_ERROR_MESSAGE`, warning icon (`aria-hidden`) and left border.
- No hooks and no `"use client"`, so it renders inside the client `TaskBoard` and in server tests alike.
- CSS (classes of your choosing, using existing tokens): task list rows with title/date split that stacks below 40rem, `overflow-wrap: anywhere` on titles, muted text, load-error block, form fields (inputs at least 2.75rem tall, red border on `[aria-invalid="true"]`), field-error and form-message text, visually hidden live region. No new animation.

**Done when:** the acceptance tests rendering `TaskList` for A (2026-12-24) then B (null), for `[]` and for `error` pass (AC-001.1, AC-001.2, AC-001.6).

## t4 — Add the add-task form and wire the contract adapter

**Files:** app/_components/add-task-form.tsx, tests/contract/adapter.ts
**Covers:** AC-001.3, AC-001.4, AC-001.5, AC-001.7
**Goal:** the client form from ux.md with the submit flow, states, messages and focus rules of design.md, driven by an injected `submit` function; and the contract check wired to it.

**Implementation notes:**
- `"use client"`; `<form noValidate aria-labelledby="add-task-title">`, `h2#add-task-title` `Add a task`, ids and labels exactly as the design's DOM table; no `required`/`maxLength` on Title.
- Controlled inputs; empty date → `due_date: null`; title sent untrimmed.
- Run `validateTaskInput` before calling `submit`; on error show `TITLE_MESSAGE`, keep values, focus Title, do not call `submit`.
- While pending: button text `Adding…`, `disabled`, `aria-disabled="true"`; a thrown `submit` counts as `failed`.
- created → `onAdded(task)`, clear fields and messages, focus Title, `role="status"` text `Task added: <title>`; rejected → field messages with `aria-invalid`/`aria-describedby`, focus first such field; failed → `SAVE_ERROR_MESSAGE` in `#task-form-message` (`role="alert"`), focus the button.
- Each submit clears old messages first.
- `tests/contract/adapter.ts`: `base`, `validate`, `showResponse` as design.md "Contract adapter"; keep the project-owned header comment.

**Done when:** `tests/contract.test.ts` passes all cases (boundary values of `missing`, `string_too_short`, `string_too_long`, the three `422` response cases and the unlisted `500`), and the form-level acceptance tests for AC-001.3 (form side), AC-001.4, AC-001.5 and AC-001.7 pass.

## t5 — Compose the start page with the server action and task board

**Files:** app/actions.ts, app/_components/task-board.tsx, app/page.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7
**Goal:** replace the template landing page with the task page: the server loads the list, `TaskBoard` holds it and appends what `addTask` creates, all without a reload; the template's own tests follow the new page.

**Implementation notes:**
- `app/actions.ts`: `"use server"`; `addTask(input)` re-runs `validateTaskInput` and returns `rejected` without a request, else `createTask(input)`.
- `app/_components/task-board.tsx`: `"use client"`; state from `initial`; renders `AddTaskForm` (submit = `addTask` prop) above `TaskList`; `onAdded` appends, or turns `error` into `ok` with the one task.
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; `async` component, `await listTasks()`, `<main id="main-content">` with `h1` `Tasks` and `<TaskBoard initial={...} addTask={addTask} />`. Remove the hero, feature grid and "Get started"; leave `feature-card.tsx`/`icons.tsx` in place (not part of this spec).
- `tests/page.test.tsx`: rewrite for the new page (mock `@/lib/tasks/api` and `@/app/actions`, `render(await HomePage())`): main landmark id, single `h1 Tasks`, `h2`s `Add a task` and `Your tasks`.
- `e2e/home.spec.ts`: h1 is `Tasks`; replace the "Check health" link test with the header `Health` link answering; keep the 404 and phone-width tests (without `TASK_API_URL` the page shows the load error, which still must render with status 200).
- `e2e/smoke.spec.ts`: keep the read-only root check; add a read-only `@smoke` check that `Your tasks` loads without `LOAD_ERROR_MESSAGE`, and a `@smoke @writes` test that adds `smoke-<uuid>` and sees it as the last entry.
- Keep `devbox run test` coverage at or above 80% lines/functions.

**Done when:** all acceptance tests for AC-001.1 to AC-001.7 pass, `devbox run ci` is green and `devbox run e2e` passes.
