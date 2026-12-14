import { X } from "lucide-react";
import { useToastStore } from "../store/toastStore";

export function ToastStack() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 left-5 lg:left-[236px] z-50 flex flex-col gap-2 max-w-[380px]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="rounded-card bg-ink text-canvas px-4 py-3 shadow-lift flex items-center justify-between gap-3 text-[13.5px]"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="p-0.5 rounded-chip opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}