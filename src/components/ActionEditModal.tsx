import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CheckCircle2,
  Trash2,
  Calendar,
  Clock,
  Briefcase,
  Zap,
  Tag,
  AlertCircle,
  FileText,
  RotateCcw,
  Flame,
  UserCheck,
  Sparkles,
  Inbox,
  Hourglass,
  Layers,
  Minus,
  Plus
} from 'lucide-react';
import {
  GTDAction,
  ActionType,
  RecurrencePeriod,
} from '../types/gtd';
import { useGTD } from '../context/GTDContext';
import {
  countDateOccurrences,
  formatDateKey,
  formatRecurrenceLabel,
  getActionStreakInfo,
  parseDateKey,
} from '../utils/streakUtils';
import { TagInput } from './TagInput';
import { trackButtonClick, trackActionEvent } from '../services/analytics';

interface ActionEditModalProps {
  action: GTDAction | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ActionEditModal: React.FC<ActionEditModalProps> = ({
  action,
  isOpen,
  onClose,
}) => {
  const {
    actions = [],
    projects = [],
    allTags = [],
    updateAction,
    deleteAction,
    logRecurringCompletion,
  } = useGTD();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<ActionType>('action');
  const [tags, setTags] = useState<string[]>([]);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [projectId, setProjectId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [delegatedTo, setDelegatedTo] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [completed, setCompleted] = useState(false);

  // Recurrence settings
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceCount, setRecurrenceCount] = useState(3);
  const [recurrencePeriod, setRecurrencePeriod] = useState<RecurrencePeriod>('week');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (action) {
      setTitle(action.title || '');
      setType(action.type || 'action');
      
      if (action.tags && Array.isArray(action.tags)) {
        setTags(action.tags);
      } else {
        const legacy: string[] = [];
        if (action.context) legacy.push(action.context);
        if (action.energy) legacy.push(`${action.energy}-energy`);
        if (action.timeEstimate) legacy.push(action.timeEstimate);
        setTags(legacy);
      }

      setPriority(action.priority || 'medium');
      setProjectId(action.projectId || '');
      setDueDate(action.dueDate || '');
      setScheduledDate(action.scheduledDate || '');
      setDelegatedTo(action.delegatedTo || '');
      setFollowUpDate(action.followUpDate || '');
      setNotes(action.notes || '');
      setCompleted(Boolean(action.completed));

      setIsRecurring(Boolean(action.isRecurring));
      if (action.recurrence) {
        setRecurrenceCount(action.recurrence.targetCount || 3);
        setRecurrencePeriod(action.recurrence.period || 'week');
      } else {
        setRecurrenceCount(3);
        setRecurrencePeriod('week');
      }
      setShowAllHistory(false);
      setShowDeleteConfirm(false);
    }
  }, [action, isOpen]);

  if (!isOpen || !action) return null;

  const liveAction = actions.find((a) => a.id === action.id) || action;
  const streakInfo = getActionStreakInfo(liveAction);
  const isLiveMultiDaily = Boolean(
    liveAction.isRecurring &&
      liveAction.recurrence?.period === 'day' &&
      (liveAction.recurrence?.targetCount || 1) > 1
  );
  const rawHistory: string[] = [...(liveAction.completionHistory || [])].sort((a, b) =>
    b.localeCompare(a)
  );
  const historyDateCounts = countDateOccurrences(rawHistory);
  const sortedHistory: string[] = Array.from(new Set<string>(rawHistory));
  const totalHistoryCount = isLiveMultiDaily ? rawHistory.length : sortedHistory.length;
  const todayKey = formatDateKey(new Date());
  const currentYear = new Date().getFullYear();

  const getDaysAgo = (dateStr: string): number => {
    const target = parseDateKey(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    return Math.round((today.getTime() - target.getTime()) / 86400000);
  };

  const formatHistoryChipDate = (dateStr: string): string => {
    const d = parseDateKey(dateStr);
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      ...(d.getFullYear() !== currentYear ? { year: 'numeric' } : {}),
    });
  };

  const formatLastCompleted = (): { label: string; detail?: string } => {
    const latestHistoryKey = sortedHistory[0];
    let isoDateKey: string | undefined;
    let isoTimeText: string | undefined;

    if (liveAction.completedAt) {
      const parsedIso = new Date(liveAction.completedAt);
      if (!Number.isNaN(parsedIso.getTime())) {
        isoDateKey = formatDateKey(parsedIso);
        isoTimeText = parsedIso.toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        });
      }
    }

    const effectiveKey =
      latestHistoryKey && isoDateKey
        ? latestHistoryKey >= isoDateKey
          ? latestHistoryKey
          : isoDateKey
        : latestHistoryKey || isoDateKey;

    if (!effectiveKey) {
      return { label: 'Never' };
    }

    const daysAgo = getDaysAgo(effectiveKey);
    const parsed = parseDateKey(effectiveKey);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateFormatted = parsed.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    let relLabel: string;
    if (isRecurring && recurrencePeriod === 'month') {
      const monthsAgo =
        (today.getFullYear() - parsed.getFullYear()) * 12 +
        (today.getMonth() - parsed.getMonth());
      relLabel =
        monthsAgo <= 0
          ? 'This month'
          : monthsAgo === 1
          ? 'Last month'
          : `${monthsAgo} months ago`;
    } else if (isRecurring && recurrencePeriod === 'week') {
      const startOfWeek = (d: Date) => {
        const copy = new Date(d);
        copy.setHours(0, 0, 0, 0);
        const distanceToMonday = (copy.getDay() + 6) % 7;
        copy.setDate(copy.getDate() - distanceToMonday);
        return copy;
      };
      const weeksAgo = Math.round(
        (startOfWeek(today).getTime() - startOfWeek(parsed).getTime()) / (7 * 86400000)
      );
      relLabel =
        weeksAgo <= 0
          ? 'This week'
          : weeksAgo === 1
          ? 'Last week'
          : `${weeksAgo} weeks ago`;
    } else {
      relLabel =
        daysAgo === 0
          ? 'Today'
          : daysAgo === 1
          ? 'Yesterday'
          : daysAgo > 1 && daysAgo < 30
          ? `${daysAgo} days ago`
          : dateFormatted;
    }

    const showTime = Boolean(isoTimeText && isoDateKey === effectiveKey);
    const detail =
      relLabel === dateFormatted
        ? showTime
          ? isoTimeText
          : undefined
        : showTime
        ? `${dateFormatted} at ${isoTimeText}`
        : dateFormatted;

    return { label: relLabel, detail };
  };

  const lastCompletedInfo = formatLastCompleted();
  const visibleHistory = showAllHistory ? sortedHistory : sortedHistory.slice(0, 14);

  const handleSubmit = (e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) return;

    trackButtonClick('action_edit_save', 'action_edit_modal', {
      action_id: action.id,
      type,
      priority,
      isRecurring,
    });
    trackActionEvent('edit', {
      id: action.id,
      title: title.trim(),
      type,
    });

    updateAction(action.id, {
      title: title.trim(),
      type,
      tags,
      priority,
      projectId: projectId || undefined,
      dueDate: dueDate || undefined,
      scheduledDate: scheduledDate || undefined,
      delegatedTo: type === 'waiting-for' ? (delegatedTo.trim() || undefined) : undefined,
      followUpDate: type === 'waiting-for' ? (followUpDate || undefined) : undefined,
      notes: notes.trim() || undefined,
      completed: isRecurring && liveAction.isRecurring ? liveAction.completed : completed,
      isRecurring,
      recurrence: isRecurring
        ? {
            targetCount: recurrenceCount,
            period: recurrencePeriod,
            label: formatRecurrenceLabel(recurrenceCount, recurrencePeriod),
          }
        : undefined,
    });
    onClose();
  };

  const handleDelete = () => {
    trackButtonClick('action_edit_delete_confirm', 'action_edit_modal', { action_id: action.id });
    trackActionEvent('delete', { id: action.id, title: action.title });
    deleteAction(action.id);
    onClose();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xs overflow-y-auto overscroll-contain animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-[#141414] rounded-2xl shadow-2xl border border-[#282828] w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] my-auto flex flex-col overflow-hidden text-gray-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-[#242424] bg-[#161616] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-[#C5A47E]/10 text-[#C5A47E] border border-[#C5A47E]/20 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-white font-serif tracking-tight truncate">
                Edit Action
              </h2>
              <p className="text-xs text-gray-400">
                Update action parameters, context, timing, project link, or recurrence
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              trackButtonClick('action_edit_close', 'action_edit_modal', { action_id: action.id });
              onClose();
            }}
            className="p-2 text-gray-400 hover:text-white hover:bg-[#202020] rounded-xl transition-colors cursor-pointer shrink-0"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          
          {/* Action Title Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center justify-between">
              <span>Action Title / Task *</span>
              <span className="text-[11px] text-gray-500 font-normal">Physical Next Step</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Call Marcus to review draft specifications"
              className="w-full px-3.5 py-2.5 text-sm bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-white placeholder-gray-500 focus:outline-hidden focus:border-[#C5A47E] focus:ring-1 focus:ring-[#C5A47E]"
              autoFocus
            />
          </div>

          {/* Action Type Tabs */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
              List Category / Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: 'action' as ActionType, label: 'Next Action', icon: CheckCircle2 },
                { value: 'inbox' as ActionType, label: 'Inbox Item', icon: Inbox },
                { value: 'waiting-for' as ActionType, label: 'Waiting For', icon: Hourglass },
                { value: 'someday-maybe' as ActionType, label: 'Someday / Maybe', icon: Sparkles },
              ].map((tab) => {
                const Icon = tab.icon;
                const isSelected = type === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => {
                      trackButtonClick('action_edit_select_type', 'action_edit_modal', { type: tab.value });
                      setType(tab.value);
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#C5A47E] text-black border-[#C5A47E] font-bold shadow-xs'
                        : 'bg-[#181818] text-gray-400 hover:text-gray-200 border-[#262626] hover:bg-[#202020]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Project & Optional Tags */}
          <div className="space-y-4">
            {/* Associated Project */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#C5A47E]" />
                <span>Associated Project</span>
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-200 focus:outline-hidden focus:border-[#C5A47E]"
              >
                <option value="">No Project (Standalone Action)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    📁 {p.title} ({p.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Multi-Tag Input */}
            <TagInput
              tags={tags}
              onChange={setTags}
              suggestedTags={allTags}
              label="Action Tags (Optional)"
              placeholder="Add tag (e.g. @computer, urgent, deep-work)..."
              helpText="Optional: Add multiple tags to organize your actions by context, tool, energy, or topic."
            />
          </div>

          {/* Priority & Due Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Priority */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                Priority
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'low' as const, label: 'Low' },
                  { value: 'medium' as const, label: 'Medium' },
                  { value: 'high' as const, label: 'High' },
                ].map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      trackButtonClick('action_edit_select_priority', 'action_edit_modal', { priority: p.value });
                      setPriority(p.value);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      priority === p.value
                        ? 'bg-[#222222] border-[#C5A47E] text-white shadow-xs'
                        : 'bg-[#181818] border-[#262626] text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hard Due Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center justify-between">
                <span>Hard Due Date</span>
                <span className="text-[10px] text-gray-500 font-normal">Only for real deadlines</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-200 focus:outline-hidden focus:border-[#C5A47E]"
              />
            </div>
          </div>

          {/* Delegated fields if waiting-for */}
          {type === 'waiting-for' && (
            <div className="p-4 bg-amber-950/20 border border-amber-800/40 rounded-xl space-y-3">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold uppercase">
                <UserCheck className="w-4 h-4" />
                <span>Delegation Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-gray-400 block mb-1">Delegated To (Person / Entity)</label>
                  <input
                    type="text"
                    value={delegatedTo}
                    onChange={(e) => setDelegatedTo(e.target.value)}
                    placeholder="e.g. John Miller, Vendor Support"
                    className="w-full px-3 py-1.5 text-xs bg-[#141414] border border-[#2E2E2E] rounded-lg text-gray-200 focus:outline-hidden focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 block mb-1">Follow-up By Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#141414] border border-[#2E2E2E] rounded-lg text-gray-200 focus:outline-hidden focus:border-amber-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Recurring Routines & Streaks Section */}
          <div className="p-4 bg-[#181818] border border-[#282828] rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="w-4 h-4 rounded text-[#C5A47E] bg-[#141414] border-gray-600 focus:ring-0 cursor-pointer"
                />
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-200">
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Recurring Habit / Routine Tracking</span>
                </div>
              </label>

              {isRecurring && streakInfo.currentStreak > 0 && (
                <div className="flex items-center gap-1 text-xs font-bold text-orange-400 bg-orange-950/40 px-2 py-0.5 rounded-md border border-orange-800/40">
                  <Flame className="w-3.5 h-3.5 fill-orange-400" />
                  <span>Current Streak: {streakInfo.currentStreak}</span>
                </div>
              )}
            </div>

            {isRecurring && (
              <div className="pt-2 border-t border-[#262626] space-y-3 animate-in fade-in text-xs">
                <div className="flex items-center justify-between text-gray-400">
                  <span>Frequency Target:</span>
                  <span className="font-mono text-amber-300 font-semibold">
                    {formatRecurrenceLabel(recurrenceCount, recurrencePeriod)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { label: '3x a week (e.g. Workout)', count: 3, period: 'week' as RecurrencePeriod },
                    { label: 'Daily (1x / day)', count: 1, period: 'day' as RecurrencePeriod },
                    { label: '5x a week (Workdays)', count: 5, period: 'week' as RecurrencePeriod },
                    { label: '2x a week', count: 2, period: 'week' as RecurrencePeriod },
                    { label: '1x a week', count: 1, period: 'week' as RecurrencePeriod },
                  ].map((preset) => {
                    const isActive = recurrenceCount === preset.count && recurrencePeriod === preset.period;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setRecurrenceCount(preset.count);
                          setRecurrencePeriod(preset.period);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          isActive
                            ? 'bg-amber-400 text-black font-bold shadow-xs'
                            : 'bg-[#141414] text-gray-400 hover:text-gray-200 border border-[#282828]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-1 text-[11px]">
                  <span className="text-gray-400">Custom Target:</span>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={recurrenceCount}
                    onChange={(e) => setRecurrenceCount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-14 px-2 py-0.5 bg-[#141414] border border-[#2E2E2E] rounded text-center text-gray-200 focus:outline-hidden focus:border-amber-400 font-bold"
                  />
                  <span className="text-gray-400">times per</span>
                  <select
                    value={recurrencePeriod}
                    onChange={(e) => setRecurrencePeriod(e.target.value as RecurrencePeriod)}
                    className="px-2 py-0.5 bg-[#141414] border border-[#2E2E2E] rounded text-gray-200 focus:outline-hidden focus:border-amber-400 text-[11px]"
                  >
                    <option value="week">Week</option>
                    <option value="day">Day</option>
                    <option value="month">Month</option>
                  </select>
                </div>

                {/* Last Marked Completed & Past Completions History */}
                <div className="pt-3 mt-1 border-t border-[#262626] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-300">
                      <Clock className="w-3.5 h-3.5 text-[#C5A47E] shrink-0" />
                      <span>
                        Last completed:{' '}
                        <strong className={lastCompletedInfo.label === 'Never' ? 'text-gray-500 font-medium' : 'text-white font-semibold'}>
                          {lastCompletedInfo.label}
                        </strong>
                        {lastCompletedInfo.detail && (
                          <span className="text-gray-500 ml-1">({lastCompletedInfo.detail})</span>
                        )}
                      </span>
                    </div>

                    {liveAction.isRecurring && (
                      isLiveMultiDaily ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={streakInfo.todayCompletions <= 0}
                            onClick={() => {
                              trackButtonClick('action_modal_decrement_today', 'action_edit_modal', {
                                action_id: liveAction.id,
                              });
                              logRecurringCompletion(liveAction.id, todayKey, 'remove');
                            }}
                            className="p-1 rounded-md border border-[#2E2E2E] bg-[#141414] text-gray-300 hover:border-amber-500/60 hover:text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="Remove one completion today"
                            aria-label="Remove one completion today"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold border min-w-[54px] text-center ${
                              streakInfo.isPeriodTargetMet
                                ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300'
                                : streakInfo.isPartiallyCompleted
                                ? 'bg-amber-950/70 border-amber-500/60 text-amber-200'
                                : 'bg-[#141414] border-[#2E2E2E] text-gray-300'
                            }`}
                          >
                            {streakInfo.todayCompletions}/{streakInfo.targetCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              trackButtonClick('action_modal_increment_today', 'action_edit_modal', {
                                action_id: liveAction.id,
                              });
                              logRecurringCompletion(liveAction.id, todayKey, 'add');
                            }}
                            className="p-1 rounded-md border border-[#C5A47E]/40 bg-[#C5A47E]/15 text-[#E5C9A3] hover:bg-[#C5A47E]/25 cursor-pointer transition-colors"
                            title="Log one completion today"
                            aria-label="Log one completion today"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            trackButtonClick('action_modal_toggle_today', 'action_edit_modal', {
                              action_id: liveAction.id,
                              was_done: streakInfo.completedToday,
                            });
                            logRecurringCompletion(liveAction.id, todayKey);
                          }}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            streakInfo.completedToday
                              ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300 hover:bg-emerald-950/80'
                              : 'bg-[#C5A47E]/15 border-[#C5A47E]/40 text-[#E5C9A3] hover:bg-[#C5A47E]/25'
                          }`}
                        >
                          {streakInfo.completedToday ? 'Done Today ✓' : 'Log Today'}
                        </button>
                      )
                    )}
                  </div>

                  {/* Quick Stats Row */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-gray-400">
                    <span>
                      Total: <strong className="text-gray-200">{totalHistoryCount}</strong>
                    </span>
                    <span>
                      Best streak: <strong className="text-amber-300">{streakInfo.bestStreak}</strong>
                    </span>
                    <span>
                      {streakInfo.periodLabel === 'today' ? 'Today' : `Last ${streakInfo.period === 'week' ? '7 days' : 'month'}`}:{' '}
                      <strong
                        className={
                          streakInfo.isPeriodTargetMet
                            ? 'text-emerald-400'
                            : streakInfo.isPartiallyCompleted
                            ? 'text-amber-300'
                            : 'text-gray-200'
                        }
                      >
                        {streakInfo.currentPeriodCompletions}/{streakInfo.targetCount}
                      </strong>
                    </span>
                    {streakInfo.isPeriodTargetMet && streakInfo.nextDueDate && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-700/50 text-emerald-300">
                        Done until {formatHistoryChipDate(streakInfo.nextDueDate)}
                      </span>
                    )}
                    {streakInfo.isPartiallyCompleted && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/60 text-amber-200">
                        Partially completed ({streakInfo.currentPeriodCompletions}/{streakInfo.targetCount})
                      </span>
                    )}
                  </div>

                  {/* This Week Toggle Chips */}
                  {liveAction.isRecurring && streakInfo.currentWeekDays.length > 0 && (
                    <div className="grid grid-cols-7 gap-1 pt-0.5">
                      {streakInfo.currentWeekDays.map((day) => (
                        <button
                          key={day.dateStr}
                          type="button"
                          onClick={() => {
                            trackButtonClick('action_modal_toggle_week_day', 'action_edit_modal', {
                              action_id: liveAction.id,
                              date: day.dateStr,
                            });
                            logRecurringCompletion(liveAction.id, day.dateStr);
                          }}
                          title={
                            isLiveMultiDaily
                              ? `${day.dateStr}: ${day.count}/${streakInfo.targetCount} logged (click to adjust)`
                              : `${day.dateStr}${day.isCompleted ? ' (click to unlog)' : ' (click to log)'}`
                          }
                          className={`py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer flex flex-col items-center justify-center ${
                            day.isCompleted
                              ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-300'
                              : day.isPartial
                              ? 'bg-amber-950/70 border-amber-500/60 text-amber-200'
                              : day.isToday
                              ? 'bg-[#1D1A15] border-[#C5A47E]/60 text-[#E5C9A3]'
                              : 'bg-[#141414] border-[#262626] text-gray-500 hover:text-gray-300 hover:border-[#383838]'
                          }`}
                        >
                          <span>{day.dayLabel}</span>
                          <span className="text-[9px] leading-none mt-0.5 font-mono">
                            {day.isCompleted
                              ? isLiveMultiDaily
                                ? `${day.count}✓`
                                : '✓'
                              : day.isPartial
                              ? `${day.count}/${streakInfo.targetCount}`
                              : '·'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Past Completion Dates List */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-gray-400 font-medium flex items-center gap-1.5">
                        <Calendar className="w-3 h-3 text-gray-500" />
                        <span>Past Completions ({totalHistoryCount})</span>
                      </span>
                      {sortedHistory.length > 14 && (
                        <button
                          type="button"
                          onClick={() => setShowAllHistory((prev) => !prev)}
                          className="text-[11px] font-semibold text-[#C5A47E] hover:underline cursor-pointer"
                        >
                          {showAllHistory ? 'Show less' : `Show all (${sortedHistory.length})`}
                        </button>
                      )}
                    </div>

                    {sortedHistory.length === 0 ? (
                      <p className="text-[11px] text-gray-500 italic bg-[#141414] border border-dashed border-[#262626] rounded-lg px-2.5 py-2">
                        No completions logged yet. Check off this routine to start tracking history.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                        {visibleHistory.map((dateStr) => {
                          const daysAgo = getDaysAgo(dateStr);
                          const isToday = daysAgo === 0;
                          const isYesterday = daysAgo === 1;
                          const dayCount = historyDateCounts[dateStr] || 1;
                          return (
                            <span
                              key={dateStr}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                                isToday
                                  ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300'
                                  : isYesterday
                                  ? 'bg-[#1D1A15] border-[#4A3B28] text-[#E5C9A3]'
                                  : 'bg-[#141414] border-[#282828] text-gray-300'
                              }`}
                              title={dateStr}
                            >
                              <span>
                                {isToday ? 'Today · ' : isYesterday ? 'Yesterday · ' : ''}
                                {formatHistoryChipDate(dateStr)}
                                {dayCount > 1 ? ` ×${dayCount}` : ''}
                              </span>
                              {liveAction.isRecurring && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    trackButtonClick('action_modal_remove_history_date', 'action_edit_modal', {
                                      action_id: liveAction.id,
                                      date: dateStr,
                                    });
                                    logRecurringCompletion(liveAction.id, dateStr, 'remove');
                                  }}
                                  className="text-gray-500 hover:text-rose-400 cursor-pointer ml-0.5"
                                  title={`Remove ${dayCount > 1 ? 'one ' : ''}completion for ${dateStr}`}
                                  aria-label={`Remove ${dayCount > 1 ? 'one ' : ''}completion for ${dateStr}`}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Notes / Reference */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#C5A47E]" />
              <span>Notes & Support Reference</span>
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add links, phone numbers, sub-steps, or key context..."
              className="w-full px-3.5 py-2.5 text-xs bg-[#1A1A1A] border border-[#2D2D2D] rounded-xl text-gray-200 placeholder-gray-500 focus:outline-hidden focus:border-[#C5A47E] leading-relaxed"
            />
          </div>

          {/* Completion status toggle */}
          <div className="pt-2 border-t border-[#242424] flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                ref={(el) => {
                  if (el) {
                    el.indeterminate = Boolean(
                      isRecurring && liveAction.isRecurring && streakInfo.isPartiallyCompleted
                    );
                  }
                }}
                checked={isRecurring && liveAction.isRecurring ? streakInfo.isPeriodTargetMet : completed}
                disabled={isRecurring && liveAction.isRecurring}
                onChange={(e) => setCompleted(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-500 bg-[#141414] border-gray-600 focus:ring-0 cursor-pointer disabled:opacity-70 disabled:cursor-default"
              />
              <span className="text-xs font-semibold text-gray-300">
                {isRecurring && liveAction.isRecurring && streakInfo.isPartiallyCompleted
                  ? `Partially completed (${streakInfo.currentPeriodCompletions}/${streakInfo.targetCount} ${streakInfo.periodLabel})`
                  : isRecurring && liveAction.isRecurring && streakInfo.isPeriodTargetMet
                  ? `Completed (${streakInfo.currentPeriodCompletions}/${streakInfo.targetCount} ${streakInfo.periodLabel})`
                  : 'Mark as Completed'}{' '}
                {lastCompletedInfo.label !== 'Never'
                  ? `(last completed ${lastCompletedInfo.label}${lastCompletedInfo.detail ? ` · ${lastCompletedInfo.detail}` : ''})`
                  : ''}
              </span>
            </label>

            {liveAction.createdAt && (
              <span className="text-[11px] text-gray-500 font-mono">
                Created: {liveAction.createdAt}
              </span>
            )}
          </div>

        </form>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[#242424] bg-[#161616] flex items-center justify-between gap-3 shrink-0">
          {showDeleteConfirm ? (
            <div className="flex items-center gap-2 bg-rose-950/80 border border-rose-800/80 px-3 py-1.5 rounded-xl">
              <span className="text-xs text-rose-200 font-semibold">Delete this action?</span>
              <button
                type="button"
                onClick={handleDelete}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  trackButtonClick('action_edit_delete_cancel', 'action_edit_modal');
                  setShowDeleteConfirm(false);
                }}
                className="px-2 py-1 text-gray-400 hover:text-white text-xs cursor-pointer transition-colors"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                trackButtonClick('action_edit_delete_prompt', 'action_edit_modal');
                setShowDeleteConfirm(true);
              }}
              className="px-3 py-2 text-gray-400 hover:text-rose-400 hover:bg-rose-950/30 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Action</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                trackButtonClick('action_edit_cancel', 'action_edit_modal');
                onClose();
              }}
              className="px-4 py-2 bg-[#202020] hover:bg-[#282828] text-gray-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-5 py-2 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </div>

      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
