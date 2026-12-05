export type Task = { id: string; title: string; due_date: string | null };
export type TaskInput = { title: string; due_date: string | null };
export type TaskField = "title" | "due_date";
export type FieldErrors = Partial<Record<TaskField, string>>;

export type TaskListResult = { status: "ok"; tasks: Task[] } | { status: "error" };
export type AddTaskResult =
  | { kind: "created"; task: Task }
  | { kind: "rejected"; fields: FieldErrors }
  | { kind: "failed" };

export const TITLE_MESSAGE = "Enter a title of 1 to 200 characters";
export const LOAD_ERROR_MESSAGE = "Tasks could not be loaded. Please try again later.";
export const SAVE_ERROR_MESSAGE = "The task could not be saved. Please try again.";
export const EMPTY_MESSAGE = "No tasks yet";
export const NO_DUE_DATE = "No due date";
export const TITLE_MAX = 200;
export const TASK_API_TIMEOUT_MS = 5000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTask(value: unknown): value is Task {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    (typeof value.due_date === "string" || value.due_date === null)
  );
}

export function validateTaskInput(body: Record<string, unknown>): FieldErrors {
  const title = body.title;
  if (typeof title !== "string" || title.trim() === "" || Array.from(title).length > TITLE_MAX) {
    return { title: TITLE_MESSAGE };
  }
  return {};
}

export function parseTaskList(body: unknown): Task[] | null {
  if (!Array.isArray(body)) return null;
  return body.every(isTask) ? (body as Task[]) : null;
}

function fieldOf(loc: unknown): string | undefined {
  if (typeof loc === "string") return loc;
  if (Array.isArray(loc) && loc.length > 0) {
    const last: unknown = loc[loc.length - 1];
    return typeof last === "string" ? last : undefined;
  }
  return undefined;
}

export function interpretCreateResponse(status: number, body: unknown): AddTaskResult {
  if (status === 201) {
    return isTask(body) ? { kind: "created", task: body } : { kind: "failed" };
  }
  if (status === 422 && isRecord(body) && Array.isArray(body.detail)) {
    const messages: Partial<Record<TaskField, string[]>> = {};
    for (const entry of body.detail as unknown[]) {
      if (!isRecord(entry) || typeof entry.msg !== "string") continue;
      const field = fieldOf(entry.loc);
      if (field === "title" || field === "due_date") {
        (messages[field] ??= []).push(entry.msg);
      }
    }
    const fields: FieldErrors = {};
    if (messages.title) fields.title = messages.title.join(" ");
    if (messages.due_date) fields.due_date = messages.due_date.join(" ");
    return Object.keys(fields).length > 0 ? { kind: "rejected", fields } : { kind: "failed" };
  }
  return { kind: "failed" };
}
