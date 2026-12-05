import { logger } from "@/lib/logger";
import {
  TASK_API_TIMEOUT_MS,
  interpretCreateResponse,
  parseTaskList,
  type AddTaskResult,
  type TaskInput,
  type TaskListResult,
} from "@/lib/tasks/model";

type Operation = "list" | "create";
type Outcome = { status: number; body: unknown };

function tasksUrl(): string | null {
  const base = process.env.TASK_API_URL?.trim().replace(/\/+$/, "");
  return base ? `${base}/tasks` : null;
}

/** Calls the Task API; returns null (after one warn log) when it cannot be reached or read in time. */
async function call(operation: Operation, init: RequestInit): Promise<Outcome | null> {
  const url = tasksUrl();
  if (!url) {
    logger.warn("task api call failed", { operation, error: "TASK_API_URL is not set" });
    return null;
  }
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
    });
    const text = await response.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    return { status: response.status, body };
  } catch (error) {
    logger.warn("task api call failed", {
      operation,
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return null;
  }
}

export async function listTasks(): Promise<TaskListResult> {
  const outcome = await call("list", { method: "GET", headers: { Accept: "application/json" } });
  if (!outcome) return { status: "error" };
  const tasks = outcome.status === 200 ? parseTaskList(outcome.body) : null;
  if (!tasks) {
    logger.warn("task api call failed", { operation: "list", status: outcome.status });
    return { status: "error" };
  }
  return { status: "ok", tasks };
}

export async function createTask(input: TaskInput): Promise<AddTaskResult> {
  const outcome = await call("create", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ title: input.title, due_date: input.due_date }),
  });
  if (!outcome) return { kind: "failed" };
  const result = interpretCreateResponse(outcome.status, outcome.body);
  if (result.kind === "failed") {
    logger.warn("task api call failed", { operation: "create", status: outcome.status });
  }
  return result;
}
