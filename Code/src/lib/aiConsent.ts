import { settingsRepo } from './repos/settings';

export const AI_CONSENT_KEY = 'ai:consent';

type Asker = () => Promise<boolean>;
let asker: Asker | null = null;
let pending: Promise<boolean> | null = null;

export function setConsentAsker(a: Asker | null) {
  asker = a;
}

export async function ensureAiConsent(): Promise<void> {
  if ((await settingsRepo.get(AI_CONSENT_KEY, '')).trim() === '1') return;
  if (!asker) throw new Error('AI features need your OK first.');
  pending ??= asker().finally(() => {
    pending = null;
  });
  if (!(await pending)) throw new Error('AI features need your OK first.');
  await settingsRepo.set(AI_CONSENT_KEY, '1');
}
