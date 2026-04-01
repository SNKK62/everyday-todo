import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TodoList } from "@/components/TodoList";
import type { TodoItem } from "@/types";

const makeItem = (id: string, text: string, completed = false): TodoItem => ({
  id,
  text,
  completed,
  priority: parseInt(id.replace("id-", "")) - 1,
  createdAt: "2026-04-01T09:00:00Z",
  updatedAt: "2026-04-01T09:00:00Z",
});

describe("TodoList", () => {
  it("renders empty state when no items", () => {
    render(
      <TodoList
        items={[]}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText("No tasks yet")).toBeTruthy();
  });

  it("renders all todo items", () => {
    const items = [
      makeItem("id-1", "First task"),
      makeItem("id-2", "Second task"),
      makeItem("id-3", "Third task"),
    ];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText("First task")).toBeTruthy();
    expect(screen.getByText("Second task")).toBeTruthy();
    expect(screen.getByText("Third task")).toBeTruthy();
  });

  it("separates completed and pending items", () => {
    const items = [
      makeItem("id-1", "Pending task"),
      makeItem("id-2", "Done task", true),
    ];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText("Completed (1)")).toBeTruthy();
    expect(screen.getByText("Pending task")).toBeTruthy();
    expect(screen.getByText("Done task")).toBeTruthy();
  });

  it("calls onToggle when checkbox is clicked", () => {
    const onToggle = vi.fn();
    const items = [makeItem("id-1", "Task to toggle")];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={onToggle}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const checkbox = screen.getByLabelText("Mark complete");
    fireEvent.click(checkbox);

    expect(onToggle).toHaveBeenCalledWith("id-1");
  });

  it("calls onDelete when delete button is clicked", () => {
    const onDelete = vi.fn();
    const items = [makeItem("id-1", "Task to delete")];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={vi.fn()}
        onDelete={onDelete}
      />
    );

    const deleteButton = screen.getByLabelText("Delete todo");
    fireEvent.click(deleteButton);

    expect(onDelete).toHaveBeenCalledWith("id-1");
  });

  it("allows inline editing on double click", () => {
    const onEdit = vi.fn();
    const items = [makeItem("id-1", "Editable task")];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />
    );

    const text = screen.getByText("Editable task");
    fireEvent.dblClick(text);

    // Should now show an input
    const input = screen.getByDisplayValue("Editable task");
    expect(input).toBeTruthy();

    fireEvent.change(input, { target: { value: "Updated task" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onEdit).toHaveBeenCalledWith("id-1", "Updated task");
  });

  it("cancels editing on Escape", () => {
    const onEdit = vi.fn();
    const items = [makeItem("id-1", "Original text")];

    render(
      <TodoList
        items={items}
        onReorder={vi.fn()}
        onToggle={vi.fn()}
        onEdit={onEdit}
        onDelete={vi.fn()}
      />
    );

    const text = screen.getByText("Original text");
    fireEvent.dblClick(text);

    const input = screen.getByDisplayValue("Original text");
    fireEvent.change(input, { target: { value: "Changed text" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onEdit).not.toHaveBeenCalled();
    expect(screen.getByText("Original text")).toBeTruthy();
  });
});
