import { getDb } from "../db";

export type ContactParty = "customer" | "supplier";

export interface ContactNoteInput {
  party: ContactParty;
  party_id: number;
  date_iso: string;
  kind: "note" | "call" | "email" | "meeting" | "order";
  text: string;
}

export interface ContactNote extends ContactNoteInput {
  id: number;
  created_at: string;
}

export interface ContactReminderInput {
  party: ContactParty;
  party_id: number;
  due_iso: string;
  text: string;
}

export interface ContactReminder extends ContactReminderInput {
  id: number;
  done_iso: string | null;
  created_at: string;
}

export type DueReminder = ContactReminder & { name: string };

export const contactLogRepo = {
  async addNote(input: ContactNoteInput): Promise<ContactNote> {
    const db = await getDb();
    const res = await db.execute(
      `INSERT INTO contact_notes (party, party_id, date_iso, kind, text, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [input.party, input.party_id, input.date_iso, input.kind, input.text, new Date().toISOString()],
    );
    const [row] = await db.select<ContactNote[]>("SELECT * FROM contact_notes WHERE id = $1", [Number(res.lastInsertId)]);
    if (!row) throw new Error("Note was not saved");
    return row;
  },

  async notes(party: ContactParty, partyId: number): Promise<ContactNote[]> {
    const db = await getDb();
    return db.select<ContactNote[]>(
      "SELECT * FROM contact_notes WHERE party = $1 AND party_id = $2 ORDER BY date_iso DESC, id DESC",
      [party, partyId],
    );
  },

  async removeNote(id: number): Promise<void> {
    const db = await getDb();
    await db.execute("DELETE FROM contact_notes WHERE id = $1", [id]);
  },

  async addReminder(input: ContactReminderInput): Promise<ContactReminder> {
    const db = await getDb();
    const res = await db.execute(
      "INSERT INTO contact_reminders (party, party_id, due_iso, text, created_at) VALUES ($1, $2, $3, $4, $5)",
      [input.party, input.party_id, input.due_iso, input.text, new Date().toISOString()],
    );
    const [row] = await db.select<ContactReminder[]>("SELECT * FROM contact_reminders WHERE id = $1", [
      Number(res.lastInsertId),
    ]);
    if (!row) throw new Error("Reminder was not saved");
    return row;
  },

  async reminders(party: ContactParty, partyId: number): Promise<ContactReminder[]> {
    const db = await getDb();
    return db.select<ContactReminder[]>(
      `SELECT * FROM contact_reminders WHERE party = $1 AND party_id = $2
        ORDER BY done_iso IS NOT NULL, due_iso, id`,
      [party, partyId],
    );
  },

  async due(todayIso: string): Promise<DueReminder[]> {
    const db = await getDb();
    return db.select<DueReminder[]>(
      `SELECT r.*, COALESCE(c.name, s.name) AS name
         FROM contact_reminders r
         LEFT JOIN customers c ON r.party = 'customer' AND c.id = r.party_id
         LEFT JOIN suppliers s ON r.party = 'supplier' AND s.id = r.party_id
        WHERE r.done_iso IS NULL AND r.due_iso <= $1 AND COALESCE(c.id, s.id) IS NOT NULL
        ORDER BY r.due_iso, r.id`,
      [todayIso],
    );
  },

  async done(id: number, dateIso: string): Promise<void> {
    const db = await getDb();
    await db.execute("UPDATE contact_reminders SET done_iso = $1 WHERE id = $2", [dateIso, id]);
  },
};
