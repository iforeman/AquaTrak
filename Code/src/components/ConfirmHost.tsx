import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { setConfirmAsker, type ConfirmRequest } from "../lib/confirm";

export function ConfirmHost() {
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  const answer = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    setConfirmAsker(
      (r) =>
        new Promise<boolean>((resolve) => {
          answer.current?.(false); // a second question cancels the first
          answer.current = resolve;
          setReq(r);
          setOpen(true);
        }),
    );
    return () => setConfirmAsker(null);
  }, []);

  const reply = (ok: boolean) => {
    setOpen(false);
    answer.current?.(ok);
    answer.current = null;
  };

  return (
    <Dialog open={open} onOpenChange={(o) => void (!o && reply(false))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{req?.messageOnly ? "AquaTrak" : "Are you sure?"}</DialogTitle>
          <DialogDescription className="whitespace-pre-line">{req?.message}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          {!req?.messageOnly && <Button variant="outline" onClick={() => reply(false)}>Cancel</Button>}
          <Button
            onClick={() => reply(true)}
            className={req?.danger ? "bg-[var(--neu-bad)] text-[var(--neu-on-accent)]" : undefined}
          >
            {req?.confirmLabel ?? "OK"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ConfirmHost;
