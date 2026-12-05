import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

const fetchMock = vi.fn();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function openStartPage() {
  render(await HomePage());
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TASK_API_URL", "http://tasks.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("start page", () => {
  it("AC-001.1 lists task A before task B with due date and No due date", async () => {
    fetchMock.mockResolvedValue(
      json(200, [
        { id: "1", title: "Task A", due_date: "2026-12-24" },
        { id: "2", title: "Task B", due_date: null },
      ]),
    );
    await openStartPage();
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://tasks.test/tasks");
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Task A");
    expect(items[0]).toHaveTextContent("2026-12-24");
    expect(items[1]).toHaveTextContent("Task B");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[0]).not.toHaveTextContent("No due date");
  });

  it("AC-001.2 shows No tasks yet, no list and the add-task form for 200 []", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await openStartPage();
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it.each([
    ["503", () => Promise.resolve(json(503, {}))],
    ["404", () => Promise.resolve(json(404, {}))],
    ["unreachable", () => Promise.reject(new TypeError("fetch failed"))],
    ["a timeout", () => Promise.reject(new DOMException("timeout", "TimeoutError"))],
  ])("AC-001.6 shows the load error and still the form when the API answers with %s", async (_name, impl) => {
    fetchMock.mockImplementation(impl);
    await openStartPage();
    expect(screen.getByText("Tasks could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it("AC-001.6 passes a timeout signal so a slow API cannot hang the page", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValue(json(200, []));
    await openStartPage();
    expect(fetchMock.mock.calls[0][1].signal).toBeDefined();
    expect(timeout).toHaveBeenCalledWith(5000);
    timeout.mockRestore();
  });
});
