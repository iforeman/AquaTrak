import data from "../data/tutorial.json";
import { tanksRepo } from "./repos/tanks";
import { getDefaultTankId } from "./defaultTank";

export interface TutorialLink { label: string; to: string }
export interface Chapter {
  id: string;
  title: string;
  icon: string;
  summary: string;
  steps: string[];
  tips: string[];
  links: TutorialLink[];
  record: unknown[];
}

export const CHAPTERS = (data as { chapters: Chapter[] }).chapters;

export const videoSrc = (id: string) => `/tutorial/${id}.mp4`;

export function resolveLink(to: string, tankId: string | null): string | null {
  if (!to.includes("{tank}")) return to;
  return tankId ? to.split("{tank}").join(tankId) : null;
}

export function neighbours(id: string): { prev: Chapter | null; next: Chapter | null } {
  const i = CHAPTERS.findIndex((c) => c.id === id);
  return { prev: i > 0 ? CHAPTERS[i - 1] ?? null : null, next: i >= 0 && i < CHAPTERS.length - 1 ? CHAPTERS[i + 1] ?? null : null };
}

export async function tutorialTankId(): Promise<string | null> {
  const def = await getDefaultTankId().catch(() => null);
  if (def) return def;
  const list = await tanksRepo.list().catch(() => []);
  return list[0]?.id ?? null;
}

export const DONE_KEY = "tutorial_done";

export function parseDone(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
