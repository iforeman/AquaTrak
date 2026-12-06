import { useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Info } from 'lucide-react';

export function InfoTip({ text, label = 'What is this?' }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        type="button"
        aria-label={`${label} ${text}`}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex size-5 items-center justify-center rounded-full align-middle text-[var(--neu-text-muted)] hover:text-[var(--neu-accent-ink)] focus-visible:outline-2 focus-visible:outline-[var(--neu-accent)]"
      >
        <Info size={14} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup
            initialFocus={false}
            className="ac-popup max-w-[min(360px,calc(100vw-2rem))] whitespace-pre-line p-3 text-sm leading-snug text-[var(--neu-text)]"
          >
            {text}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default InfoTip;
