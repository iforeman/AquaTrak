import { useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { Button } from "./button";

export interface FormActionsProps {
  onBack: () => void;
  onDelete: () => void | Promise<void>;
  isNew?: boolean;
  confirm?: boolean;
  disabled?: boolean;
}

export function confirmText(isNew: boolean): string {
  return isNew ? "Discard this entry?" : "Delete this for good?";
}

export function ConfirmDelete({
  isNew,
  onYes,
  onKeep,
}: {
  isNew: boolean;
  onYes: () => void;
  onKeep: () => void;
}) {
  return (
    <div role="group" aria-label="Confirm delete" className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-[var(--neu-bad)]">{confirmText(isNew)}</span>
      <Button type="button" variant="destructive" onClick={onYes}>
        {isNew ? "Yes, discard" : "Yes, delete"}
      </Button>
      <Button type="button" variant="outline" onClick={onKeep}>
        Keep
      </Button>
    </div>
  );
}

export function FormActions({ onBack, onDelete, isNew = false, confirm = true, disabled }: FormActionsProps) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <ConfirmDelete
        isNew={isNew}
        onYes={() => {
          setAsking(false);
          void onDelete();
        }}
        onKeep={() => setAsking(false)}
      />
    );
  }
  return (
    <div role="group" aria-label="Back or delete" className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" onClick={onBack} disabled={disabled}>
        <ArrowLeft aria-hidden />
        Back
      </Button>
      <Button
        type="button"
        variant="destructive"
        onClick={() => (confirm ? setAsking(true) : void onDelete())}
        disabled={disabled}
      >
        <Trash2 aria-hidden />
        Delete
      </Button>
    </div>
  );
}
