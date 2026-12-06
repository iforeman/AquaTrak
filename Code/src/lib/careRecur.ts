import { CareTask } from "./types";
import { parseIsoDate, addDays } from "./money";

type RepeatTask = Pick<
  CareTask,
  "interval_days" | "repeat_kind" | "weekdays" | "month_day" | "year_date" | "end_date"
>;

const DAY = 24 * 60 * 60 * 1000;

function daysInMonthUtc(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

export function nextDue(task: RepeatTask, from: string): string | null {
  const fromMs = parseIsoDate(from).getTime();
  const kind = task.repeat_kind ?? "days";
  const interval = task.interval_days ?? 0;
  let resultMs = fromMs;

  if (kind === "weekly") {
    const want = new Set((task.weekdays ?? "").split("").filter((c) => c >= "0" && c <= "9"));
    let d = fromMs + DAY;
    for (let i = 0; want.size && !want.has(String(new Date(d).getUTCDay())) && i < 8; i++) {
      d += DAY;
    }
    const extraWeeks = Math.max(0, Math.floor((want.size ? interval : 7) / 7) - 1);
    resultMs = want.size ? d + extraWeeks * DAY * 7 : fromMs + interval * DAY;
  } else if (kind === "monthly") {
    const md = task.month_day ?? 1;
    let y = new Date(fromMs).getUTCFullYear();
    let m = new Date(fromMs).getUTCMonth();
    for (let i = 0; i < 13; i++) {
      const day = Math.min(md, daysInMonthUtc(y, m));
      const cand = Date.UTC(y, m, day);
      if (cand > fromMs) {
        resultMs = cand;
        break;
      }
      m++;
      if (m > 11) {
        m = 0;
        y++;
      }
    }
  } else if (kind === "yearly") {
    const m = /^(\d{2})-(\d{2})$/.exec(task.year_date ?? "");
    const mm = m?.[1] ? +m[1] - 1 : 0;
    const dd = m?.[2] ? +m[2] : 1;
    let y = new Date(fromMs).getUTCFullYear();
    for (let i = 0; i < 6; i++) {
      const day = Math.min(dd, daysInMonthUtc(y, mm)); // 02-29 → 02-28 in a non-leap year
      const cand = Date.UTC(y, mm, day);
      if (cand > fromMs) {
        resultMs = cand;
        break;
      }
      y++;
    }
  } else {
    resultMs = fromMs + interval * DAY;
  }

  const out = addDays(new Date(resultMs), 0);
  if (task.end_date && out > task.end_date) return null;
  return out;
}
