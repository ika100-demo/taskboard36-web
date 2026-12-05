import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { addTask } from "@/app/actions";
import type { TaskInput } from "@/lib/tasks/model";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TASK_API_URL", "http://tasks.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("addTask server action", () => {
  it("AC-001.3 forwards a valid task to POST /tasks and returns the created task", async () => {
    const created = { id: "9", title: "Buy milk", due_date: "2026-12-24" };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(created), { status: 201 }));
    await expect(addTask({ title: "Buy milk", due_date: "2026-12-24" })).resolves.toEqual({
      kind: "created",
      task: created,
    });
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
    expect(fetchMock.mock.calls[0][1].signal).toBeDefined();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ title: "Buy milk", due_date: "2026-12-24" });
  });

  it.each(["", "   ", "a".repeat(201)])("AC-001.4 rejects an invalid title without calling the API", async (title) => {
    await expect(addTask({ title, due_date: null })).resolves.toEqual({
      kind: "rejected",
      fields: { title: "Enter a title of 1 to 200 characters" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.4 rejects a missing title without calling the API", async () => {
    const input = { due_date: "2026-12-24" } as unknown as TaskInput;
    await expect(addTask(input)).resolves.toEqual({
      kind: "rejected",
      fields: { title: "Enter a title of 1 to 200 characters" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.7 bounds the create call to 5000 ms", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(new Response("{}", { status: 503 }));
    await addTask({ title: "x", due_date: null });
    expect(timeout).toHaveBeenCalledWith(5000);
    timeout.mockRestore();
  });

  it("AC-001.5 returns the API's 422 message for the title", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: [{ loc: ["body", "title"], msg: "nope" }] }), { status: 422 }),
    );
    await expect(addTask({ title: "x", due_date: null })).resolves.toEqual({
      kind: "rejected",
      fields: { title: "nope" },
    });
  });

  it("AC-001.7 returns failed for 503 and for an unreachable API", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 503 }));
    await expect(addTask({ title: "x", due_date: null })).resolves.toEqual({ kind: "failed" });
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(addTask({ title: "x", due_date: null })).resolves.toEqual({ kind: "failed" });
  });
});
