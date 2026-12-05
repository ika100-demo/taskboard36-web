---
spec_id: 001-task-list-and-add-task-form-on-the-start
spec_hash: 1a9d3568f1a0
---

# UX — 001 Task list and add-task form on the start page

The spec has no stories, so the flows below follow what a person does, as the criteria describe it. There is one
screen: the start page `/`, which replaces the template's landing content (hero, feature grid, "Get started"). The
site header, footer, skip link and design tokens stay as they are.

## Flows

### F1 — See the tasks

1. The person opens `/` (or clicks the brand link in the header). The page is rendered on the server with the task
   list already in it. (AC-001.1)
2. Tasks exist: the person sees the list in creation order, oldest first. Each entry shows the title and either the
   due date as `YYYY-MM-DD` or `No due date`. (AC-001.1)
3. No task exists: the person sees `No tasks yet` where the list would be, and the add-task form. (AC-001.2)
4. The Task API fails, is unreachable or takes longer than 5 seconds: the person sees
   `Tasks could not be loaded. Please try again later.` where the list would be. The page still renders normally
   with header, footer and the add-task form. (AC-001.6)

### F2 — Add a task

1. On `/` the person types a title into **Title** (for example `Buy milk`). (AC-001.3)
2. Optionally picks a date in **Due date (optional)** (for example 2026-12-24), or leaves it empty. (AC-001.3)
3. Submits with **Add task**, or by pressing Enter in either field. While the request runs the button reads
   `Adding…` and is disabled, so the task cannot be sent twice. (AC-001.3, AC-001.7)
4. Success (`201`): the new task appears as the last list entry without a page reload. If the page showed
   `No tasks yet` before, the list replaces it. Both fields are cleared and focus returns to **Title**, ready for
   the next task. (AC-001.3)

### F3 — Fix an invalid title

1. The person submits with a title that is missing, empty, whitespace only, or longer than 200 characters.
   (AC-001.4)
2. The page sends nothing to the Task API. It shows `Enter a title of 1 to 200 characters` under **Title**, keeps
   the title and the date exactly as entered, and moves focus to **Title**. (AC-001.4)
3. The person corrects the title and submits again, which continues at F2 step 3. The message goes away on the next
   submit that passes this check. (AC-001.4)

### F4 — The API rejects the task

1. The person submits a title that passes the page's own check, and the Task API answers `422`. (AC-001.5)
2. For each `detail` entry the page shows its `msg` at the field that the last element of `loc` names: `title` goes
   under **Title**, `due_date` under **Due date**. Both values are kept. Focus moves to the first field that shows a
   message. (AC-001.5)
3. If no entry names `title` or `due_date`, the page treats the answer as a save failure (F5). (AC-001.7)

### F5 — The task cannot be saved

1. The person submits, and the Task API is unreachable, takes longer than 5 seconds, or answers with any status
   other than `201` or `422` (such as `503`). (AC-001.7)
2. The page shows `The task could not be saved. Please try again.` above the **Add task** button and keeps both
   values. Focus stays on the **Add task** button, so pressing Enter or Space submits again. Nothing is retried
   automatically. (AC-001.7)

## Screens

### S1 — Start page

- **Route:** `/` (`app/page.tsx`, inside the existing `app/layout.tsx`)
- **Purpose:** see every task and add a new one on the same page.
- **Criteria:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7

What the person sees, from top to bottom:

1. Site header (existing `SiteHeader`, unchanged): brand link to `/`, plus the Health, Ready and Metrics links.
2. `<main id="main-content">` with:
   1. Page heading **h1 `Tasks`**.
   2. **Add-task form** in a card (`.card` styling), headed **h2 `Add a task`**:
      - **Title** text input. Its error slot sits directly below it.
      - **Due date (optional)** date input (`type="date"`, which gives a `YYYY-MM-DD` value). Its error slot sits
        directly below it.
      - Form message slot, used for the save failure.
      - **Add task** button (`.btn .btn-primary`).
   3. **Task list section**, headed **h2 `Your tasks`**. Its body is exactly one of these:
      - an ordered list (`<ol>`) with one entry per task: the title (bold, wraps if long) and, aligned to the right
        or on its own line on narrow screens, the due date (a `<time datetime>` element showing `2026-12-24`) or the
        muted text `No due date`;
      - the text `No tasks yet`;
      - the text `Tasks could not be loaded. Please try again later.`
3. Site footer (existing `SiteFooter`, unchanged).

```
+--------------------------------------------------------------+
| [T] taskboard36-web                 Health  Ready  Metrics    |
+--------------------------------------------------------------+
|  Tasks                                              (h1)      |
|                                                               |
|  +--------------------------------------------------------+  |
|  | Add a task                                       (h2)  |  |
|  | Title                                                  |  |
|  | [______________________________________________]       |  |
|  | ! Enter a title of 1 to 200 characters   (on error)    |  |
|  | Due date (optional)                                    |  |
|  | [ yyyy-mm-dd  v ]                                      |  |
|  | ! The task could not be saved. Please try again.       |  |
|  | [ Add task ]                                           |  |
|  +--------------------------------------------------------+  |
|                                                               |
|  Your tasks                                         (h2)      |
|  +--------------------------------------------------------+  |
|  | Task A                                     2026-12-24  |  |
|  |--------------------------------------------------------|  |
|  | Task B                                     No due date |  |
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
| footer                                                        |
+--------------------------------------------------------------+
```

The form sits above the list, so a person can add a task without scrolling past a long list. The new entry still
goes at the end of the list, as AC-001.3 requires.

**Reuses:** `SiteHeader`, `SiteFooter`, the root layout with its skip link, and the tokens and classes in
`app/globals.css`: `.container`, `.section`, `.section-head`, `.section-title`, `.card`, `.btn`, `.btn-primary`,
`:focus-visible`. New pieces: a task list, a task entry and the add-task form (a client component, since it holds
the field values and the messages). `FeatureCard`, the hero and the "Get started" steps are no longer used on this
page.

**Notes for the build:**

- The form uses `noValidate` and must not set `required` or `maxLength` on **Title**. The browser would otherwise
  block the submit with its own bubble, or cut the input at 200 characters, so the person would never see the
  spec's message (AC-001.4).
- The title is sent exactly as typed (no trimming). Whitespace only counts as empty for the check (AC-001.4).
- An empty date is sent as `null` (AC-001.3).

## States

### S1 — Start page: task list area

| State | What the person sees |
|---|---|
| Loading | No in-page spinner. The page is rendered on the server and arrives with the list or a message already in it. While the API is slow (up to 5 seconds), the browser's own page-loading indicator is all that shows. |
| Empty (`200 []`) | `No tasks yet` in muted text where the list would be. The form is shown above it as usual. (AC-001.2) |
| Success | The ordered list. Each entry shows the title and either `YYYY-MM-DD` or `No due date`. (AC-001.1) |
| Error (unreachable, timeout, non-`200`, or a body that is not an array) | `Tasks could not be loaded. Please try again later.` where the list would be, with an icon and a left border. The page returns status 200, never the error page. The form stays usable. (AC-001.6) |

### S1 — Start page: add-task form

| State | What the person sees |
|---|---|
| Empty / initial | Both fields empty, no messages, **Add task** enabled. |
| Submitting | The button reads `Adding…` and is disabled (`aria-disabled`). The fields keep their values. |
| Success (`201`) | The new task is the last list entry (it replaces `No tasks yet` or the load-error message, if one was shown). Both fields are cleared, messages are removed, and focus is on **Title**. A visually hidden live region announces `Task added: <title>`. (AC-001.3) |
| Invalid title (checked on the page) | `Enter a title of 1 to 200 characters` under **Title**. Both values are kept, no request is sent, and focus is on **Title**. (AC-001.4) |
| API rejects (`422`) | The `msg` of each `detail` entry shows under the field that its `loc` names (**Title** or **Due date**). Values are kept, and focus is on the first field with a message. (AC-001.5) |
| Save failed (unreachable, timeout, `503`, any other status, a body that is not JSON, or a `422` naming no known field) | `The task could not be saved. Please try again.` above the button. Values are kept, the button is enabled again, and focus is on **Add task**. (AC-001.7) |

A message stays visible until the next submit. Each submit clears the old messages first.

## Accessibility

- **Headings:** one `h1` (`Tasks`), then `h2` `Add a task` and `h2` `Your tasks`. No heading levels are skipped.
  The form is a `<form aria-labelledby>` that points at its `h2`. The list section is a `<section aria-labelledby>`
  that points at its `h2`.
- **Keyboard order:** skip link, brand link, Health, Ready, Metrics, **Title**, **Due date**, **Add task**, then the
  footer. List entries are not focusable because they hold no controls. Enter in either field submits the form.
- **Labels:** visible `<label for>` on each field: `Title` and `Due date (optional)`. The button's visible text
  `Add task` is its accessible name. While submitting, the button text changes to `Adding…`, so the name changes
  too.
- **Field errors:** each error slot has an id. When it shows a message, the field gets `aria-invalid="true"` and
  `aria-describedby` that points at the slot. The message text starts with a warning icon (`aria-hidden`) and is
  shown in text, so it never depends on colour alone. The field's red border is extra on top of the text.
- **Focus after each action:**
  - after a successful add: **Title**;
  - after an invalid title (the page's own check or a `422`): the first field with a message;
  - after a save failure: **Add task**;
  - on page load: the browser default (the skip link is the first stop).
- **Announcements:** the form message slot has `role="alert"`, so the save failure is read out at once. Field
  errors are read out when focus moves to the field, through `aria-describedby`. A polite, visually hidden live
  region (`role="status"`) announces `Task added: <title>`. The load error and `No tasks yet` are plain text in
  the page, found while reading the section.
- **List semantics:** `<ol>` reflects the creation order. Each entry's date is a `<time datetime="YYYY-MM-DD">`.
  `No due date` is real text, not an empty cell or a dash.
- **Colour and motion:** muted text and message colours use the existing tokens, which have light and dark variants.
  The site's existing `prefers-reduced-motion` rules apply. No animation is added when an entry appears.
- **Touch and zoom:** inputs and the button are at least 2.75rem tall (matching `.btn`). The layout stacks in a
  single column below 40rem. Long titles wrap (`overflow-wrap: anywhere`) and never scroll sideways.
