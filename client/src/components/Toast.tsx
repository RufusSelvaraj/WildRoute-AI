import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

export interface ToastState {
  kind: 'ok' | 'error';
  text: string;
}

export function useToast() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<number>();
  const show = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    setToast({ text, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, show };
}

export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  const ok = toast.kind === 'ok';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-[2000] flex max-w-[92vw] -translate-x-1/2 animate-rise items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${
        ok ? 'bg-forest-800' : 'bg-red-700'
      }`}
    >
      {ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
      {toast.text}
    </div>
  );
}
