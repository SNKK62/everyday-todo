import { useState } from "react";
import { addDays, todayString } from "@/lib/utils";

export function useDate() {
  const [currentDate, setCurrentDate] = useState<string>(todayString);

  const goToPrev = () => setCurrentDate((d) => addDays(d, -1));
  const goToNext = () => setCurrentDate((d) => addDays(d, 1));
  const goToDate = (date: string) => setCurrentDate(date);
  const goToToday = () => setCurrentDate(todayString());

  const isToday = currentDate === todayString();

  return { currentDate, goToPrev, goToNext, goToDate, goToToday, isToday };
}
