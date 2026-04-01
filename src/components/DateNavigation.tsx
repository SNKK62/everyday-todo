import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";

interface DateNavigationProps {
  date: string;
  isToday: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
}

export function DateNavigation({
  date,
  isToday,
  onPrev,
  onNext,
  onToday,
}: DateNavigationProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onPrev}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all duration-150"
        aria-label="Previous day"
      >
        <ChevronLeft size={18} />
      </button>

      <button
        onClick={onToday}
        className={cn(
          "flex-1 flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl transition-all duration-150",
          isToday
            ? "text-white/90"
            : "text-white/60 hover:text-white/90 hover:bg-white/5"
        )}
        title="Click to go to today"
      >
        <CalendarDays size={14} className={cn(isToday ? "text-indigo-400" : "text-white/40")} />
        <span className="text-sm font-medium">{formatDate(date)}</span>
        {isToday && (
          <span className="text-xs bg-indigo-500/30 text-indigo-300 px-1.5 py-0.5 rounded-md">
            Today
          </span>
        )}
      </button>

      <button
        onClick={onNext}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all duration-150"
        aria-label="Next day"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
}
