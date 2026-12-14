import { Suspense, useEffect, useState, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Shell from './components/Shell';
import { MyTanks } from './screens/MyTanks';
import { Home } from './screens/Home';
import { TankDashboard } from './screens/TankDashboard';
import CareScreen from './screens/Care';
import WaterTest from './screens/WaterTest';
import CycleCoach from './screens/CycleCoach';
import TapWater from './screens/TapWater';
import { StripKits } from './screens/StripKits';
import Diagnose from './screens/Diagnose';
import TankSize from './screens/TankSize';
import CompatChecker from './screens/CompatChecker';
import Fertiliser from './screens/Fertiliser';
import Calculators from './screens/Calculators';
import HelpMeChoose from './screens/HelpMeChoose';
import Stock from './screens/Stock';
import TankPlants from './screens/TankPlants';
import Settings from './screens/Settings';
import EditTank from './screens/EditTank';
import { Equipment } from './screens/Equipment';
import Storeroom from './screens/Storeroom';
import { Aquascape } from './screens/Aquascape';
import { Supplies } from './screens/Supplies';
import Aquadex from './screens/Aquadex';
import Suppliers from './screens/Suppliers';
const Breeding = lazy(() => import('./screens/Breeding')); // 35-build-01
const BreedingProject = lazy(() => import('./components/breeding/ProjectDetailView')); // 35-build-01
const ProjectReport = lazy(() => import('./components/breeding/ProjectReport')); // 36-breed-01
const Customers =lazy(() => import('./screens/Customers')); // 35-build-01
const Invoices = lazy(() => import('./screens/Invoices')); // 35-build-01
const FinanceOverview = lazy(() => import('./screens/FinanceOverview')); // 35-build-01
const FinanceReports = lazy(() => import('./screens/FinanceReports')); // 35-build-01
const SpendingImport = lazy(() => import('./screens/SpendingImport')); // 39-help-01
const FinanceRules = lazy(() => import('./screens/FinanceRules')); // 39-help-01
const Budgets = lazy(() => import('./screens/Budgets')); // 39-help-01
const InvoiceMaker = lazy(() => import('./screens/InvoiceMaker')); // 39-help-01
const FinanceProfile = lazy(() => import('./screens/FinanceProfile')); // 39-help-01
import Budget from './screens/Budget';
import { Sos } from './screens/Sos';
import { Algae } from './screens/Algae';
import { FixMyTank } from './screens/FixMyTank';
import { TankScanReview } from './screens/TankScanReview';
import { AiConsentHost } from './components/AiConsent';
import { ConfirmHost } from './components/ConfirmHost';
import Welcome from './components/Welcome';
import { notifyDueTasks } from './lib/notifications';
import { ensureSpeciesImages } from './lib/speciesImages';
import { loadDateFormat, setDateFormat } from './lib/money';
import './index.css';

const Logbook = lazy(() => import('./screens/Logbook'));
const TankStatistics = lazy(() => import('./components/TankStatistics'));
const TankReport = lazy(() => import('./screens/TankReport'));
const Tutorial = lazy(() => import('./screens/Tutorial'));
const HelpMap = lazy(() => import('./screens/HelpMap'));
const ToolsHub = lazy(() => import('./screens/ToolsHub')); // 34-ui-01
const FinancesHub = lazy(() => import('./screens/FinancesHub')); // 34-ui-01

const App = () => {
  useEffect(() => {
    try {
      const saved = localStorage.getItem('settings');
      if (saved) {
        const settings = JSON.parse(saved);
        if (settings?.notifyOnDueTasks) {
          void notifyDueTasks();
        }
      }
    } catch (error) {
      console.error('Error checking notifications on load:', error);
    }
  }, []);

  useEffect(() => {
    void ensureSpeciesImages().catch((error) =>
      console.error('Error installing species images:', error),
    );
  }, []);

  const [, setDateFormatLoaded] = useState(false);
  useEffect(() => {
    void loadDateFormat()
      .then((f) => {
        setDateFormat(f);
        setDateFormatLoaded(true);
      })
      .catch((error) => console.error('Error loading date format:', error));
  }, []);

  return (
    <Router>
      <Suspense fallback={<div>Loading...</div>}>
        <div className="h-screen">
          <Routes>
            <Route path="/" element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="/tanks" element={<MyTanks />} />
              <Route path="/tank/:id" element={<TankDashboard />} />
              <Route path="/tank/:id/edit" element={<EditTank />} />
              <Route path="/tank/:id/equipment" element={<Equipment />} />
              <Route path="/equipment" element={<Equipment scope="all" />} />
              <Route path="/tank/:id/storeroom" element={<Storeroom />} />
              <Route path="/tank/:id/scape" element={<Aquascape />} />
              <Route path="/tank/:id/pantry" element={<Supplies />} />
              <Route path="/tank/:id/plants" element={<TankPlants />} />
              <Route path="/tank/scan" element={<TankScanReview />} />
              <Route path="/tank/:id/log" element={<Logbook />} />
              <Route path="/tank/:id/stats" element={<TankStatistics />} />
              <Route path="/tank/:id/report" element={<TankReport />} />
              <Route path="/tank/:id/test" element={<WaterTest />} />
              <Route path="/tank/:id/cycle" element={<CycleCoach />} />
              <Route path="/tank/:id/fix" element={<FixMyTank />} />
              <Route path="/tank/:id/fertiliser" element={<Fertiliser />} />
              <Route path="/stock/:id" element={<Stock />} />
              <Route path="/care/:id" element={<CareScreen />} />
              <Route path="/diagnose" element={<Diagnose />} />
              <Route path="/tools/tank-size" element={<TankSize />} />
              <Route path="/tools/compat" element={<CompatChecker />} />
              <Route path="/tools/fertiliser" element={<Fertiliser />} />
              <Route path="/tools/calculators" element={<Calculators />} />
              <Route path="/sos/:kind" element={<Sos />} />
              <Route path="/tools" element={<ToolsHub />} />
              <Route path="/finances" element={<FinancesHub />} />
              <Route path="/breeding" element={<Breeding />} />
              <Route path="/breeding/:id" element={<BreedingProject />} />
              <Route path="/breeding/:id/reports/:kind" element={<ProjectReport />} />
              <Route path="/finances/overview" element={<FinanceOverview />} />
              <Route path="/finances/reports" element={<FinanceReports />} />
              <Route path="/finances/import" element={<SpendingImport />} />
              <Route path="/finances/rules" element={<FinanceRules />} />
              <Route path="/finances/budgets" element={<Budgets />} />
              <Route path="/finances/invoices/new" element={<InvoiceMaker />} />
              <Route path="/finances/invoices/:id" element={<InvoiceMaker />} />
              <Route path="/finances/profile" element={<FinanceProfile />} />
              <Route path="/algae" element={<Algae />} />
              <Route path="/tools/help-me-choose" element={<HelpMeChoose />} />
              <Route path="/water/tap" element={<TapWater />} />
              <Route path="/water/kits" element={<StripKits />} />
              <Route path="/aquadex" element={<Aquadex />} />
              <Route path="/aquadex/:slug" element={<Aquadex />} />
              <Route path="/fish" element={<Navigate to="/aquadex?kingdom=fish" replace />} />
              <Route path="/plants" element={<Navigate to="/aquadex?kingdom=plant" replace />} />
              <Route path="/invertebrates" element={<Navigate to="/aquadex?kingdom=invertebrate" replace />} />
              <Route path="/budget" element={<Budget />} />
              <Route path="/suppliers" element={<Suppliers />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/invoices" element={<Invoices />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/help" element={<Tutorial />} />
              <Route path="/help/map" element={<HelpMap />} />
              <Route path="/help/:chapter" element={<Tutorial />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          <AiConsentHost />
          <ConfirmHost />
          <Welcome />
        </div>
      </Suspense>
    </Router>
  );
};

export default App;