import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { HomeScreen } from './features/home/HomeScreen';
import { useFather } from './features/father/FatherProvider';
import { FatherRoutes } from './features/father/FatherRoutes';
import { usePendingSave } from './features/record/PendingSaveProvider';
import { GameRoute } from './features/shell/GameRoute';
import { LoadGate } from './features/shell/LoadGate';

export function AppRoutes() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { sheetRequested } = usePendingSave();
  const { active, asking, requirePin } = useFather();

  const openFatherMode = () => {
    const open = () => void navigate('/dad');
    if (active) open();
    // Cancelled: she stays on Home.
    else requirePin().then(open, () => {});
  };

  // The record sheet lives on the home screen.
  useEffect(() => {
    if (sheetRequested && pathname !== '/') void navigate('/');
  }, [sheetRequested, pathname, navigate]);

  return (
    <Routes>
      <Route path="/" element={<LoadGate>{(state) => <HomeScreen state={state} onDad={openFatherMode} dadAsking={asking} />}</LoadGate>} />
      <Route path="/game/:id" element={<GameRoute />} />
      <Route path="/dad/*" element={<FatherRoutes />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
