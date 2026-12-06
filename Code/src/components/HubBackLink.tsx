import { Link } from 'react-router-dom';
import { activeModule } from './ModuleBar';

const HUBS: Record<string, string> = { '/tools': 'Tools', '/finances': 'Finances' };

export default function HubBackLink({ pathname }: { pathname: string }) {
  const hub = activeModule(pathname);
  if (!HUBS[hub] || pathname === hub) return null;
  return (
    <Link to={hub} className="mb-1 inline-flex text-xs font-medium text-[var(--neu-accent-ink)] hover:underline">
      ← Back to {HUBS[hub]}
    </Link>
  );
}
