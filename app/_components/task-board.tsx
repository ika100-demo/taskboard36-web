"use client";

import { useState } from "react";

import { AddTaskForm } from "./add-task-form";
import { TaskList } from "./task-list";
import type { AddTaskResult, Task, TaskInput, TaskListResult } from "@/lib/tasks/model";

export type TaskBoardProps = {
  initial: TaskListResult;
  addTask: (input: TaskInput) => Promise<AddTaskResult>;
};

export function TaskBoard({ initial, addTask }: TaskBoardProps) {
  const [state, setState] = useState<TaskListResult>(initial);

  function onAdded(task: Task) {
    setState((current) =>
      current.status === "ok" ? { status: "ok", tasks: [...current.tasks, task] } : { status: "ok", tasks: [task] },
    );
  }

  return (
    <>
      <AddTaskForm submit={addTask} onAdded={onAdded} />
      <TaskList state={state} />
    </>
  );
}
