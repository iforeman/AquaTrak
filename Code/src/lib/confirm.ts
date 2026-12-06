export interface ConfirmOptions {
  confirmLabel?: string;
  danger?: boolean;
  messageOnly?: boolean;
}
export interface ConfirmRequest extends ConfirmOptions {
  message: string;
}

type Asker = (r: ConfirmRequest) => Promise<boolean>;
let asker: Asker | null = null;

export function setConfirmAsker(a: Asker | null) {
  asker = a;
}

export async function showMessage(message: string): Promise<void> {
  if (asker) await asker({ message, messageOnly: true });
  else if (typeof window !== "undefined" && typeof window.alert === "function") window.alert(message);
}

export function askConfirm(message: string, opts: ConfirmOptions = {}): Promise<boolean> {
  if (asker) return asker({ message, ...opts });
  return Promise.resolve(typeof window !== "undefined" && typeof window.confirm === "function" ? window.confirm(message) : false);
}
