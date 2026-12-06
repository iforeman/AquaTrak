import { RAG_GREEN } from "./bioload";

export interface SuggestArgs {
  litres: number; // part of the T43 contract; the current rules don't depend on size.
  bioloadRatio: number; // loadTankLoad(tankId).ratio; > RAG_GREEN (0.85) is heavily stocked.
  hasPlants: boolean;
  cycled: boolean; // cycleStage(readings) === 'cycled'
}

export interface SuggestedTask {
  task: string;
  frequency: string;
  interval_days: number;
  priority: "low" | "medium" | "high";
  notes: string;
}

function frequency(days: number): string {
  return { 7: "weekly", 14: "biweekly", 30: "monthly" }[days] ?? `every ${days} days`;
}

function t(task: string, days: number, priority: SuggestedTask["priority"], notes = ""): SuggestedTask {
  return { task, frequency: frequency(days), interval_days: days, priority, notes };
}

export function suggestTasks({ bioloadRatio, hasPlants, cycled }: SuggestArgs): SuggestedTask[] {
  const out = [
    t("Water change", bioloadRatio > RAG_GREEN ? 5 : 7, "high",
      "Change 20–30%. Treat the new water with conditioner for the amount added and match its temperature. Never use hot tap water."),
    t("Test water", cycled ? 7 : 3, cycled ? "medium" : "high",
      "Ammonia and nitrite should read 0. Keep nitrate under 40 ppm, lower for sensitive species."),
    t("Clean filter", 30, "medium",
      "Only when the flow drops. Rinse the media in old tank water, never tap water, and replace no more than half of it at once."),
    t("Clean glass", 7, "low"),
  ];
  if (hasPlants) out.push(t("Trim plants", 14, "low"));
  return out;
}

export function newSuggestions(suggested: SuggestedTask[], existingNames: string[]): SuggestedTask[] {
  const have = existingNames.map((n) => n.trim().toLowerCase());
  return suggested.filter((s) => !have.some((n) => n.startsWith(s.task.toLowerCase())));
}
