import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { contactLogRepo, type ContactNote, type ContactParty } from "../../lib/repos/contactLog";
import { askConfirm, showMessage } from "../../lib/confirm";
import { localIsoDate } from "../../lib/money";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Card, CardContent } from "../ui/card";

const KINDS: [ContactNote["kind"], string][] = [
  ["note", "Note"], ["call", "Call"], ["email", "Email"], ["meeting", "Meeting"], ["order", "Order"],
];
const muted = "text-[var(--neu-text-muted)]";
const showDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB");

const ContactLog = ({ party, partyId, name }: { party: ContactParty; partyId: number; name: string }) => {
  const queryClient = useQueryClient();
  const notes = useQuery({ queryKey: ["contactNotes", party, partyId], queryFn: () => contactLogRepo.notes(party, partyId) });
  const reminders = useQuery({ queryKey: ["contactReminders", party, partyId], queryFn: () => contactLogRepo.reminders(party, partyId) });
  const [kind, setKind] = useState<ContactNote["kind"]>("note");
  const [text, setText] = useState("");
  const [date, setDate] = useState(localIsoDate);
  const [due, setDue] = useState("");
  const [reminder, setReminder] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    try {
      await action();
      await Promise.all(
        ["contactNotes", "contactReminders", "contactDue"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
    } catch (err) {
      console.error(err);
      await showMessage(failure);
    } finally {
      setBusy(false);
    }
  };

  const addNote = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !date) return void showMessage("Enter what happened and its date.");
    void run(async () => {
      await contactLogRepo.addNote({ party, party_id: partyId, date_iso: date, kind, text: text.trim() });
      setText("");
    }, "Failed to save the note");
  };

  const addReminder = (e: FormEvent) => {
    e.preventDefault();
    if (!due || !reminder.trim()) return void showMessage("Enter a date and what to be reminded of.");
    void run(async () => {
      await contactLogRepo.addReminder({ party, party_id: partyId, due_iso: due, text: reminder.trim() });
      setDue("");
      setReminder("");
    }, "Failed to save the reminder");
  };

  const removeNote = async (id: number) => {
    if (!(await askConfirm("Delete this note?", { confirmLabel: "Delete", danger: true }))) return;
    await run(() => contactLogRepo.removeNote(id), "Failed to delete the note");
  };

  const open = (reminders.data ?? []).filter((r) => !r.done_iso);
  const done = (reminders.data ?? []).filter((r) => r.done_iso);

  return (
    <Card>
      <CardContent className="space-y-4 text-sm">
        <h2 className="text-lg font-semibold text-[var(--neu-text)]">History and reminders</h2>
        {(notes.error || reminders.error) && <p className="text-destructive">Failed to load the history of {name}</p>}

        <form onSubmit={addNote} className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="log-kind">Type</Label>
            <select id="log-kind" className="neu-inset p-2" value={kind} onChange={(e) => setKind(e.target.value as ContactNote["kind"])}>
              {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="min-w-0 flex-1 basis-64">
            <Label htmlFor="log-text">What happened</Label>
            <textarea id="log-text" rows={2} className="neu-inset w-full text-sm" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="log-date">Date</Label>
            <Input id="log-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy}>Add note</Button>
        </form>

        {notes.data?.length === 0 && <p className={muted}>No history with {name} yet.</p>}
        <ul className="divide-y divide-[var(--neu-border)]">
          {(notes.data ?? []).map((n) => (
            <li key={n.id} className="flex items-center gap-3 py-1">
              <span className={`whitespace-nowrap ${muted}`}>{showDate(n.date_iso)}</span>
              <span className="neu-chip">{KINDS.find(([value]) => value === n.kind)?.[1]}</span>
              <span className="min-w-0 flex-1 whitespace-pre-wrap text-[var(--neu-text)]">{n.text}</span>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => void removeNote(n.id)}>
                <Trash2 size={14} aria-hidden /> Delete
              </Button>
            </li>
          ))}
        </ul>

        <form onSubmit={addReminder} className="flex flex-wrap items-end gap-3">
          <div>
            <Label htmlFor="log-due">Remind me on</Label>
            <Input id="log-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="min-w-0 flex-1 basis-64">
            <Label htmlFor="log-reminder">Reminder</Label>
            <Input id="log-reminder" value={reminder} onChange={(e) => setReminder(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy}>Add reminder</Button>
        </form>

        <ul className="space-y-1">
          {open.map((r) => (
            <li key={r.id} className="flex items-center gap-3">
              <input
                type="checkbox"
                aria-label={`Done: ${r.text}`}
                checked={false}
                disabled={busy}
                onChange={() => void run(() => contactLogRepo.done(r.id, localIsoDate()), "Failed to tick off the reminder")}
              />
              <span className={`whitespace-nowrap ${muted}`}>{showDate(r.due_iso)}</span>
              <span className="text-[var(--neu-text)]">{r.text}</span>
            </li>
          ))}
        </ul>

        {done.length > 0 && (
          <details>
            <summary className={muted}>Done reminders ({done.length})</summary>
            <ul className={`space-y-1 pt-1 ${muted}`}>
              {done.map((r) => <li key={r.id}>{showDate(r.due_iso)} · {r.text} (done {showDate(r.done_iso!)})</li>)}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
};

export default ContactLog;
