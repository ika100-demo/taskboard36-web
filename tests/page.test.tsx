import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";

vi.mock("@/lib/tasks/api", () => ({
  listTasks: vi.fn(async () => ({ status: "ok", tasks: [] })),
  createTask: vi.fn(),
}));
vi.mock("@/app/actions", () => ({ addTask: vi.fn() }));

describe("HomePage", () => {
  it("owns the main landmark the skip link targets", async () => {
    render(await HomePage());
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  it("renders a single level-1 heading Tasks", async () => {
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
  });

  it("orders the h2 sections: form, then list", async () => {
    render(await HomePage());
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Add a task", "Your tasks"]);
  });
});
