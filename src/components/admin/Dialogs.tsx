"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 p-4"
    >
      <div className="w-full max-w-md rounded-[8px] border border-outline-variant bg-surface-lowest p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="confirm-dialog-title"
            className="font-display text-[17px] font-semibold text-primary-container"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-on-surface-variant hover:text-primary-container cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[14px] text-on-surface-variant leading-relaxed">
          {description}
        </p>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
          <Button variant="outline" size="sm" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Working..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface AdminModalProps {
  open: boolean;
  title: string;
  description?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function AdminModal({
  open,
  title,
  description,
  maxWidthClass = "max-w-2xl",
  onClose,
  children,
}: AdminModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-primary/40 p-4 sm:py-10"
    >
      <div
        className={`w-full ${maxWidthClass} rounded-[8px] border border-outline-variant bg-surface-lowest`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-outline-variant px-5 py-4">
          <div className="space-y-0.5">
            <h2
              id="admin-modal-title"
              className="font-display text-[18px] font-semibold text-primary-container"
            >
              {title}
            </h2>
            {description ? (
              <p className="text-[13px] text-on-surface-variant">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-[4px] p-1 text-on-surface-variant hover:bg-surface-low hover:text-primary-container cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
