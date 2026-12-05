# Design — 001 Task list and add-task form on the start page

## Decisions

- **The browser never calls the Task API.** The start page (async Server Component) loads the list through `lib/tasks/api.ts`; the form submits through the Server Action `addTask` in `app/actions.ts`, which calls the same module. `TASK_API_URL` is read only there, at call time (never `NEXT_PUBLIC_`). Follows the spec's "Notes for this repo".
- **The page is dynamic** (`export const dynamic = "force-dynamic"`): the list is fetched per request, never at build time, where the API is unreachable and the load error would be baked into the static page.
- **The new task is appended in client state, not by re-fetching.** `TaskBoard` (client) owns the list it got from the server and appends the `201` task from `addTask`. No `revalidatePath`/`router.refresh()`: a second `GET /tasks` could fail or reorder and would cost a round trip; the `201` body is exactly the new last element (contract). (AC-001.3)
- **Pure contract logic lives apart from I/O.** `lib/tasks/model.ts` (no env, no fetch) holds the types, the title check, the list parser and the mapping of a `POST /tasks` answer to a result. The client form, the Server Action, the API client and the contract adapter all use it, so the boundary rules are checked once. (AC-001.4, AC-001.5, AC-001.7)
- **The form gets its submit function as a prop** (`submit`), so tests and `tests/contract/adapter.ts` render it with a stub instead of the Server Action.
- **Title length counts Unicode code points** (`Array.from(title).length`), as the API's pydantic `max_length` does (Python `len`), so an emoji title is judged the same on both sides.
- **Dates are shown as the API sends them** (the `YYYY-MM-DD` string), never parsed into a `Date`, so no time zone shifts the day. (AC-001.1)
- **The Server Action re-checks the title** before calling the API and returns `rejected` without a request when it fails: a stale or scripted client cannot create an invalid task. (AC-001.4)
- **`/api/ready` stays independent of the Task API:** the page must keep rendering its load error while the API is down (AC-001.6); taking the web pod out of the Service would show nothing instead.
- **No `server-only` package:** it would be a new dependency for one guard; `lib/tasks/api.ts` is imported only by `app/page.tsx` and `app/actions.ts`, and even if bundled the non-public env var would be undefined in the browser.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/model.ts` | types, messages, `validateTaskInput`, `parseTaskList`, `interpretCreateResponse` | new |
| `lib/tasks/api.ts` | server-side Task API client: `listTasks`, `createTask` (fetch, 5 s timeout, logging) | new |
| `app/actions.ts` | Server Action `addTask` | new |
| `app/_components/task-list.tsx` | renders list / `No tasks yet` / load error (no `"use client"` needed; usable from a client parent) | new |
| `app/_components/add-task-form.tsx` | client form: fields, check, submit states, messages, focus, live region | new |
| `app/_components/task-board.tsx` | client: owns the list state, composes form + list | new |
| `app/page.tsx` | start page: loads the list, renders `h1 Tasks` + `TaskBoard` | changed (template content removed) |
| `app/globals.css` | form, field-error, task list, muted and alert styles | changed |
| `tests/contract/adapter.ts` | wires the contract check to `validateTaskInput` and `AddTaskForm` | changed |
| `docs/env-vars.md` | documents `TASK_API_URL` | changed |

## Contract

### Task API (consumed; binding from the system plan)

`GET {TASK_API_URL}/tasks` and `POST {TASK_API_URL}/tasks` exactly as in the spec's `## System context`. A trailing `/` on `TASK_API_URL` is stripped. Every call: `cache: "no-store"`, `signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS)` (5000, covering headers and body), no retry. `POST` sends headers `Content-Type: application/json`, `Accept: application/json` and body `JSON.stringify({ title, due_date })` with `title` exactly as typed and `due_date` the date input value or `null` when empty. (AC-001.3)

### `lib/tasks/model.ts`

```ts
export type Task = { id: string; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string | null };
export type TaskField = "title" | "due_date";
export type FieldErrors = Partial<Record<TaskField, string>>;   // structurally a contract FieldErrors

export type TaskListResult = { status: "ok"; tasks: Task[] } | { status: "error" };
export type AddTaskResult =
  | { kind: "created"; task: Task }
  | { kind: "rejected"; fields: FieldErrors }   // at least one key
  | { kind: "failed" };

export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Please try again later.";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Please try again.";
export const EMPTY_MESSAGE = "No tasks yet";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;
export const TASK_API_TIMEOUT_MS = 5000;

export function validateTaskInput(body: Record<string, unknown>): FieldErrors;
export function parseTaskList(body: unknown): Task[] | null;
export function interpretCreateResponse(status: number, body: unknown): AddTaskResult;
```

- `validateTaskInput`: `{ title: TITLE_MESSAGE }` when `title` is missing, not a string, `title.trim() === ""`, or `Array.from(title).length > 200`; else `{}`. `due_date` is not checked (the date input yields `YYYY-MM-DD` or empty). (AC-001.4)
- `parseTaskList`: the array when `body` is an array whose every element has `id: string`, `title: string`, `due_date: string | null`; else `null`.
- `interpretCreateResponse` (body already JSON-parsed, `undefined` when not JSON):
  - `201` and body is a `Task` → `created`; `201` with any other body → `failed`.
  - `422` and `body.detail` is an array: for each entry take the field = last element of `loc` (or `loc` itself when it is a string); entries naming `title` or `due_date` put their `msg` (string) at that field; several messages for one field are joined with a single space, in order. At least one field → `rejected`; none → `failed`. (AC-001.5)
  - anything else (incl. `503`, `500`, `422` without a `detail` array) → `failed`. (AC-001.7)

### `lib/tasks/api.ts` (server only)

```ts
export async function listTasks(): Promise<TaskListResult>;
export async function createTask(input: TaskInput): Promise<AddTaskResult>;
```

- `listTasks`: `ok` only for `200` with a body `parseTaskList` accepts; every other status, a non-JSON body, a rejected `fetch` (refused, DNS, abort/timeout) or an unset `TASK_API_URL` → `{ status: "error" }`. Never throws. (AC-001.1, AC-001.2, AC-001.6)
- `createTask`: `interpretCreateResponse(status, parsedBodyOrUndefined)`; a rejected `fetch` or unset `TASK_API_URL` → `{ kind: "failed" }`. Never throws. (AC-001.3, AC-001.5, AC-001.7)
- Each failure logs one `logger.warn("task api call failed", { operation: "list"|"create", status?: number, error?: string })` (error = the `Error.name`, e.g. `TimeoutError`); titles are never logged.

### `app/actions.ts`

```ts
"use server";
export async function addTask(input: TaskInput): Promise<AddTaskResult>;
```

Runs `validateTaskInput(input)`; when it returns an error → `{ kind: "rejected", fields }` without calling the API; else `createTask(input)`. (AC-001.3, AC-001.4)

### Components

```ts
// app/_components/task-list.tsx
export function TaskList(props: { state: TaskListResult }): JSX.Element;
// app/_components/add-task-form.tsx  ("use client")
export function AddTaskForm(props: {
  submit: (input: TaskInput) => Promise<AddTaskResult>;
  onAdded: (task: Task) => void;
}): JSX.Element;
// app/_components/task-board.tsx  ("use client")
export function TaskBoard(props: {
  initial: TaskListResult;
  addTask: (input: TaskInput) => Promise<AddTaskResult>;
}): JSX.Element;
// app/page.tsx
export const dynamic = "force-dynamic";
export default async function HomePage(): Promise<JSX.Element>;
```

DOM the tests rely on (labels and texts from ux.md):

| Element | Selector / text |
|---|---|
| main | `<main id="main-content">`, `h1` `Tasks` |
| form | `<form noValidate aria-labelledby="add-task-title">`, `h2#add-task-title` `Add a task` |
| title | `<input id="task-title" name="title" type="text">`, label `Title`, no `required`/`maxLength`; error slot `#task-title-error` |
| due date | `<input id="task-due-date" name="due_date" type="date">`, label `Due date (optional)`; error slot `#task-due-date-error` |
| field error | slot text = the message (icon `aria-hidden`), field gets `aria-invalid="true"` and `aria-describedby` = slot id; empty slot renders no text |
| form message | `<p role="alert" id="task-form-message">` with `SAVE_ERROR_MESSAGE`; empty when no failure |
| button | `<button type="submit">` `Add task`; while submitting `Adding…`, `disabled` and `aria-disabled="true"` |
| live region | `<p role="status">` visually hidden, `Task added: <title>` after success |
| list section | `<section aria-labelledby="task-list-title">`, `h2#task-list-title` `Your tasks`, then exactly one of: `<ol>` of `<li>` (title in `<strong>`, then `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` or `<span>No due date</span>`), `<p>No tasks yet</p>`, `<p>` with `LOAD_ERROR_MESSAGE` |

Submit flow of `AddTaskForm` (pseudocode):

```
onSubmit(e): preventDefault; clear all messages
  input = { title: titleValue, due_date: dateValue === "" ? null : dateValue }
  errors = validateTaskInput(input)
  if errors.title: show at title; focus title; return            // no submit() call (AC-001.4)
  pending = true
  result = await submit(input) catching any throw as { kind: "failed" }
  pending = false
  created  -> onAdded(result.task); clear both fields; announce; focus title      (AC-001.3)
  rejected -> show each field message; keep values; focus first field with one   (AC-001.5)
  failed   -> show SAVE_ERROR_MESSAGE; keep values; focus the button             (AC-001.7)
```

`TaskBoard.onAdded(task)`: `ok` → `[...tasks, task]`; `error` → `{ status: "ok", tasks: [task] }` (ux: the new entry replaces the load error).

### Contract adapter (`tests/contract/adapter.ts`)

- `base()` → `{ title: "Buy milk", due_date: null }`.
- `validate(_, body)` → `validateTaskInput(body)`.
- `showResponse(_, { status, body })` → render `<AddTaskForm submit={async () => interpretCreateResponse(status, body)} onAdded={() => {}} />`, type `Buy milk` into `Title`, click `Add task`, wait until the button reads `Add task` again; return `fields` from the non-empty slots `#task-title-error` → `title`, `#task-due-date-error` → `due_date`, and `form` = text of `#task-form-message` when non-empty. Cleans up the render afterwards.

## Data

None in this repo. Configuration: `TASK_API_URL` (server-only, no default; unset → every call fails and the page shows the load error), provided by the system's gitops repo.
