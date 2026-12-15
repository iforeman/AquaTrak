import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTanks } from '../hooks/useTanks';
import { getDefaultTankId, startupTank } from '../lib/defaultTank';
import { Dashboard } from './Dashboard';
import { MyTanks } from './MyTanks';

let startupChecked = false;

export function resetStartupForTests() {
  startupChecked = false;
}

export function Home() {
  const { data: tanks, isLoading } = useTanks();
  const navigate = useNavigate();
  const [, setDone] = useState(false);
  const hasTanks = !isLoading && !!tanks?.length;

  useEffect(() => {
    if (!hasTanks || startupChecked) return;
    let cancelled = false;
    const ids = tanks!.map((t) => t.id);
    getDefaultTankId().then((defaultId) => {
      if (cancelled) return;
      startupChecked = true;
      const id = startupTank(ids, defaultId);
      if (id !== null) navigate(`/tank/${id}`, { replace: true });
      else setDone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [hasTanks, tanks, navigate]);

  if (isLoading) return null;
  if (!tanks?.length) return <MyTanks />;
  if (!startupChecked) return null;
  return <Dashboard />;
}
