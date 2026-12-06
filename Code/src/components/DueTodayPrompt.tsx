import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { CareTask } from "../lib/types";
import { careRepo } from "../lib/repos/care";
import { tanksRepo } from "../lib/repos/tanks";
import { settingsRepo } from "../lib/repos/settings";
import { localIsoDate } from "../lib/money";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";

export const DUE_PROMPT_KEY = "startup_due_prompt";
export const DUE_PROMPT_SESSION = "due_prompt_shown";

export function promptGate(setting: string, shown: boolean | null, hasDue: boolean): boolean {
  return setting === "1" && !shown && hasDue;
}

export async function dontAskAgain(): Promise<void> {
  await settingsRepo.set(DUE_PROMPT_KEY, "0");
}

export function DueTodayPromptView({
  tasks,
  nameFor,
  onOpenCare,
  onClose,
  onDontAskAgain,
}: {
  tasks: CareTask[];
  nameFor: (tankId: string) => string;
  onOpenCare: (tankId: string) => void;
  onClose: () => void;
  onDontAskAgain: () => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold text-[var(--neu-text)]">There are tasks due today</h2>
      <p className="text-sm text-[var(--neu-text-muted)]">
        {tasks.length === 1 ? "1 care task is" : `${tasks.length} care tasks are`} due now.
      </p>
      <ul className="space-y-1">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3">
            <span className="text-[var(--neu-text)]">{t.task}</span>
            <span className="text-xs text-[var(--neu-text-muted)]">{nameFor(t.tank_id)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-[var(--neu-text)]">
          <input
            id="due-dont-ask"
            type="checkbox"
            className="neu-toggle"
            onChange={(e) => {
              if (e.target.checked) onDontAskAgain();
            }}
          />
          Don't ask again
        </label>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => { const first = tasks[0]; if (first) onOpenCare(first.tank_id); }}>Open Care</Button>
        </div>
      </div>
    </div>
  );
}

export interface DueTodayPromptSeed {
  setting?: string;
  shown?: boolean | null;
  tasks?: CareTask[];
  names?: Record<string, string>;
}

export function DueTodayPrompt(props: DueTodayPromptSeed = {}) {
  const { setting = "1", shown = null, tasks, names = {} } = props;
  const navigate = useNavigate();
  const seeded = tasks !== undefined;

  const [items, setItems] = useState<CareTask[]>(tasks ?? []);
  const [nameMap, setNameMap] = useState<Record<string, string>>(names ?? {});
  const [open, setOpen] = useState<boolean>(() =>
    promptGate(setting, shown, (tasks ?? []).length > 0),
  );

  useEffect(() => {
    if (seeded) return; // the SSR / test path already pre-loaded its state
    void (async () => {
      const [setting, due, tanks] = await Promise.all([
        settingsRepo.get(DUE_PROMPT_KEY, "1"),
        careRepo.listDue(localIsoDate()),
        tanksRepo.list(),
      ]);

      let shown: boolean | null = null;
      try {
        shown = sessionStorage.getItem(DUE_PROMPT_SESSION) !== null;
      } catch {
        shown = null;
      }
      if (!promptGate(setting, shown, due.length > 0)) return;
      try {
        sessionStorage.setItem(DUE_PROMPT_SESSION, "1");
      } catch {
      }

      setNameMap(Object.fromEntries(tanks.map((t) => [t.id, t.name])));
      setItems(due);
      setOpen(true);
    })();
  }, [seeded]);

  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={(o) => void (!o && close())}>
      <DialogContent showCloseButton={false} aria-label="Tasks due today" className="max-h-[80vh] overflow-y-auto">
        <DueTodayPromptView
          tasks={items}
          nameFor={(id) => nameMap[id] ?? id}
          onOpenCare={(tankId) => {
            navigate(`/care/${tankId}`);
            close();
          }}
          onClose={close}
          onDontAskAgain={() => void dontAskAgain()}
        />
      </DialogContent>
    </Dialog>
  );
}

export default DueTodayPrompt;
