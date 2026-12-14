import { Navigate, Route, Routes } from 'react-router';
import { HomeScreen } from './features/home/HomeScreen';
import { GameRoute } from './features/shell/GameRoute';
import { LoadGate } from './features/shell/LoadGate';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LoadGate>{(state) => <HomeScreen state={state} />}</LoadGate>} />
      <Route path="/game/:id" element={<GameRoute />} />
      {/* Task 12 adds <Route path="/dad/*" element={<FatherRoutes />} /> here, before the catch-all. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
