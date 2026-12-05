---
spec_id: 001-task-list-and-add-task-form-on-the-start
title: Task list and add-task form on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard36-gitops:001-persistent-tasks-in-postgres-and-task
---

# 001 — Task list and add-task form on the start page

## Problem

The Task API keeps tasks in memory only: every restart or redeploy of the API loses all tasks, and two running instances would each hold a different list. Nobody can rely on the taskboard to remember anything. The web UI exists but shows no tasks, so the only way to see or add tasks today is to call the API by hand. This feature keeps tasks in a Postgres database so they survive restarts, and gives people a page in the web UI to see the task list and add tasks.

## System context

Slice of the system plan `001-persistent-tasks-in-postgres-and-task` in `ika100-demo/taskboard36-gitops` for `taskboard36-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.3** Given tasks A and then B exist, when a person opens the web UI's start page, then it shows a task list with A before B, each entry showing the task's title and its due date as `YYYY-MM-DD`, or the text `No due date` when it has none.
- **AC-001.4** Given no task exists, when a person opens the web UI's start page, then it shows the text `No tasks yet` instead of a list, together with the form to add a task.
- **AC-001.5** Given the start page is open, when a person enters the title `Buy milk`, picks the due date 2026-12-24 (or leaves the date empty) and submits the add-task form, then the new task appears as the last entry of the list without a manual page reload, the form is cleared, and `GET /tasks` on the Task API lists the task with the same title and due date (`null` when left empty).
- **AC-001.6** Given the start page is open, when a person submits the add-task form with a title that is empty, only whitespace, or longer than 200 characters, then the page shows the message `Enter a title of 1 to 200 characters` at the title field, keeps the entered values, and no task is created.
- **AC-001.8** Given the Task API is unreachable or answers with an error, when a person opens the start page or submits the add-task form, then the page shows the message `Tasks could not be loaded. Please try again later.` (on load) or `The task could not be saved. Please try again.` (on submit, with the entered values kept) instead of failing with a blank or error page.

### Contract

Base URL of the Task API inside the cluster: `http://taskboard36-api:8080` (the web reads it from `TASK_API_URL`). All bodies are JSON (`Content-Type: application/json`). No authentication (non-goal of the spec).

### `GET /tasks`

- `200` with a JSON array of tasks in creation order, oldest first, complete (no paging, no cap). Each task: `{"id": "<uuid string>", "title": "<string>", "due_date": "YYYY-MM-DD" | null}`. No other fields.
- `503` with `{"detail": "Task storage is unavailable"}` when the database cannot be reached.

### `POST /tasks`

- Request: `{"title": "<string>", "due_date": "YYYY-MM-DD" | null}`. `due_date` may be omitted or `null`; the web always sends it, `null` when the date field is empty.
- `201` with the created task (same shape as a list element); it is the last element of a following `GET /tasks`.
- `422` validation error, FastAPI's standard body (see Errors).
- `503` with `{"detail": "Task storage is unavailable"}` when the database cannot be reached; nothing is stored.

### `GET /ready`, `GET /health`

- `/health`: `200` while the process runs, independent of the database.
- `/ready`: `200` `{"status": "ready"}` when a `SELECT 1` on the database succeeds within 1 second, else `503`. Kubernetes keeps a non-ready pod out of the Service.

### Rules

```yaml
rules:
  - id: missing
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    provider: taskboard36-api
    consumers: [taskboard36-web]
  - id: string_too_short
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    provider: taskboard36-api
    consumers: [taskboard36-web]
  - id: string_too_long
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    provider: taskboard36-api
    consumers: [taskboard36-web]
```

The rule ids are the pydantic error `type` the API reports for each violation, because the error body's `rule` key is `type`.

Rules no tool checks:

- `title` must hold at least one non-whitespace character; a whitespace-only title is rejected with `422`, `type` `value_error`, `loc` ending in `title`. The web rejects it before sending, with the same message as the length rules.
- `title` is stored exactly as sent (no trimming).
- `due_date` is a calendar date `YYYY-MM-DD` or `null`; anything else is `422` with `loc` ending in `due_date`. The web sends only what its date input yields (`YYYY-MM-DD`) or `null`.
- The web shows `Enter a title of 1 to 200 characters` at the title field for every title it rejects before sending.

### Errors

```yaml
errors:
  status: 422
  body:
    list: detail
    field: loc
    rule: type
    message: msg
  unlisted:
    message: "The task could not be saved. Please try again."
```

A `422` body is `{"detail": [{"type": "<rule id>", "loc": ["body", "<field>"], "msg": "<text>", "input": ...}]}`. `loc` is a path; the field is its last element (a consumer also accepts `loc` given as the plain field name). When the API does answer `422` on submit, the web shows the `msg` of each entry at the field its `loc` names and keeps the entered values.

The `503` body is a single object `{"detail": "Task storage is unavailable"}`; its text is not shown.

Responses the contract does not list (any other status, a body that is not JSON, a connection error or a timeout): on `POST /tasks` the web shows the form message `The task could not be saved. Please try again.` and keeps the entered values; `503` is treated the same way. On `GET /tasks` (page load) any answer but `200` with an array shows `Tasks could not be loaded. Please try again later.` in place of the list, and the add-task form stays usable.

### Timeouts

- web to API `GET /tasks`: 5 seconds total; no retry. On timeout or a refused connection the start page shows `Tasks could not be loaded. Please try again later.` and still renders (status `200`, no error page).
- web to API `POST /tasks`: 5 seconds total; never retried automatically (a retry could create the task twice). On timeout or refusal the form shows `The task could not be saved. Please try again.` and keeps the values; the person may submit again.
- API to Postgres: connect timeout 3 seconds, statement timeout 2 seconds, so a task request answers `503` within 5 seconds when the database is down or slow. The API does not exit when the database is down; it keeps answering `/health` with `200` and `/ready` with `503`, and serves again once a connection succeeds (the pool reconnects; no restart needed).
- API `/ready` database check: 1 second.

### Contract rules

Copy: `contract/001-persistent-tasks-in-postgres-and-task.json`, from plan `001-persistent-tasks-in-postgres-and-task` at `ika100-demo/taskboard36-gitops@6fc6c92`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Role |
|---|---|---|---|---|---|---|
| missing | POST /tasks | title | required | True | 422 | consumer |
| string_too_long | POST /tasks | title | max_length | 200 | 422 | consumer |
| string_too_short | POST /tasks | title | min_length | 1 | 422 | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASK_API_URL=http://taskboard36-api:8080`

### Notes for this repo

Template-only repo: the start page replaces the template's landing content. The Task API is called from the
web's server side only (server component, server action or route handler), with its base URL from the env var
TASK_API_URL (server-only, never NEXT_PUBLIC_; document it in docs/env-vars.md); the browser never calls the API.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given the Task API at `TASK_API_URL` lists task A (due_date `2026-12-24`) and then task B (due_date `null`), when a person opens the start page `/`, then it shows a task list with A before B, A showing its title and `2026-12-24`, B its title and `No due date` (system AC-001.3)
- **AC-001.2** Given the Task API answers `GET /tasks` with `200` and `[]`, when a person opens `/`, then the page shows the text `No tasks yet` and no list, together with the add-task form (system AC-001.4)
- **AC-001.3** Given `/` is open, when a person enters the title `Buy milk`, picks the due date 2026-12-24 (or leaves it empty) and submits the form, then the Task API receives `POST /tasks` with `{"title": "Buy milk", "due_date": "2026-12-24"}` (`"due_date": null` when empty), and on its `201` the new task appears as the last list entry without a page reload and the form is cleared (system AC-001.5)
- **AC-001.4** Given `/` is open, when a person submits a title that is missing, empty, only whitespace or longer than 200 characters, then the page shows `Enter a title of 1 to 200 characters` at the title field, keeps the entered values and sends no request to the Task API (system AC-001.6)
- **AC-001.5** Given the Task API answers `POST /tasks` with `422` and a `detail` entry whose `loc` ends in `title`, when the form is submitted, then that entry's `msg` shows at the title field and the entered values are kept (system AC-001.6)
- **AC-001.6** Given the Task API is unreachable, does not answer within 5 seconds, or answers `GET /tasks` with any status but `200`, when a person opens `/`, then the page shows `Tasks could not be loaded. Please try again later.` and no blank or error page (system AC-001.8)
- **AC-001.7** Given the Task API is unreachable, does not answer within 5 seconds, or answers `POST /tasks` with any status but `201` or `422` (such as `503`), when the form is submitted, then the page shows `The task could not be saved. Please try again.` and keeps the entered values (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-05 created from the system plan, with its criteria (spec 147)
- 2026-12-05 approved
- 2026-12-05 building
- 2026-12-05 done
