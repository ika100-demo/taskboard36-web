import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AddTaskForm } from "@/app/_components/add-task-form";
import { TaskBoard } from "@/app/_components/task-board";
import type { AddTaskResult, TaskInput } from "@/lib/tasks/model";

type Submit = (input: TaskInput) => Promise<AddTaskResult>;

function renderForm(submit: Submit, onAdded = vi.fn()) {
  render(<AddTaskForm submit={submit} onAdded={onAdded} />);
  return { onAdded };
}

function fill(title: string, date?: string) {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  if (date !== undefined) fireEvent.change(screen.getByLabelText("Due date (optional)"), { target: { value: date } });
}

function send() {
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

describe("AddTaskForm", () => {
  it("AC-001.3 submits the title and the picked date", async () => {
    const created = { id: "9", title: "Buy milk", due_date: "2026-12-24" };
    const submit = vi.fn<Submit>().mockResolvedValue({ kind: "created", task: created });
    const { onAdded } = renderForm(submit);
    fill("Buy milk", "2026-12-24");
    send();
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
    expect(submit).toHaveBeenCalledWith({ title: "Buy milk", due_date: "2026-12-24" });
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue(""));
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("");
  });

  it("AC-001.3 submits null for an empty date and clears the form on success", async () => {
    const created = { id: "9", title: "Buy milk", due_date: null };
    const submit = vi.fn<Submit>().mockResolvedValue({ kind: "created", task: created });
    const { onAdded } = renderForm(submit);
    fill("Buy milk");
    send();
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(submit).toHaveBeenCalledWith({ title: "Buy milk", due_date: null });
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue(""));
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("");
  });

  it.each([
    ["empty", ""],
    ["whitespace only", "   "],
    ["201 characters", "a".repeat(201)],
  ])("AC-001.4 shows the title message and sends nothing for a title that is %s", async (_n, title) => {
    const submit = vi.fn<Submit>();
    const { onAdded } = renderForm(submit);
    fill(title, "2026-12-24");
    send();
    expect(await screen.findByText("Enter a title of 1 to 200 characters")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Title")).toHaveValue(title);
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    const slot = document.querySelector("#task-title-error");
    expect(slot).toHaveTextContent("Enter a title of 1 to 200 characters");
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-describedby", "task-title-error");
  });

  it("AC-001.5 shows the 422 msg at the title field and keeps the values", async () => {
    const submit = vi.fn<Submit>().mockResolvedValue({ kind: "rejected", fields: { title: "Title is not allowed" } });
    renderForm(submit);
    fill("Buy milk", "2026-12-24");
    send();
    expect(await screen.findByText("Title is not allowed")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Buy milk");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(document.querySelector("#task-title-error")).toHaveTextContent("Title is not allowed");
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-describedby", "task-title-error");
  });

  it("AC-001.7 shows the save error and keeps the values when the submit fails", async () => {
    const submit = vi.fn<Submit>().mockResolvedValue({ kind: "failed" });
    const { onAdded } = renderForm(submit);
    fill("Buy milk", "2026-12-24");
    send();
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("The task could not be saved. Please try again."),
    );
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Title")).toHaveValue("Buy milk");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
  });

  it("AC-001.7 treats a throwing submit as a save failure", async () => {
    const submit = vi.fn<Submit>().mockRejectedValue(new Error("network"));
    renderForm(submit);
    fill("Buy milk");
    send();
    expect(await screen.findByText("The task could not be saved. Please try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Buy milk");
  });
});

describe("TaskBoard", () => {
  const initial = {
    status: "ok" as const,
    tasks: [{ id: "1", title: "Task A", due_date: "2026-12-24" }],
  };

  it("AC-001.3 appends the created task as the last entry and clears the form", async () => {
    const addTask = vi
      .fn<Submit>()
      .mockResolvedValue({ kind: "created", task: { id: "2", title: "Buy milk", due_date: "2026-12-24" } });
    render(<TaskBoard initial={initial} addTask={addTask} />);
    fill("Buy milk", "2026-12-24");
    send();
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Task A");
    expect(items[1]).toHaveTextContent("Buy milk");
    expect(items[1]).toHaveTextContent("2026-12-24");
    expect(addTask).toHaveBeenCalledWith({ title: "Buy milk", due_date: "2026-12-24" });
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue(""));
  });

  it("AC-001.3 replaces No tasks yet with the first task", async () => {
    const addTask = vi
      .fn<Submit>()
      .mockResolvedValue({ kind: "created", task: { id: "2", title: "Buy milk", due_date: null } });
    render(<TaskBoard initial={{ status: "ok", tasks: [] }} addTask={addTask} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    fill("Buy milk");
    send();
    const list = await screen.findByRole("list");
    expect(within(list).getByText("Buy milk")).toBeInTheDocument();
    expect(within(list).getByText("No due date")).toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.4 does not call the server action for an invalid title", async () => {
    const addTask = vi.fn<Submit>();
    render(<TaskBoard initial={initial} addTask={addTask} />);
    fill("   ");
    send();
    expect(await screen.findByText("Enter a title of 1 to 200 characters")).toBeInTheDocument();
    expect(addTask).not.toHaveBeenCalled();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("AC-001.7 keeps the list and the values when saving fails", async () => {
    const addTask = vi.fn<Submit>().mockResolvedValue({ kind: "failed" });
    render(<TaskBoard initial={initial} addTask={addTask} />);
    fill("Buy milk");
    send();
    expect(await screen.findByText("The task could not be saved. Please try again.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByLabelText("Title")).toHaveValue("Buy milk");
  });
});
