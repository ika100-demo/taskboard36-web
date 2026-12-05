import { EMPTY_MESSAGE, LOAD_ERROR_MESSAGE, NO_DUE_DATE } from "@/lib/tasks/model";
import type { TaskListResult } from "@/lib/tasks/model";

export type TaskListProps = { state: TaskListResult };

export function TaskList({ state }: TaskListProps) {
  return (
    <section aria-labelledby="task-list-title">
      <h2 id="task-list-title" className="section-title">
        Your tasks
      </h2>
      {state.status === "error" ? (
        <p className="load-error">
          <span className="icon-warning" aria-hidden="true">
            ⚠
          </span>
          {LOAD_ERROR_MESSAGE}
        </p>
      ) : state.tasks.length === 0 ? (
        <p className="muted">{EMPTY_MESSAGE}</p>
      ) : (
        <ol className="task-list">
          {state.tasks.map((task) => (
            <li key={task.id} className="task-item">
              <strong className="task-title">{task.title}</strong>
              {task.due_date === null ? (
                <span className="task-date muted">{NO_DUE_DATE}</span>
              ) : (
                <time className="task-date" dateTime={task.due_date}>
                  {task.due_date}
                </time>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
