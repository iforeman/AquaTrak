import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { setConsentAsker } from '../lib/aiConsent';

export function AiConsentHost() {
  const [open, setOpen] = useState(false);
  const answer = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    setConsentAsker(
      () =>
        new Promise<boolean>((resolve) => {
          answer.current = resolve;
          setOpen(true);
        }),
    );
    return () => setConsentAsker(null);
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
          <DialogTitle>Use the on-device vision model?</DialogTitle>
          <DialogDescription>
            AI features analyze the photos you take with a model that runs on your
            own device. Photos and readings leave the app only to reach that local
            model — nothing is sent to a server. Its answers are guesses: check them
            before you act on them.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => reply(false)}>
            Not now
          </Button>
          <Button onClick={() => reply(true)}>I understand</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
