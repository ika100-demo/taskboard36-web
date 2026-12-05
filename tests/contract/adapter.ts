// Project-owned: wire this to your form so the contract check (tests/contract.test.ts) can drive it (spec 110).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { createElement } from "react";

import { AddTaskForm } from "@/app/_components/add-task-form";
import type { ContractAdapter, FieldErrors } from "@/lib/contract/engine";
import { interpretCreateResponse, validateTaskInput } from "@/lib/tasks/model";

function textOf(selector: string): string {
  const node = document.querySelector(selector)?.cloneNode(true) as HTMLElement | undefined;
  node?.querySelectorAll("[aria-hidden='true']").forEach((icon) => icon.remove());
  return node?.textContent?.trim() ?? "";
}

export const adapter: ContractAdapter = {
  // A valid request body per endpoint; add the fields your form always sends.
  base: () => ({ title: "Buy milk", due_date: null }),
  // Call your front end's own validation and return its messages by field.
  validate: (_endpoint, body) => validateTaskInput(body),
  // Render the form (Testing Library), answer its submit with `response`, return what is shown.
  showResponse: async (_endpoint, { status, body }) => {
    render(
      createElement(AddTaskForm, {
        submit: async () => interpretCreateResponse(status, body),
        onAdded: () => {},
      }),
    );
    try {
      fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Buy milk" } });
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));
      await waitFor(() => {
        if (screen.getByRole("button").textContent !== "Add task") throw new Error("still submitting");
      });
      const fields: FieldErrors = {};
      const title = textOf("#task-title-error");
      const due = textOf("#task-due-date-error");
      if (title) fields.title = title;
      if (due) fields.due_date = due;
      const form = textOf("#task-form-message");
      return form ? { fields, form } : { fields };
    } finally {
      cleanup();
    }
  },
};
