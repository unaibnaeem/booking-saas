"use client";

import { useEffect, useId, useRef } from "react";

import { ButtonSpinner } from "@/components/ui/button-spinner";

type ConfirmationModalProps = {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  variant?: "danger" | "primary";
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmationModal({
  isOpen,
  title,
  description,
  confirmLabel,
  pendingLabel = "Processing...",
  cancelLabel = "Go back",
  isLoading = false,
  variant = "danger",
  onConfirm,
  onClose,
}: ConfirmationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const isDanger = variant === "danger";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();

        if (!isLoading) {
          onClose();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoading) {
          onClose();
        }
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md border-0 bg-transparent p-0 text-left shadow-none backdrop:bg-black/50"
    >
      <div className="border-border bg-surface rounded-2xl border p-6 shadow-xl sm:p-7">
        <div
          className={`flex size-11 items-center justify-center rounded-xl text-xl font-semibold ${
            isDanger
              ? "bg-danger/10 text-danger"
              : "bg-accent-soft text-primary"
          }`}
        >
          <span aria-hidden="true">{isDanger ? "!" : "?"}</span>
        </div>

        <h2 id={titleId} className="text-foreground mt-5 text-lg font-semibold">
          {title}
        </h2>

        <p
          id={descriptionId}
          className="text-muted-foreground mt-2 text-sm leading-6"
        >
          {description}
        </p>

        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="border-border bg-surface text-foreground hover:bg-surface-muted h-11 cursor-pointer rounded-lg border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`h-11 cursor-pointer rounded-lg px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isDanger
                ? "bg-danger hover:bg-danger/90 text-white"
                : "bg-primary text-primary-foreground hover:bg-primary-hover"
            }`}
          >
            {isLoading ? <ButtonSpinner label={pendingLabel} /> : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
