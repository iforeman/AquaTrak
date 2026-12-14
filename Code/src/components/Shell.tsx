import { Link, Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useRef } from 'react';
import ModuleBar from './ModuleBar';
import { ErrorBoundary } from './ErrorBoundary';
import TankSummaryRail, { TankPicker } from './TankSummaryRail';
import TankHeader from './TankHeader';
import TankTabs, { tankIdFromPath } from './TankTabs';
import HubBackLink from './HubBackLink';
import { APP_VERSION } from '../lib/version';
import StatusBar from './StatusBar';
import BreedingTankRail, { BreedingStatusBar } from './breeding/BreedingTankRail';
import DueTodayPrompt from './DueTodayPrompt';
import { useUIStore } from '../state/ui';
import { useTanks } from '../hooks/useTanks';
import { getDefaultTankId, startupTank } from '../lib/defaultTank';

export function showsTankPicker(pathname: string): boolean {
  return tankIdFromPath(pathname) !== null || /^\/$|^\/aquadex(\/|$)|^\/(tools\/help-me-choose|water\/tap)$/.test(pathname);
}

export function showsTankRail(pathname: string): boolean {
  return showsTankPicker(pathname) && !/^\/aquadex(\/|$)/.test(pathname);
}

export function showsStatusBar(pathname: string): boolean {
  return pathname !== "/breeding";
}
export function breedingProjectId(pathname: string): string | null {
  return /^\/breeding\/([^/]+)/.exec(pathname)?.[1] ?? null;
}

const Shell = () => {
  const location = useLocation();
  const projectId = breedingProjectId(location.pathname);
  const tankRail = showsTankRail(location.pathname);
  const rail = tankRail || !!projectId;
  const picker = showsTankPicker(location.pathname);
  const setSelectedTankId = useUIStore((s) => s.setSelectedTankId);
  const selectedTankId = useUIStore((s) => s.selectedTankId);
  const { data: tanks } = useTanks();

  const tankId = tankIdFromPath(location.pathname);
  useEffect(() => {
    if (tankId) setSelectedTankId(tankId);
  }, [tankId, setSelectedTankId]);

  const ranStartupRef = useRef(false);
  useEffect(() => {
    if (ranStartupRef.current || selectedTankId !== null) return;
    if (!tanks) return;
    ranStartupRef.current = true;
    (async () => {
      const picked = startupTank(tanks.map((t) => t.id), await getDefaultTankId());
      if (picked !== null) setSelectedTankId(picked);
    })();
  }, [tanks, selectedTankId, setSelectedTankId]);

  return (
    <>
      <div data-app-root className="grid h-screen grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] md:grid-cols-[14rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] bg-background">
        <aside data-app-nav data-print-hide className="flex min-h-0 min-w-0 flex-col gap-2 px-3 py-3 md:overflow-y-auto md:py-5">
          <Link to="/" aria-label="AquaTrak home" data-app-brand className="flex items-center gap-2 px-3 pb-1 text-lg font-bold md:pb-3 no-underline text-inherit">
            <span aria-hidden className="size-2.5 rounded-full bg-[var(--neu-nav-active)]" />
            AquaTrak
            <span className="neu-chip text-xs font-medium text-[var(--neu-text-muted)]" title="App version">{APP_VERSION}</span>
          </Link>
          <ModuleBar pathname={location.pathname} />
        </aside>

        <div className={`grid min-h-0 min-w-0 ${picker ? "grid-rows-[auto_minmax(0,1fr)]" : "grid-rows-[minmax(0,1fr)]"}`}>
          {picker && (
            <header data-app-header data-print-hide className={`flex flex-wrap items-center gap-3 px-4 py-2 md:px-6 ${rail ? "xl:hidden" : ""}`}>
              <div className="min-w-0 flex-1 sm:max-w-md">
                <TankPicker compact />
              </div>
            </header>
          )}
          <div className={`grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] ${rail ? "xl:grid-cols-[minmax(0,1fr)_15rem]" : ""} ${rail && picker ? "xl:row-span-2" : ""}`}>
            <main data-app-main className="min-h-0 min-w-0 overflow-y-auto px-4 py-3 md:px-6 relative">
              <div data-print-hide>
                <TankHeader pathname={location.pathname} />
                <TankTabs pathname={location.pathname} />
                <HubBackLink pathname={location.pathname} />
              </div>
              <Suspense fallback={<div>Loading...</div>}>
                <ErrorBoundary key={location.pathname}>
                  <Outlet />
                </ErrorBoundary>
              </Suspense>
            </main>
            {tankRail && (
              <div data-app-rail data-print-hide className="hidden min-h-0 overflow-y-auto xl:block">
                <TankSummaryRail />
              </div>
            )}
            {projectId && (
              <div data-print-hide className="hidden min-h-0 overflow-y-auto xl:block">
                <Suspense fallback={null}>
                  <BreedingTankRail projectId={projectId} />
                </Suspense>
              </div>
            )}
          </div>
        </div>

        {showsStatusBar(location.pathname) && (
          <div data-print-hide className="hidden md:col-span-2 md:block">
            {projectId ? (
              <Suspense fallback={null}>
                <BreedingStatusBar projectId={projectId} />
              </Suspense>
            ) : (
              <StatusBar />
            )}
          </div>
        )}
      </div>
      <DueTodayPrompt />
    </>
  );
};

export default Shell;
