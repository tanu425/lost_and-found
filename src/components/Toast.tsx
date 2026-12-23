import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 w-[calc(100%-24px)] max-w-md pointer-events-none"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-[#256F51] shrink-0" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="w-5 h-5 text-[#B42318] shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-[#4A6B8A] shrink-0" />
          );

        const borderClass =
          toast.tone === 'success'
            ? 'border-[#256F51]/20'
            : toast.tone === 'error'
              ? 'border-[#B42318]/25'
              : 'border-[#4A6B8A]/20';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto glass-modal animate-modal-in flex items-center gap-3 rounded-2xl border ${borderClass} px-4 py-3 shadow-[var(--shadow-float)] text-sm text-[#1E293B]`}
          >
            {icon}
            <p className="flex-1 min-w-0 font-medium leading-snug break-words">{toast.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[36px] min-h-[36px] -mr-2 flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#1E293B] hover:bg-black/5 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
