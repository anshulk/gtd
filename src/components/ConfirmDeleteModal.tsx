import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { trackButtonClick } from '../services/analytics';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Delete Permanently',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs overflow-y-auto overscroll-contain"
      onClick={onClose}
    >
      <div
        className="bg-[#141414] rounded-2xl shadow-2xl border border-[#262626] w-full max-w-md max-h-[calc(100dvh-1.5rem)] my-auto overflow-y-auto text-gray-200 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-950/70 border border-rose-800/50 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-white font-serif">{title}</h3>
          </div>
          <button
            onClick={() => {
              trackButtonClick('confirm_delete_close', 'confirm_delete_modal', { title });
              onClose();
            }}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-300 leading-relaxed">{message}</p>
          <p className="text-[11px] text-gray-500">
            This action cannot be undone. It will also be removed from your synced Google Sheet.
          </p>
        </div>

        <div className="p-4 border-t border-[#262626] bg-[#111111] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_delete_cancel', 'confirm_delete_modal', { title });
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold text-gray-400 hover:text-white hover:bg-[#1C1C1C] rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_delete_proceed', 'confirm_delete_modal', { title });
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 active:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
