import { useCallback, useEffect, useRef, useState } from 'react';
import { Toast, type ToastMessage } from './components/Toast';
import { decodePlanFromHash, isSharedPlanHash } from './domain/shareCodec';
import type { Plan } from './domain/types';
import { HomePage } from './pages/HomePage';
import { PlanPage } from './pages/PlanPage';
import { SharedPlanPage } from './pages/SharedPlanPage';
import { applyThemeToDocument, useGarpenStore } from './store/useGarpenStore';

export function App() {
  const plans = useGarpenStore((s) => s.plans);
  const theme = useGarpenStore((s) => s.theme);
  const undoDeleteExpense = useGarpenStore((s) => s.undoDeleteExpense);
  const clearLastDeletedExpense = useGarpenStore((s) => s.clearLastDeletedExpense);
  const importSharedPlan = useGarpenStore((s) => s.importSharedPlan);

  const [hash, setHash] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : '',
  );
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, actionLabel?: string, onAction?: () => void, durationMs = 2600) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        text,
        actionLabel,
        onAction,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        clearLastDeletedExpense();
      }, durationMs);
    },
    [clearLastDeletedExpense],
  );

  // Listen to browser hash changes for shared read-only links
  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Follow OS theme changes when preference is 'system'
  useEffect(() => {
    applyThemeToDocument(theme);
    if (theme !== 'system' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyThemeToDocument('system');
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [theme]);

  const clearHashAndGoHome = () => {
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setHash('');
    setActivePlanId(null);
    setPreviewMode(false);
  };

  const handleImportSharedPlan = (sharedPlan: Plan) => {
    const newId = importSharedPlan(sharedPlan);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setHash('');
    setActivePlanId(newId);
    setPreviewMode(false);
    showToast('Copia guardada en tus planes');
  };

  const handleExpenseDeleted = (expenseTitle: string) => {
    showToast(
      `Se borró "${expenseTitle}"`,
      'Deshacer',
      () => {
        undoDeleteExpense();
        setToast(null);
      },
      4500,
    );
  };

  // Shared read-only link route (#v=...)
  if (isSharedPlanHash(hash)) {
    const decoded = decodePlanFromHash(hash);
    return (
      <>
        <SharedPlanPage
          plan={decoded.ok ? decoded.plan : null}
          error={decoded.ok ? null : decoded.error}
          onGoHome={clearHashAndGoHome}
          onImportCopy={handleImportSharedPlan}
          onNotify={(text) => showToast(text)}
        />
        <Toast toast={toast} />
      </>
    );
  }

  const activePlan = activePlanId
    ? plans.find((p) => p.id === activePlanId) ?? null
    : null;

  if (activePlan && previewMode) {
    return (
      <>
        <SharedPlanPage
          plan={activePlan}
          isPreview
          onExitPreview={() => setPreviewMode(false)}
          onGoHome={clearHashAndGoHome}
          onNotify={(text) => showToast(text)}
        />
        <Toast toast={toast} />
      </>
    );
  }

  if (activePlan) {
    return (
      <>
        <PlanPage
          plan={activePlan}
          onBack={() => {
            setActivePlanId(null);
            setPreviewMode(false);
          }}
          onOpenPreview={() => setPreviewMode(true)}
          onNotify={(text) => showToast(text)}
          onExpenseDeleted={handleExpenseDeleted}
        />
        <Toast toast={toast} />
      </>
    );
  }

  return (
    <>
      <HomePage onOpenPlan={(planId) => setActivePlanId(planId)} />
      <Toast toast={toast} />
    </>
  );
}
