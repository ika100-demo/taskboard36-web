"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

import { SAVE_ERROR_MESSAGE, validateTaskInput } from "@/lib/tasks/model";
import type { AddTaskResult, FieldErrors, Task, TaskInput } from "@/lib/tasks/model";

export type AddTaskFormProps = {
  submit: (input: TaskInput) => Promise<AddTaskResult>;
  onAdded: (task: Task) => void;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <p id={id} className="field-error">
      {message ? (
        <>
          <span aria-hidden="true">⚠ </span>
          {message}
        </>
      ) : null}
    </p>
  );
}

export function AddTaskForm({ submit, onAdded }: AddTaskFormProps) {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [pending, setPending] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setErrors({});
    setFormMessage("");
    setAnnouncement("");

    const input: TaskInput = { title, due_date: dueDate === "" ? null : dueDate };
    const invalid = validateTaskInput(input);
    if (invalid.title) {
      setErrors({ title: invalid.title });
      titleRef.current?.focus();
      return;
    }

    setPending(true);
    let result: AddTaskResult;
    try {
      result = await submit(input);
    } catch {
      result = { kind: "failed" };
    }
    setPending(false);

    if (result.kind === "created") {
      onAdded(result.task);
      setTitle("");
      setDueDate("");
      setAnnouncement(`Task added: ${result.task.title}`);
      titleRef.current?.focus();
    } else if (result.kind === "rejected") {
      setErrors(result.fields);
      if (result.fields.title) titleRef.current?.focus();
      else if (result.fields.due_date) dateRef.current?.focus();
    } else {
      setFormMessage(SAVE_ERROR_MESSAGE);
      buttonRef.current?.focus();
    }
  }

  return (
    <form noValidate aria-labelledby="add-task-title" className="card" onSubmit={onSubmit}>
      <h2 id="add-task-title" className="section-title">
        Add a task
      </h2>
      <div className="form-field">
        <label htmlFor="task-title" className="form-label">
          Title
        </label>
        <input
          ref={titleRef}
          id="task-title"
          name="title"
          type="text"
          className="form-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={errors.title ? "true" : undefined}
          aria-describedby={errors.title ? "task-title-error" : undefined}
        />
        <FieldError id="task-title-error" message={errors.title} />
      </div>
      <div className="form-field">
        <label htmlFor="task-due-date" className="form-label">
          Due date (optional)
        </label>
        <input
          ref={dateRef}
          id="task-due-date"
          name="due_date"
          type="date"
          className="form-input"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-invalid={errors.due_date ? "true" : undefined}
          aria-describedby={errors.due_date ? "task-due-date-error" : undefined}
        />
        <FieldError id="task-due-date-error" message={errors.due_date} />
      </div>
      <p role="alert" id="task-form-message" className="form-message">
        {formMessage}
      </p>
      <button
        ref={buttonRef}
        type="submit"
        className="btn btn-primary"
        disabled={pending}
        aria-disabled={pending ? "true" : undefined}
      >
        {pending ? "Adding…" : "Add task"}
      </button>
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
    </form>
  );
}
