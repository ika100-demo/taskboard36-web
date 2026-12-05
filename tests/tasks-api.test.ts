import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask, listTasks } from "@/lib/tasks/api";

const fetchMock = vi.fn();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TASK_API_URL", "http://tasks.test/");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("listTasks", () => {
  it("AC-001.1 returns the tasks in API order from GET /tasks", async () => {
    const tasks = [
      { id: "1", title: "A", due_date: "2026-12-24" },
      { id: "2", title: "B", due_date: null },
    ];
    fetchMock.mockResolvedValue(json(200, tasks));
    await expect(listTasks()).resolves.toEqual({ status: "ok", tasks });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://tasks.test/tasks");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeDefined();
  });

  it("AC-001.2 returns ok with no tasks for 200 []", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await expect(listTasks()).resolves.toEqual({ status: "ok", tasks: [] });
  });

  it.each([500, 503, 404, 201])("AC-001.6 returns error for status %i", async (status) => {
    fetchMock.mockResolvedValue(json(status, []));
    await expect(listTasks()).resolves.toEqual({ status: "error" });
  });

  it("AC-001.6 returns error for a body that is not a task array", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));
    await expect(listTasks()).resolves.toEqual({ status: "error" });
  });

  it("AC-001.6 returns error, never throws, when the API is unreachable or times out", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(listTasks()).resolves.toEqual({ status: "error" });
    fetchMock.mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    await expect(listTasks()).resolves.toEqual({ status: "error" });
  });

  it("AC-001.6 returns error when TASK_API_URL is unset", async () => {
    vi.stubEnv("TASK_API_URL", "");
    await expect(listTasks()).resolves.toEqual({ status: "error" });
  });
});

describe("createTask", () => {
  it("AC-001.3 posts the title and due date as JSON and returns the created task", async () => {
    const created = { id: "9", title: "Buy milk", due_date: "2026-12-24" };
    fetchMock.mockResolvedValue(json(201, created));
    await expect(createTask({ title: "Buy milk", due_date: "2026-12-24" })).resolves.toEqual({
      kind: "created",
      task: created,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://tasks.test/tasks");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ title: "Buy milk", due_date: "2026-12-24" });
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(new Headers(init.headers).get("accept")).toBe("application/json");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeDefined();
  });

  it("AC-001.7 bounds every call to 5000 ms", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(json(200, []));
    await listTasks();
    await createTask({ title: "x", due_date: null });
    expect(timeout).toHaveBeenCalledTimes(2);
    expect(timeout).toHaveBeenNthCalledWith(1, 5000);
    expect(timeout).toHaveBeenNthCalledWith(2, 5000);
    timeout.mockRestore();
  });

  it("AC-001.6 bounds the list call to 5000 ms", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(json(200, []));
    await listTasks();
    expect(timeout).toHaveBeenCalledWith(5000);
    timeout.mockRestore();
  });

  it("AC-001.3 sends null for an empty due date", async () => {
    fetchMock.mockResolvedValue(json(201, { id: "9", title: "Buy milk", due_date: null }));
    await createTask({ title: "Buy milk", due_date: null });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ title: "Buy milk", due_date: null });
  });

  it("AC-001.5 returns rejected with the msg of a title 422", async () => {
    fetchMock.mockResolvedValue(json(422, { detail: [{ loc: ["body", "title"], msg: "too short" }] }));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      kind: "rejected",
      fields: { title: "too short" },
    });
  });

  it("AC-001.7 returns failed for 503, unreachable and timeout, and never throws", async () => {
    fetchMock.mockResolvedValue(json(503, {}));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({ kind: "failed" });
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({ kind: "failed" });
    fetchMock.mockRejectedValue(new DOMException("timeout", "TimeoutError"));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({ kind: "failed" });
  });
});
