import { type ReactNode, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { useQuizGate } from '../quiz/QuizProvider';
import { LoadGate } from '../shell/LoadGate';
import { FatherMenu } from './FatherMenu';
import { useFather } from './FatherProvider';
import { ChangePinScreen } from './screens/ChangePinScreen';
import { GoalScreen } from './screens/GoalScreen';
import { PointsScreen } from './screens/PointsScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { RulesScreen } from './screens/RulesScreen';

/** Everything under /dad. */
export function FatherRoutes() {
  // A quiz that became due here, or before, waits for "Start" when he leaves: Kaya may not be looking yet.
  const { straight, setStraight } = useQuizGate();
  useEffect(() => {
    if (straight) setStraight(false);
  }, [straight, setStraight]);

  return (
    <LoadGate>
      {(state) => (
        <PinGate>
          <Routes>
            <Route index element={<FatherMenu state={state} />} />
            <Route path="goal" element={<GoalScreen state={state} />} />
            <Route path="points" element={<PointsScreen balance={state.balance} />} />
            <Route path="rules" element={<RulesScreen activityTypes={state.activityTypes} />} />
            <Route path="history" element={<HistoryScreen activityTypes={state.activityTypes} />} />
            <Route path="pin" element={<ChangePinScreen />} />
            <Route path="*" element={<Navigate to="/dad" replace />} />
          </Routes>
        </PinGate>
      )}
    </LoadGate>
  );
}

/** Asks for the PIN when /dad is opened without a session. Once father mode ends here, the way leads Home. */
function PinGate({ children }: { children: ReactNode }) {
  const { active } = useFather();
  const [entered, setEntered] = useState(active);
  if (active && !entered) setEntered(true);

  if (active) return <>{children}</>;
  return entered ? <Navigate to="/" replace /> : <AskPin />;
}

function AskPin() {
  const { requirePin, cancelPin } = useFather();
  const navigate = useNavigate();

  useEffect(() => {
    let here = true;
    requirePin().catch(() => {
      if (here) void navigate('/', { replace: true });
    });
    return () => {
      here = false;
      // Left with the browser's Back: the question goes with the page. After a right PIN there is nothing to cancel.
      cancelPin();
    };
  }, [requirePin, cancelPin, navigate]);

  return null;
}
