import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { trackButtonClick } from '../services/analytics';

interface ConfirmProjectCompleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  projectTitle: string;
  remainingActionsCount?: number;
}

export const ConfirmProjectCompleteModal: React.FC<ConfirmProjectCompleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  projectTitle,
  remainingActionsCount = 0,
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
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-[#141414] rounded-2xl shadow-2xl border border-[#262626] w-full max-w-md max-h-[calc(100dvh-1.5rem)] my-auto overflow-y-auto text-gray-200 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-complete-project-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#262626] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-950/70 border border-emerald-800/50 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <h3 id="confirm-complete-project-title" className="text-base font-bold text-white font-serif">
              Complete Project
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_project_close', 'confirm_complete_modal', { title: projectTitle });
              onClose();
            }}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-300 leading-relaxed">
            Are you sure you want to mark <strong className="text-white">&ldquo;{projectTitle}&rdquo;</strong> as completed?
          </p>

          {remainingActionsCount > 0 ? (
            <div className="p-3 bg-emerald-950/30 border border-emerald-800/50 rounded-xl flex items-start gap-2 text-[11px] text-emerald-200">
              <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                This project has <strong>{remainingActionsCount}</strong> open child action{remainingActionsCount === 1 ? '' : 's'}. Completing this project will also mark {remainingActionsCount === 1 ? 'it' : 'all child action items'} as <strong>completed</strong>.
              </span>
            </div>
          ) : (
            <div className="p-3 bg-[#191919] border border-[#262626] rounded-xl flex items-start gap-2 text-[11px] text-gray-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                All child action items are already completed (any incomplete child actions are automatically marked completed on project completion).
              </span>
            </div>
          )}

          <p className="text-[11px] text-gray-500">
            Completed projects move out of your Active Projects list and can be reopened later if needed.
          </p>
        </div>

        <div className="p-4 border-t border-[#262626] bg-[#111111] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_project_cancel', 'confirm_complete_modal', { title: projectTitle });
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold text-gray-400 hover:text-white hover:bg-[#1C1C1C] rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_project_proceed', 'confirm_complete_modal', { title: projectTitle });
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Complete Project</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
