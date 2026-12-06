import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { InfoTip } from './ui/infoTip';
import { FluidContainer, PageHeader } from './ui/page';

export type HubTool = {
  to: string;
  label: string;
  Icon: LucideIcon;
  subtitle: string;
  description: string;
  iconClass?: string;
};

export default function HubPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro?: string;
  sections: { title: string; tools: HubTool[] }[];
}) {
  return (
    <FluidContainer className="space-y-0">
      <PageHeader title={title} info={intro} />
      {sections.map((s) => (
        <section key={s.title} className="mt-3">
          <h2 className="mb-2 text-lg font-bold text-[var(--neu-text)]">{s.title}</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {s.tools.map(({ to, label, Icon, subtitle, description, iconClass }) => (
              <div
                key={to}
                className="neu-raised relative flex items-start gap-3 rounded-[12px] border border-[var(--neu-border)] p-3 transition-colors hover:border-[var(--neu-accent)]"
              >
                <Link
                  to={to}
                  className="min-w-0 flex-1 rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--neu-accent-ink)]"
                >
                  <span className="flex items-center gap-3">
                    <Icon size={22} aria-hidden className={iconClass ?? 'text-[var(--neu-accent-ink)]'} />
                    <span className="min-w-0">
                      <span className="block font-bold text-[var(--neu-text)]">{label}</span>{' '}
                      <span title={subtitle} className="block truncate font-medium text-[var(--neu-text-muted)]">{subtitle}</span>
                    </span>
                  </span>
                </Link>
                <InfoTip label={`About ${label}:`} text={description} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </FluidContainer>
  );
}
