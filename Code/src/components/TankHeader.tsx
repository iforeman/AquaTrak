import { Link } from 'react-router-dom';
import { Pencil, ArrowRight, Printer } from 'lucide-react';
import { useTanks } from '../hooks/useTanks';
import { useUnits } from '../hooks/useUnits';
import { tankSizeLabel } from '../screens/MyTanks';
import { tankIdFromPath } from './TankTabs';
import { PageHeader } from './ui/page';

const ACTION = 'neu-btn h-9 px-3 text-sm';

export function TankHeaderView({
  name,
  meta,
  editTo,
}: {
  name: string;
  meta: string;
  editTo: string | null;
}) {
  return (
    <header className="mb-1">
      <PageHeader
        title={`Aquarium — ${name}`}
        badges={<span className="neu-chip text-[var(--neu-text-muted)]">{meta}</span>}
        actions={
          editTo && (
            <>
              <Link to={editTo} className={ACTION}>
                <Pencil size={16} aria-hidden />
                Edit
              </Link>
              <Link to={editTo.replace(/\/edit$/, '/report')} className={ACTION}>
                <Printer size={16} aria-hidden />
                Report
              </Link>
              <Link to="/tanks" className={ACTION}>
                <ArrowRight size={16} aria-hidden />
                All aquariums
              </Link>
            </>
          )
        }
      />
    </header>
  );
}

export default function TankHeader({ pathname }: { pathname: string }) {
  const { data: tanks } = useTanks();
  const { volume } = useUnits();

  const id = tankIdFromPath(pathname);
  if (!id || pathname.endsWith('/edit')) return null;

  if (!tanks) return null;
  const tank = tanks.find((t) => t.id === id);
  if (!tank) return null;

  const type = tank.is_quarantine
    ? 'Quarantine'
    : tank.is_breeding
      ? 'Breeding'
      : 'Display';
  const meta = `${type} · ${tankSizeLabel(tank, volume)}`;

  return <TankHeaderView name={tank.name} meta={meta} editTo={`/tank/${id}/edit`} />;
}
