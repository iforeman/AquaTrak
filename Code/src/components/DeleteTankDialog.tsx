import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { deleteTank } from "../lib/repos/tanks";
import { useUIStore } from "../state/ui";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export function nameMatches(typed: string, name: string): boolean {
  return typed.trim() !== "" && typed.trim() === name.trim();
}

export function DeleteTankView({
  name,
  typed,
  onTyped,
  busy,
  error,
  onDelete,
  onBack,
}: {
  name: string;
  typed: string;
  onTyped: (v: string) => void;
  busy: boolean;
  error: string | null;
  onDelete: () => void;
  onBack: () => void;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Delete {name}?</DialogTitle>
        <DialogDescription>
          This permanently removes the aquarium and its fish, plants, water tests, care tasks and
          logbook. Its equipment moves to the Storeroom and its supplies to the Pantry.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="delete-tank-name">Type the aquarium's name to confirm</Label>
        <Input
          id="delete-tank-name"
          value={typed}
          onChange={(e) => onTyped(e.target.value)}
          placeholder={name}
          disabled={busy}
          autoComplete="off"
        />
      </div>
      {error && <p role="alert" className="text-sm text-[var(--neu-bad)]">{error}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onBack} disabled={busy}>
          Back
        </Button>
        <Button type="button" variant="destructive" onClick={onDelete} disabled={busy || !nameMatches(typed, name)}>
          {busy ? "Deleting…" : "Delete aquarium"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function DeleteTankDialog({
  tank,
  open,
  onOpenChange,
}: {
  tank: { id: string; name: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const setSelectedTankId = useUIStore((s) => s.setSelectedTankId);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = (o: boolean) => {
    if (!o) {
      setTyped("");
      setError(null);
    }
    onOpenChange(o);
  };

  const onDelete = async () => {
    if (!tank || !nameMatches(typed, tank.name)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteTank(tank.id);
      if (selectedTankId === tank.id) setSelectedTankId(null);
      close(false);
      navigate("/tanks");
      await queryClient.invalidateQueries();
    } catch {
      setError("Could not delete the aquarium.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open && tank != null} onOpenChange={close}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md sm:max-w-md">
        {tank && (
          <DeleteTankView
            name={tank.name}
            typed={typed}
            onTyped={setTyped}
            busy={busy}
            error={error}
            onDelete={() => void onDelete()}
            onBack={() => close(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
