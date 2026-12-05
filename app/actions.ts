"use server";

import { createTask } from "@/lib/tasks/api";
import { validateTaskInput } from "@/lib/tasks/model";
import type { AddTaskResult, TaskInput } from "@/lib/tasks/model";

export async function addTask(input: TaskInput): Promise<AddTaskResult> {
  const fields = validateTaskInput(input);
  if (Object.keys(fields).length > 0) {
    return { kind: "rejected", fields };
  }
  return createTask(input);
}
