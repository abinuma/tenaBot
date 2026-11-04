import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider.');
  return context;
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [visible, setVisible] = useState(false);

  const showSuccess = useCallback(message => {
    setVisible(false);
    setToast({ id: Date.now() + Math.random(), message });
    window.requestAnimationFrame(() => setVisible(true));
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const hideTimer = window.setTimeout(() => setVisible(false), 2800);
    const clearTimer = window.setTimeout(() => setToast(null), 3150);
    return () => {
      window.clearTimeout(hideTimer);
      window.clearTimeout(clearTimer);
    };
  }, [toast]);

  return (
    <ToastContext.Provider value={{ showSuccess }}>
      {children}
      {toast && (
        <div
          className={`toast-surface fixed left-1/2 top-4 z-[100] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition-all duration-300 ease-out ${visible ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'}`}
          style={{ boxShadow: '0 2px 10px rgba(15, 23, 42, 0.12)' }}
          role="status"
          aria-live="polite"
        >
          <img
            key={toast.id}
            className="h-[18px] w-[18px] shrink-0"
            src={`/circle-check-solid-full.svg?toast=${toast.id}`}
            alt=""
            aria-hidden="true"
          />
          <span className="truncate">{toast.message}</span>
          <button
            className="toast-dismiss ml-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            type="button"
            aria-label="Dismiss notification"
            onClick={() => {
              setVisible(false);
              window.setTimeout(() => setToast(null), 300);
            }}
          >
            ×
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
