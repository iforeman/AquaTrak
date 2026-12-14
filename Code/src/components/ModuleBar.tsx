import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Fish,
  House,
  Wrench,
  BookOpen,
  Calculator,
  Egg,
  Wallet,
  Settings,
  GraduationCap,
  type LucideIcon,
} from 'lucide-react';

export const MODULES: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/tanks', label: 'Aquariums', Icon: Fish },
  { to: '/equipment', label: 'Equipment', Icon: Wrench },
  { to: '/aquadex', label: 'Aquadex', Icon: BookOpen },
  { to: '/tools', label: 'Tools', Icon: Calculator }, // 34-ui-01: ten tool modules fold into one hub
  { to: '/breeding', label: 'Breeding', Icon: Egg }, // 35-build-01
  { to: '/finances', label: 'Finances', Icon: Wallet }, // 34-ui-01: Budget and Suppliers fold into one hub
  { to: '/help', label: 'Help & tutorial', Icon: GraduationCap },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

export function activeModule(pathname: string): string {
  if (pathname === '/') return '/';
  if (
    pathname === '/tanks' ||
    pathname.startsWith('/tank/') ||
    pathname.startsWith('/stock/') ||
    pathname.startsWith('/care/')
  ) {
    return '/tanks';
  }
  if (
    pathname === '/tools' ||
    pathname.startsWith('/tools/') ||
    pathname === '/diagnose' ||
    pathname.startsWith('/sos/') ||
    pathname === '/algae' ||
    pathname === '/water/tap' ||
    pathname === '/water/kits'
  ) return '/tools';
  if (
    pathname === '/finances' || pathname === '/budget' || pathname === '/suppliers' ||
    pathname === '/customers' || pathname === '/invoices' || pathname.startsWith('/finances/')
  ) return '/finances'; // 35-build-01
  if (pathname === '/breeding' || pathname.startsWith('/breeding/')) return '/breeding'; // 35-build-01
  if (pathname === '/help' || pathname.startsWith('/help/')) return '/help'; // 24-issues-05
  if (
    pathname === '/aquadex' ||
    pathname.startsWith('/aquadex/') ||
    pathname === '/fish' ||
    pathname === '/plants' ||
    pathname === '/invertebrates'
  ) return '/aquadex';
  const match = MODULES.find((m) => m.to === pathname);
  return match ? match.to : '';
}

const ModuleBar = ({ pathname }: { pathname: string }) => {
  const active = activeModule(pathname);
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);
  return (
    <nav aria-label="Modules" className="flex min-w-0 gap-1 overflow-x-auto md:flex-col md:overflow-visible">
      {MODULES.map(({ to, label, Icon }) => (
        <Link
          key={to}
          to={to}
          title={label}
          ref={active === to ? activeRef : undefined}
          aria-current={active === to ? 'page' : undefined}
          className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-[var(--neu-radius-sm)] px-3 text-sm font-medium text-[var(--neu-on-nav)] transition-colors hover:bg-[color-mix(in_srgb,var(--neu-on-nav)_10%,transparent)] aria-[current=page]:bg-[var(--neu-nav-active)] aria-[current=page]:font-semibold aria-[current=page]:text-[var(--neu-on-nav-active)]"
        >
          <Icon size={18} aria-hidden className="shrink-0" />
          <span data-nav-label>{label}</span>
        </Link>
      ))}
    </nav>
  );
};

export default ModuleBar;
