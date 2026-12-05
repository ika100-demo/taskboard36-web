import { describe, expect, it } from "vitest";

import { interpretCreateResponse, parseTaskList, TITLE_MESSAGE, validateTaskInput } from "@/lib/tasks/model";

const task = { id: "1", title: "Buy milk", due_date: "2026-12-24" };

describe("validateTaskInput", () => {
  it.each([
    ["missing", {}],
    ["not a string", { title: 5 }],
    ["empty", { title: "" }],
    ["whitespace only", { title: "   \t " }],
    ["201 characters", { title: "a".repeat(201) }],
    ["201 code points", { title: "😀".repeat(201) }],
  ])("AC-001.4 rejects a title that is %s", (_name, body) => {
    expect(validateTaskInput(body)).toEqual({ title: TITLE_MESSAGE });
  });

  it("AC-001.4 accepts titles of 1 and 200 characters", () => {
    expect(validateTaskInput({ title: "a" })).toEqual({});
    expect(validateTaskInput({ title: "a".repeat(200) })).toEqual({});
    expect(validateTaskInput({ title: "😀".repeat(200) })).toEqual({});
  });

  it("AC-001.4 uses the exact message", () => {
    expect(TITLE_MESSAGE).toBe("Enter a title of 1 to 200 characters");
  });
});

describe("parseTaskList", () => {
  it("AC-001.1 keeps the order of a valid list", () => {
    const list = [task, { id: "2", title: "B", due_date: null }];
    expect(parseTaskList(list)).toEqual(list);
  });

  it("AC-001.2 accepts an empty array", () => {
    expect(parseTaskList([])).toEqual([]);
  });

  it("AC-001.6 returns null for anything that is not a task array", () => {
    expect(parseTaskList({})).toBeNull();
    expect(parseTaskList(null)).toBeNull();
    expect(parseTaskList([{ id: "1", title: 3, due_date: null }])).toBeNull();
    expect(parseTaskList([{ id: "1", title: "x" }])).toBeNull();
  });
});

describe("interpretCreateResponse", () => {
  it("AC-001.3 maps 201 with a task to created", () => {
    expect(interpretCreateResponse(201, task)).toEqual({ kind: "created", task });
  });

  it("AC-001.7 maps 201 with another body to failed", () => {
    expect(interpretCreateResponse(201, { nope: true })).toEqual({ kind: "failed" });
    expect(interpretCreateResponse(201, undefined)).toEqual({ kind: "failed" });
  });

  it("AC-001.5 puts a 422 msg at the field named by the last loc element", () => {
    const body = { detail: [{ loc: ["body", "title"], msg: "String should have at least 1 character", type: "x" }] };
    expect(interpretCreateResponse(422, body)).toEqual({
      kind: "rejected",
      fields: { title: "String should have at least 1 character" },
    });
  });

  it("AC-001.5 handles due_date, a string loc and several messages for one field", () => {
    const body = {
      detail: [
        { loc: ["body", "due_date"], msg: "bad date" },
        { loc: "title", msg: "first" },
        { loc: ["body", "title"], msg: "second" },
      ],
    };
    expect(interpretCreateResponse(422, body)).toEqual({
      kind: "rejected",
      fields: { due_date: "bad date", title: "first second" },
    });
  });

  it("AC-001.7 maps 422 naming no known field, and other statuses, to failed", () => {
    expect(interpretCreateResponse(422, { detail: [{ loc: ["body", "other"], msg: "x" }] })).toEqual({ kind: "failed" });
    expect(interpretCreateResponse(422, {})).toEqual({ kind: "failed" });
    expect(interpretCreateResponse(503, undefined)).toEqual({ kind: "failed" });
    expect(interpretCreateResponse(500, task)).toEqual({ kind: "failed" });
  });
});
