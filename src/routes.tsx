import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { HomeScreen } from './features/home/HomeScreen';
import { usePendingSave } from './features/record/PendingSaveProvider';
import { GameRoute } from './features/shell/GameRoute';
import { LoadGate } from './features/shell/LoadGate';

export function AppRoutes() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { sheetRequested } = usePendingSave();

  // The record sheet lives on the home screen.
  useEffect(() => {
    if (sheetRequested && pathname !== '/') void navigate('/');
  }, [sheetRequested, pathname, navigate]);

  return (
    <Routes>
      <Route path="/" element={<LoadGate>{(state) => <HomeScreen state={state} />}</LoadGate>} />
      <Route path="/game/:id" element={<GameRoute />} />
      {/* Task 12 adds <Route path="/dad/*" element={<FatherRoutes />} /> here, before the catch-all. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
