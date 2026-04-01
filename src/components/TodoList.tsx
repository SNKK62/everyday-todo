import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis, restrictToParentElement } from "@dnd-kit/modifiers";
import { TodoItem } from "./TodoItem";
import type { TodoItem as TodoItemType } from "@/types";
import { CheckCircle } from "lucide-react";

interface TodoListProps {
  items: TodoItemType[];
  onReorder: (oldIndex: number, newIndex: number) => void;
  onToggle: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export function TodoList({
  items,
  onReorder,
  onToggle,
  onEdit,
  onDelete,
}: TodoListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    if (oldIndex !== -1 && newIndex !== -1) {
      onReorder(oldIndex, newIndex);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-white/30">
        <CheckCircle size={40} strokeWidth={1.5} className="mb-3" />
        <p className="text-sm">No tasks yet</p>
        <p className="text-xs mt-1">Add a task using the input above</p>
      </div>
    );
  }

  const pending = items.filter((i) => !i.completed);
  const completed = items.filter((i) => i.completed);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
    >
      <SortableContext
        items={items.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-col gap-1.5">
          {pending.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {pending.map((item) => (
                <TodoItem
                  key={item.id}
                  item={item}
                  onToggle={onToggle}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}

          {completed.length > 0 && (
            <div className="mt-2">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="h-px flex-1 bg-white/10" />
                <span className="text-xs text-white/30">
                  Completed ({completed.length})
                </span>
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <div className="flex flex-col gap-1.5">
                {completed.map((item) => (
                  <TodoItem
                    key={item.id}
                    item={item}
                    onToggle={onToggle}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </SortableContext>
    </DndContext>
  );
}
