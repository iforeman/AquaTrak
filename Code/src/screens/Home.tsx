import { Navigate } from 'react-router-dom';
import { useTanks } from '../hooks/useTanks';
import { useUIStore } from '../state/ui';
import { MyTanks } from './MyTanks';

export function Home() {
  const { data: tanks, isLoading } = useTanks();
  const selectedTankId = useUIStore((s) => s.selectedTankId);

  if (isLoading) return null;
  if (!tanks?.length) return <MyTanks />;

  const id = tanks.some((t) => t.id === selectedTankId) ? selectedTankId : tanks[0]!.id;
  return <Navigate replace to={`/tank/${id}`} />;
}
