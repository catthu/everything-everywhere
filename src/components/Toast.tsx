"use client";

export interface ToastData {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface Props {
  toast: ToastData | null;
  onDismiss: () => void;
}

export default function Toast({ toast, onDismiss }: Props) {
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed bottom-16 left-1/2 z-[70] -translate-x-1/2">
      <div className="animate-pop pointer-events-auto flex items-center gap-3 rounded-full border border-white/10 bg-slate-900/95 py-2 pl-4 pr-2 text-sm text-slate-100 shadow-2xl backdrop-blur">
        <span>{toast.message}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            onClick={() => {
              toast.onAction!();
              onDismiss();
            }}
            className="rounded-full bg-sky-500/90 px-3 py-1 text-xs font-semibold text-white transition hover:bg-sky-400"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          onClick={onDismiss}
          aria-label="Dismiss"
          className="rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
