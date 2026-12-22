import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle2, Info, X } from 'lucide-react';
import { HorizonItem } from '../types/gtd';
import { HORIZON_DEFINITIONS } from '../data/gtdData';
import { trackButtonClick } from '../services/analytics';

interface ConfirmHorizonCompleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  item: HorizonItem | null;
  activeChildrenCount?: number;
  activeProjectsCount?: number;
}

export const ConfirmHorizonCompleteModal: React.FC<ConfirmHorizonCompleteModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  item,
  activeChildrenCount = 0,
  activeProjectsCount = 0,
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

  if (!isOpen || !item) return null;

  const def = HORIZON_DEFINITIONS[item.level];
  const levelLabel = def?.shortName || `Horizon ${item.level}`;

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs overflow-y-auto overscroll-contain"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="bg-[#141414] rounded-2xl shadow-2xl border border-[#262626] w-full max-w-md max-h-[calc(100dvh-1.5rem)] my-auto overflow-y-auto text-gray-200 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-complete-horizon-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#262626] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-950/70 border border-emerald-800/50 flex items-center justify-center text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-complete-horizon-title" className="text-base font-bold text-white font-serif truncate">
                Complete {levelLabel}
              </h3>
              <span className="text-[10px] font-mono text-gray-400 block">
                H{item.level} • {def?.altitude || 'Horizon'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_horizon_close', 'confirm_complete_modal', {
                item_id: item.id,
                level: item.level,
              });
              onClose();
            }}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-xs text-gray-300 leading-relaxed">
            Are you sure you want to mark <strong className="text-white">&ldquo;{item.title}&rdquo;</strong> as done / achieved?
          </p>

          {(activeChildrenCount > 0 || activeProjectsCount > 0) && (
            <div className="p-3 bg-[#191919] border border-[#2a2a2a] rounded-xl flex items-start gap-2 text-[11px] text-gray-300">
              <Info className="w-4 h-4 text-[#C5A47E] shrink-0 mt-0.5" />
              <span>
                This {levelLabel.toLowerCase()} currently links to{' '}
                {activeChildrenCount > 0 && (
                  <>
                    <strong>{activeChildrenCount}</strong> active child horizon item{activeChildrenCount === 1 ? '' : 's'}
                  </>
                )}
                {activeChildrenCount > 0 && activeProjectsCount > 0 && ' and '}
                {activeProjectsCount > 0 && (
                  <>
                    <strong>{activeProjectsCount}</strong> active project{activeProjectsCount === 1 ? '' : 's'}
                  </>
                )}
                . Only this item will be marked achieved—linked sub-items and projects will remain active.
              </span>
            </div>
          )}

          <p className="text-[11px] text-gray-500">
            Achieved items are hidden from the Horizons view and can be restored later during your Weekly Review.
          </p>
        </div>

        <div className="p-4 border-t border-[#262626] bg-[#111111] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_horizon_cancel', 'confirm_complete_modal', {
                item_id: item.id,
                level: item.level,
              });
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold text-gray-400 hover:text-white hover:bg-[#1C1C1C] rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              trackButtonClick('confirm_complete_horizon_proceed', 'confirm_complete_modal', {
                item_id: item.id,
                level: item.level,
              });
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark Done</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
