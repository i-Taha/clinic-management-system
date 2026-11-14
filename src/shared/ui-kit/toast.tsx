import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';

export type ToastKind = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ToastApi {
  Show(message: string, kind?: ToastKind): void;
}

/** Use with `useContext(ToastContext)` in any component below <ToastProvider>. */
export const ToastContext = createContext<ToastApi>({ Show: () => undefined });

const TOAST_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const Show = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, kind, message }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), TOAST_MS);
  }, []);

  const api = useMemo<ToastApi>(() => ({ Show }), [Show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="cms-toast-region" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`cms-toast cms-toast--${item.kind}`}>
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
