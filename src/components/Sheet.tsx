"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/components/ui";

/**
 * Accessible modal: bottom sheet on phones, centred dialog on larger screens.
 * Uses the native <dialog> element (focus trapping and Escape key for free).
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-surface p-0 text-ink shadow-[var(--shadow-float)] backdrop:bg-ink/50 backdrop:backdrop-blur-[2px] open:flex open:flex-col open:animate-rise sm:m-auto sm:max-w-lg sm:rounded-3xl",
        className,
      )}
    >
      {open && (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="truncate text-lg font-bold">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className="-mr-2 inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-muted"
            >
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="border-t border-line bg-surface px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </>
      )}
    </dialog>
  );
}
