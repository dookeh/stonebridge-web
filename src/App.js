import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import Home from './pages/Home';
import Rules from './pages/Rules';
import Lore from './pages/Lore';
import Harrow from './pages/Harrow'; 
import Dockside from './pages/Dockside';
import CircuitRunners from './pages/CircuitRunners';
// Unlisted page, only reachable by its URL. The path is set by REACT_APP_TESTPLANS_PATH
// (Vercel env var / .env.local), never in this public repo. No path set = no page.
const TestPlans = lazy(() => import(/* webpackChunkName: "page2" */ './pages/TestPlans'));
const TEST_PLANS_PATH = process.env.REACT_APP_TESTPLANS_PATH;

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        {/* Main Pages */}
        <Route path="/" element={<Home />} />
        <Route path="/rules" element={<Rules />} />
        <Route path="/lore" element={<Lore />} />
        {TEST_PLANS_PATH && <Route path={TEST_PLANS_PATH} element={<Suspense fallback={null}><TestPlans /></Suspense>} />}

        {/* Individual Faction Dossiers */}
        <Route path="/factions/harrow" element={<Harrow />} />
        <Route path="/factions/dockside" element={<Dockside />} />
        <Route path="/factions/circuit-runners" element={<CircuitRunners />} />
        
        {/* 
          As you create Dockside.jsx and CircuitRunners.jsx, 
          add their routes here similarly:
          <Route path="/factions/dockside" element={<Dockside />} />
        */}
      </Routes>
    </Router>
  );
}

export default App;