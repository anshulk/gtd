import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  CheckCircle2,
  CheckSquare,
  Plus,
  Trash2,
  Calendar,
  Check,
  AlertTriangle,
  FileText,
  Edit3,
  RotateCcw,
  Flame,
  Tag,
} from 'lucide-react';
import { GTDProject, GTDAction, RecurrencePeriod, ProjectStatus, HorizonLevel } from '../types/gtd';
import { useGTD } from '../context/GTDContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ConfirmProjectCompleteModal } from './ConfirmProjectCompleteModal';
import { RecurringStreakBadge } from './RecurringStreakBadge';
import { ActionEditModal } from './ActionEditModal';
import { HorizonMappingSelector } from './HorizonMappingSelector';
import { HorizonItemModal } from './HorizonItemModal';
import { TagInput } from './TagInput';
import { formatRecurrenceLabel } from '../utils/streakUtils';
import { isProjectStalled } from '../utils/projectUtils';
import { getAncestorH4ForProject } from '../utils/domainHierarchy';
import { trackButtonClick, trackActionEvent, trackProjectEvent } from '../services/analytics';

interface ProjectDetailModalProps {
  projectId: string | null;
  onClose: () => void;
}

type EditingField =
  | 'title'
  | 'horizon'
  | 'status'
  | 'priority'
  | 'targetDate'
  | 'outcome'
  | 'notes'
  | null;

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  projectId,
  onClose,
}) => {
  const {
    projects = [],
    actions = [],
    horizonItems = [],
    allTags = [],
    addAction,
    deleteAction,
    toggleActionComplete,
    logRecurringCompletion,
    updateProject,
    deleteProject,
  } = useGTD();

  const [newActionTitle, setNewActionTitle] = useState('');
  const [newActionTags, setNewActionTags] = useState<string[]>([]);
  const [tagInputKey, setTagInputKey] = useState(0);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceCount, setRecurrenceCount] = useState(3);
  const [recurrencePeriod, setRecurrencePeriod] = useState<RecurrencePeriod>('week');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const [editingAction, setEditingAction] = useState<GTDAction | null>(null);

  // Per-field inline edit state
  const [editingField, setEditingField] = useState<EditingField>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesiredOutcome, setEditDesiredOutcome] = useState('');
  const [editAreaId, setEditAreaId] = useState('');
  const [editGoalId, setEditGoalId] = useState('');
  const [editStatus, setEditStatus] = useState<ProjectStatus>('active');
  const [editPriority, setEditPriority] = useState<GTDProject['priority']>('medium');
  const [editTargetDate, setEditTargetDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [horizonModalOpen, setHorizonModalOpen] = useState(false);
  const [horizonModalLevel, setHorizonModalLevel] = useState<HorizonLevel>(3);
  const [horizonModalParentId, setHorizonModalParentId] = useState<string | undefined>(undefined);

  const project = projectId ? projects.find((p) => p.id === projectId) : undefined;

  // Reset modal state whenever switching to another project or closing
  useEffect(() => {
    setEditingField(null);
    setShowDeleteConfirm(false);
    setShowCompleteConfirm(false);
    setEditingAction(null);
    setHorizonModalOpen(false);
    setTagInputKey((k) => k + 1);
  }, [projectId]);

  // Sync edit field drafts from current project
  useEffect(() => {
    if (project) {
      setEditTitle(project.title);
      setEditDesiredOutcome(project.desiredOutcome);
      setEditAreaId(project.areaId || '');
      setEditGoalId(project.goalId || '');
      setEditStatus(project.status);
      setEditPriority(project.priority);
      setEditTargetDate(project.targetDate || '');
      setEditNotes(project.notes || '');
    }
  }, [project, editingField]);

  // Lock background page scrolling while modal is open
  useEffect(() => {
    if (!projectId || !project) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [projectId, project]);

  // Close on Escape (cancels active field edit first, ignores when child modal is open)
  useEffect(() => {
    if (!projectId || !project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showDeleteConfirm || showCompleteConfirm || editingAction || horizonModalOpen) return;
      if (editingField) {
        setEditingField(null);
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    projectId,
    project,
    editingField,
    showDeleteConfirm,
    showCompleteConfirm,
    editingAction,
    horizonModalOpen,
    onClose,
  ]);

  const ancestorH4 = useMemo(() => {
    return getAncestorH4ForProject(
      { goalId: editGoalId, areaId: editAreaId } as GTDProject,
      horizonItems
    );
  }, [editGoalId, editAreaId, horizonItems]);

  const inheritedDomain = ancestorH4?.lifeDomain;

  if (!projectId || !project) return null;

  const projectActions = actions.filter((a) => a.projectId === projectId);
  const recurringActions = projectActions.filter((a) => a.isRecurring && a.type === 'action');
  const activeActions = projectActions.filter((a) => !a.isRecurring && !a.completed && a.type === 'action');
  const completedActions = projectActions.filter((a) => !a.isRecurring && a.completed);
  const waitingActions = projectActions.filter((a) => a.type === 'waiting-for' && !a.completed);

  const linkedArea = horizonItems.find((h) => h.id === project.areaId);
  const linkedGoal = horizonItems.find((h) => h.id === project.goalId);
  const linkedVision = linkedGoal?.parentId
    ? horizonItems.find((h) => h.id === linkedGoal.parentId)
    : linkedArea?.parentId
    ? horizonItems.find((h) => h.id === linkedArea.parentId)
    : undefined;

  const startFieldEdit = (field: Exclude<EditingField, null>) => {
    setEditTitle(project.title);
    setEditDesiredOutcome(project.desiredOutcome);
    setEditAreaId(project.areaId || '');
    setEditGoalId(project.goalId || '');
    setEditStatus(project.status);
    setEditPriority(project.priority);
    setEditTargetDate(project.targetDate || '');
    setEditNotes(project.notes || '');
    setEditingField(field);
  };

  const handleSaveField = (field: Exclude<EditingField, null>) => {
    if (field === 'title') {
      const trimmed = editTitle.trim();
      if (!trimmed) return;
      trackButtonClick('project_detail_save_title', 'project_detail_modal', { project_id: project.id });
      trackProjectEvent('edit', { id: project.id, title: trimmed });
      updateProject(project.id, { title: trimmed });
    } else if (field === 'outcome') {
      const trimmed = editDesiredOutcome.trim();
      if (!trimmed) return;
      trackButtonClick('project_detail_save_outcome', 'project_detail_modal', { project_id: project.id });
      trackProjectEvent('edit', { id: project.id, title: project.title });
      updateProject(project.id, { desiredOutcome: trimmed });
    } else if (field === 'notes') {
      trackButtonClick('project_detail_save_notes', 'project_detail_modal', { project_id: project.id });
      trackProjectEvent('edit', { id: project.id, title: project.title });
      updateProject(project.id, { notes: editNotes.trim() || undefined });
    } else if (field === 'priority') {
      trackButtonClick('project_detail_save_priority', 'project_detail_modal', {
        project_id: project.id,
        priority: editPriority,
      });
      updateProject(project.id, { priority: editPriority });
    } else if (field === 'targetDate') {
      trackButtonClick('project_detail_save_target_date', 'project_detail_modal', { project_id: project.id });
      updateProject(project.id, { targetDate: editTargetDate || undefined });
    } else if (field === 'horizon') {
      trackButtonClick('project_detail_save_horizon', 'project_detail_modal', { project_id: project.id });
      updateProject(project.id, {
        areaId: editAreaId || undefined,
        goalId: editGoalId || undefined,
        lifeDomain: undefined,
      });
    } else if (field === 'status') {
      if (editStatus === 'completed' && project.status !== 'completed') {
        setEditingField(null);
        setShowCompleteConfirm(true);
        return;
      }
      trackButtonClick('project_detail_save_status', 'project_detail_modal', {
        project_id: project.id,
        status: editStatus,
      });
      trackProjectEvent('status_change', { id: project.id, status: editStatus });
      updateProject(project.id, { status: editStatus });
    }

    setEditingField(null);
  };

  const handleAddAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActionTitle.trim()) return;

    trackButtonClick('project_detail_add_action', 'project_detail_modal', {
      project_id: project.id,
      isRecurring,
      tags_count: newActionTags.length,
    });
    trackActionEvent('create', {
      projectId: project.id,
      title: newActionTitle.trim(),
    });

    addAction({
      title: newActionTitle.trim(),
      projectId: project.id,
      tags: newActionTags.length > 0 ? newActionTags : undefined,
      type: 'action',
      priority: project.priority || 'medium',
      isRecurring: isRecurring,
      recurrence: isRecurring
        ? {
            targetCount: recurrenceCount,
            period: recurrencePeriod,
            label: formatRecurrenceLabel(recurrenceCount, recurrencePeriod),
          }
        : undefined,
      completionHistory: isRecurring ? [] : undefined,
    });

    setNewActionTitle('');
    setNewActionTags([]);
    setTagInputKey((k) => k + 1);
    setIsRecurring(false);
  };

  const isStalled = isProjectStalled(project, projectActions);

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-xs overflow-y-auto overscroll-contain"
      onClick={() => {
        trackButtonClick('project_detail_backdrop_close', 'project_detail_modal', { project_id: project.id });
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-modal-title"
    >
      <div
        className="bg-[#141414] rounded-2xl shadow-2xl border border-[#262626] w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[90dvh] my-auto flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-[#262626] bg-[#141414] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-2 flex-1 min-w-0">
            {/* Horizon Breadcrumbs + Icon Trigger */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-400 font-medium">
              {linkedVision && (
                <span className="px-2 py-0.5 rounded bg-[#1E1E1E] text-[#C5A47E] border border-[#262626] font-mono truncate max-w-[180px]">
                  H4: {linkedVision.title}
                </span>
              )}
              {linkedGoal && (
                <span className="px-2 py-0.5 rounded bg-[#1E1E1E] text-blue-400 border border-[#262626] font-mono truncate max-w-[180px]">
                  H3: {linkedGoal.title}
                </span>
              )}
              {linkedArea && (
                <span className="px-2 py-0.5 rounded bg-[#1E1E1E] text-emerald-400 border border-[#262626] font-mono truncate max-w-[180px]">
                  H2: {linkedArea.title}
                </span>
              )}
              {!linkedVision && !linkedGoal && !linkedArea && (
                <span className="px-2 py-0.5 rounded bg-[#1A1A1A] text-gray-500 border border-[#262626] font-mono">
                  Unlinked Horizon
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  editingField === 'horizon' ? setEditingField(null) : startFieldEdit('horizon')
                }
                className={`p-1 rounded transition-colors cursor-pointer ${
                  editingField === 'horizon'
                    ? 'text-[#C5A47E] bg-[#C5A47E]/15'
                    : 'text-gray-500 hover:text-[#C5A47E] hover:bg-[#1E1E1E]'
                }`}
                title="Edit horizon alignment"
                aria-label="Edit horizon alignment"
              >
                <Edit3 className="w-3 h-3" />
              </button>
            </div>

            {/* Project Title with inline icon edit */}
            {editingField === 'title' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveField('title');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  required
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-1.5 text-base font-bold bg-[#191919] border border-[#C5A47E] rounded-xl text-white font-serif focus:outline-hidden"
                  placeholder="Project title..."
                />
                <button
                  type="submit"
                  className="p-1.5 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Save title"
                  aria-label="Save title"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingField(null)}
                  className="p-1.5 text-gray-400 hover:text-white hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0"
                  title="Cancel"
                  aria-label="Cancel editing title"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-start gap-2 group/title">
                <h2
                  id="project-detail-modal-title"
                  className="text-lg sm:text-xl font-bold text-white font-serif leading-snug break-words"
                >
                  {project.title}
                </h2>
                <button
                  type="button"
                  onClick={() => startFieldEdit('title')}
                  className="mt-1 p-1 text-gray-500 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded-md transition-colors cursor-pointer shrink-0"
                  title="Edit title"
                  aria-label="Edit title"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Status, Priority, Actions count, Target Date — each with icon-only edit */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {/* Status */}
              {editingField === 'status' ? (
                <div className="inline-flex items-center gap-1">
                  <select
                    autoFocus
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                    className="px-2 py-0.5 text-[11px] bg-[#191919] border border-[#C5A47E] rounded-lg text-gray-200 focus:outline-hidden"
                  >
                    <option value="active">Active</option>
                    <option value="on-hold">On Hold</option>
                    <option value="completed">Completed</option>
                    <option value="someday-maybe">Someday / Maybe</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSaveField('status')}
                    className="p-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded transition-colors cursor-pointer"
                    title="Save status"
                    aria-label="Save status"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel editing status"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-[#262626] ${
                      project.status === 'active'
                        ? 'bg-[#1E1E1E] text-[#C5A47E]'
                        : project.status === 'completed'
                        ? 'bg-emerald-950/60 text-emerald-400 border-emerald-800/40'
                        : 'bg-[#1E1E1E] text-gray-400'
                    }`}
                  >
                    {project.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => startFieldEdit('status')}
                    className="p-1 text-gray-500 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded transition-colors cursor-pointer"
                    title="Edit status"
                    aria-label="Edit status"
                  >
                    <Edit3 className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}

              {/* Priority */}
              {editingField === 'priority' ? (
                <div className="inline-flex items-center gap-1">
                  <select
                    autoFocus
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as GTDProject['priority'])}
                    className="px-2 py-0.5 text-[11px] bg-[#191919] border border-[#C5A47E] rounded-lg text-gray-200 focus:outline-hidden"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSaveField('priority')}
                    className="p-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded transition-colors cursor-pointer"
                    title="Save priority"
                    aria-label="Save priority"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel editing priority"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                      project.priority === 'high'
                        ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                        : project.priority === 'medium'
                        ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                        : 'bg-neutral-800 text-gray-400'
                    }`}
                  >
                    {project.priority}
                  </span>
                  <button
                    type="button"
                    onClick={() => startFieldEdit('priority')}
                    className="p-1 text-gray-500 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded transition-colors cursor-pointer"
                    title="Edit priority"
                    aria-label="Edit priority"
                  >
                    <Edit3 className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}

              <span className="text-[11px] text-gray-400 font-medium">
                {completedActions.length} of {projectActions.length} actions complete
              </span>

              {/* Target Date */}
              {editingField === 'targetDate' ? (
                <div className="inline-flex items-center gap-1">
                  <input
                    type="date"
                    autoFocus
                    value={editTargetDate}
                    onChange={(e) => setEditTargetDate(e.target.value)}
                    className="px-2 py-0.5 text-[11px] bg-[#191919] border border-[#C5A47E] rounded-lg text-gray-200 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveField('targetDate')}
                    className="p-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded transition-colors cursor-pointer"
                    title="Save target date"
                    aria-label="Save target date"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel editing target date"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] text-gray-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{project.targetDate ? `Target: ${project.targetDate}` : 'No target date'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => startFieldEdit('targetDate')}
                    className="p-1 text-gray-500 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded transition-colors cursor-pointer"
                    title="Edit target date"
                    aria-label="Edit target date"
                  >
                    <Edit3 className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                trackButtonClick('project_detail_delete_click', 'project_detail_modal', {
                  project_id: project.id,
                  shift: e.shiftKey,
                });
                if (e.shiftKey) {
                  trackProjectEvent('delete', { id: project.id, title: project.title });
                  deleteProject(project.id);
                  onClose();
                } else {
                  setShowDeleteConfirm(true);
                }
              }}
              className="p-2 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
              title="Delete Project (Hold Shift for instant delete)"
              aria-label="Delete Project"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                trackButtonClick('project_detail_close', 'project_detail_modal', { project_id: project.id });
                onClose();
              }}
              className="p-2 text-gray-400 hover:text-white hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto overscroll-contain flex-1 min-h-0">
          {/* Inline Horizon Alignment Editor (only when Horizon icon clicked) */}
          {editingField === 'horizon' && (
            <div className="bg-[#181818] border border-[#C5A47E]/30 rounded-2xl p-4 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#C5A47E] uppercase tracking-wider">
                  Horizon Alignment (H3 Goal / H2 Area)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSaveField('horizon')}
                    className="p-1.5 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded-lg transition-colors cursor-pointer"
                    title="Save horizon alignment"
                    aria-label="Save horizon alignment"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1.5 text-gray-400 hover:text-white hover:bg-[#222222] rounded-lg transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel horizon editing"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <HorizonMappingSelector
                selectedGoalId={editGoalId}
                selectedAreaId={editAreaId}
                projectTitle={project.title}
                onGoalChange={(newGoalId, autoAreaId) => {
                  setEditGoalId(newGoalId);
                  if (autoAreaId) {
                    setEditAreaId(autoAreaId);
                  }
                }}
                onAreaChange={(newAreaId) => {
                  setEditAreaId(newAreaId);
                }}
                onOpenCreateHorizon={(level, parentId) => {
                  setHorizonModalLevel(level);
                  setHorizonModalParentId(parentId);
                  setHorizonModalOpen(true);
                }}
              />

              <div className="bg-[#121212] border border-[#262626] rounded-xl p-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-gray-400 flex items-center gap-1.5">
                  <Tag className="w-3 h-3 text-[#C5A47E]" />
                  <span>
                    {inheritedDomain
                      ? `Inherited Domain from ${ancestorH4?.title}`
                      : 'Link to an H4-anchored Goal or Area to inherit Life Domain'}
                  </span>
                </span>
                {inheritedDomain && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-[#C5A47E]/20 text-[#C5A47E] border border-[#C5A47E]/40 whitespace-nowrap">
                    {inheritedDomain}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Stalled Warning */}
          {isStalled && (
            <div className="p-3.5 bg-amber-950/20 border border-amber-800/40 rounded-xl flex items-center gap-2.5 text-xs text-amber-300 font-medium">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Warning:</strong> This active project has no physical Next Action defined. Add an action below to keep momentum flowing!
              </span>
            </div>
          )}

          {/* Desired Outcome Box with Icon-Only Edit */}
          <div className="p-4 bg-[#191919] border border-[#262626] rounded-xl space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-[#C5A47E] uppercase tracking-wider">
                Desired Outcome (Definition of Done):
              </span>
              {editingField === 'outcome' ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSaveField('outcome')}
                    className="p-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded transition-colors cursor-pointer"
                    title="Save desired outcome"
                    aria-label="Save desired outcome"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1 text-gray-400 hover:text-white hover:bg-[#242424] rounded transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel editing desired outcome"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startFieldEdit('outcome')}
                  className="p-1 text-gray-400 hover:text-[#C5A47E] hover:bg-[#222222] rounded transition-colors cursor-pointer"
                  title="Edit desired outcome"
                  aria-label="Edit desired outcome"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {editingField === 'outcome' ? (
              <textarea
                required
                autoFocus
                rows={2}
                value={editDesiredOutcome}
                onChange={(e) => setEditDesiredOutcome(e.target.value)}
                placeholder="What does 'finished' look like physically in the real world?"
                className="w-full px-3 py-2 text-sm bg-[#121212] border border-[#C5A47E] rounded-xl text-gray-200 placeholder-gray-500 focus:outline-hidden"
              />
            ) : (
              <p className="text-sm font-semibold text-gray-200 leading-relaxed font-serif">
                {project.desiredOutcome}
              </p>
            )}
          </div>

          {/* Project Support Notes with Icon-Only Edit */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1">
                <FileText className="w-3 h-3" />
                <span>Support Material & Reference Notes:</span>
              </span>
              {editingField === 'notes' ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleSaveField('notes')}
                    className="p-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded transition-colors cursor-pointer"
                    title="Save notes"
                    aria-label="Save notes"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingField(null)}
                    className="p-1 text-gray-400 hover:text-white hover:bg-[#242424] rounded transition-colors cursor-pointer"
                    title="Cancel"
                    aria-label="Cancel editing notes"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => startFieldEdit('notes')}
                  className="p-1 text-gray-400 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded transition-colors cursor-pointer"
                  title="Edit support notes"
                  aria-label="Edit support notes"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {editingField === 'notes' ? (
              <textarea
                autoFocus
                rows={3}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Background context, stakeholder contacts, links, or brainstorming ideas..."
                className="w-full px-3.5 py-2 text-xs bg-[#121212] border border-[#C5A47E] rounded-xl text-gray-200 placeholder-gray-500 focus:outline-hidden"
              />
            ) : project.notes ? (
              <div className="p-3 bg-[#191919] border border-[#262626] rounded-xl text-xs text-gray-300 whitespace-pre-wrap leading-relaxed">
                {project.notes}
              </div>
            ) : (
              <div className="p-2.5 bg-[#161616] border border-dashed border-[#262626] rounded-xl text-[11px] text-gray-500 italic">
                No support notes yet.
              </div>
            )}
          </div>

          {/* Next Actions & Recurring Routines Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 font-serif">
                <CheckSquare className="w-3.5 h-3.5 text-[#C5A47E]" />
                <span>Project Next Actions & Routines ({activeActions.length + recurringActions.length})</span>
              </h3>
            </div>

            {/* Quick Add Action for this Project */}
            <form onSubmit={handleAddAction} className="bg-[#191919] p-3.5 rounded-xl border border-[#262626] space-y-3">
              <input
                type="text"
                value={newActionTitle}
                onChange={(e) => setNewActionTitle(e.target.value)}
                placeholder="What is the physical action or routine? e.g., Strength workout, Call architect, Draft chapter 2..."
                className="w-full px-3 py-2 text-xs bg-[#141414] border border-[#262626] rounded-lg focus:outline-hidden focus:border-[#C5A47E] text-gray-200 placeholder-gray-500"
              />

              <TagInput
                key={tagInputKey}
                tags={newActionTags}
                onChange={setNewActionTags}
                suggestedTags={allTags}
                placeholder="Add optional tags (e.g. @computer, urgent, deep-work)..."
              />

              <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs pt-1">
                {/* Recurring routine toggle */}
                <label className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#141414] border border-[#262626] text-gray-300 hover:text-white cursor-pointer select-none text-[11px]">
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="rounded text-[#C5A47E] focus:ring-0 focus:ring-offset-0 bg-[#1E1E1E] border-gray-600 w-3.5 h-3.5 cursor-pointer"
                  />
                  <RotateCcw className="w-3 h-3 text-amber-400" />
                  <span>Recurring / Habit</span>
                </label>

                <button
                  type="submit"
                  className="px-3 py-1 bg-[#C5A47E] hover:bg-[#b8946e] text-black rounded-md font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  <span>{isRecurring ? 'Add Routine' : 'Add Action'}</span>
                </button>
              </div>

              {/* Recurring Target Minimum Requirement Configuration */}
              {isRecurring && (
                <div className="p-2.5 bg-[#141414] border border-amber-800/40 rounded-xl space-y-2 text-xs text-gray-300 animate-fadeIn">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span>Minimum Target Frequency & Streak Requirement:</span>
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono">
                      Target: {formatRecurrenceLabel(recurrenceCount, recurrencePeriod)}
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
                          className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-all cursor-pointer ${
                            isActive
                              ? 'bg-amber-400 text-black font-bold shadow-xs'
                              : 'bg-[#1E1E1E] text-gray-400 hover:text-gray-200 border border-[#282828]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-[#242424] text-[11px]">
                    <span className="text-gray-400">Custom Target:</span>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={recurrenceCount}
                      onChange={(e) => setRecurrenceCount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-14 px-2 py-0.5 bg-[#1C1C1C] border border-[#2E2E2E] rounded text-center text-gray-200 focus:outline-hidden focus:border-amber-400 font-bold"
                    />
                    <span className="text-gray-400">times per</span>
                    <select
                      value={recurrencePeriod}
                      onChange={(e) => setRecurrencePeriod(e.target.value as RecurrencePeriod)}
                      className="px-2 py-0.5 bg-[#1C1C1C] border border-[#2E2E2E] rounded text-gray-200 focus:outline-hidden focus:border-amber-400 text-[11px]"
                    >
                      <option value="week">Week</option>
                      <option value="day">Day</option>
                      <option value="month">Month</option>
                    </select>
                  </div>
                </div>
              )}
            </form>

            {/* Recurring Routines & Minimum Requirements Section */}
            {recurringActions.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>Recurring Routines & Streak Requirements ({recurringActions.length})</span>
                  </span>
                </div>

                <div className="space-y-2.5">
                  {recurringActions.map((action) => (
                    <div
                      key={action.id}
                      className="p-3.5 bg-[#181818] hover:bg-[#1C1C1C] border border-amber-900/30 hover:border-amber-700/40 rounded-xl space-y-2.5 transition-all shadow-xs group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gray-100">{action.title}</span>
                          </div>
                          {action.tags && action.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-400">
                              {action.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className={`px-1.5 py-0.2 rounded font-mono border ${
                                    tag.startsWith('@')
                                      ? 'bg-[#141414] border-[#C5A47E]/30 text-[#C5A47E]'
                                      : 'bg-[#141414] border-[#262626] text-gray-300'
                                  }`}
                                >
                                  {tag.startsWith('@') ? tag : `#${tag}`}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingAction(action)}
                            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-[#C5A47E] rounded transition-opacity cursor-pointer"
                            title="Edit routine"
                            aria-label="Edit routine"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAction(action.id)}
                            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-500 hover:text-rose-400 rounded transition-opacity cursor-pointer"
                            title="Delete routine"
                            aria-label="Delete routine"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <RecurringStreakBadge
                        action={action}
                        onToggleToday={() => logRecurringCompletion(action.id)}
                        showWeekDots={true}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Standard Next Actions List */}
            <div className="space-y-2 pt-1">
              {recurringActions.length > 0 && activeActions.length > 0 && (
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Atomic Next Actions ({activeActions.length}):
                </span>
              )}

              {activeActions.length === 0 && recurringActions.length === 0 && waitingActions.length === 0 ? (
                <p className="text-xs text-gray-500 italic py-3 text-center">
                  No active next actions or recurring routines queued.
                </p>
              ) : (
                <>
                  {activeActions.map((action) => (
                    <div
                      key={action.id}
                      className="p-3 bg-[#191919] hover:bg-[#202020] border border-[#262626] rounded-xl flex items-start justify-between gap-3 text-xs shadow-xs group transition-colors"
                    >
                      <div className="flex items-start gap-2.5 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleActionComplete(action.id)}
                          className="mt-0.5 w-4 h-4 rounded border border-gray-600 hover:border-[#C5A47E] flex items-center justify-center text-transparent hover:text-[#C5A47E] transition-colors shrink-0 cursor-pointer"
                          aria-label={`Complete action ${action.title}`}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <div className="flex-1 min-w-0">
                          <p
                            onClick={() => setEditingAction(action)}
                            className="font-semibold text-gray-200 leading-snug cursor-pointer hover:text-[#C5A47E] transition-colors"
                          >
                            {action.title}
                          </p>
                          {action.tags && action.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-400 mt-1">
                              {action.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className={`px-1.5 py-0.2 rounded font-mono border ${
                                    tag.startsWith('@')
                                      ? 'bg-[#141414] border-[#C5A47E]/30 text-[#C5A47E]'
                                      : 'bg-[#141414] border-[#262626] text-gray-300'
                                  }`}
                                >
                                  {tag.startsWith('@') ? tag : `#${tag}`}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingAction(action)}
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-[#C5A47E] rounded transition-opacity cursor-pointer"
                          title="Edit action"
                          aria-label="Edit action"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAction(action.id)}
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-500 hover:text-rose-400 rounded transition-opacity cursor-pointer"
                          title="Delete action"
                          aria-label="Delete action"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Waiting For Items for this project */}
                  {waitingActions.map((action) => (
                    <div
                      key={action.id}
                      className="p-3 bg-[#191919] border border-amber-800/40 rounded-xl flex items-start justify-between gap-3 text-xs group"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-300 border border-amber-800/50 uppercase">
                          Waiting For: {action.delegatedTo}
                        </span>
                        <p
                          onClick={() => setEditingAction(action)}
                          className="font-semibold text-gray-200 cursor-pointer hover:text-amber-200 transition-colors"
                        >
                          {action.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingAction(action)}
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-amber-300 rounded transition-opacity cursor-pointer"
                          title="Edit delegation"
                          aria-label="Edit delegation"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActionComplete(action.id)}
                          className="px-2 py-0.5 bg-[#141414] border border-[#262626] text-[10px] font-semibold text-gray-300 hover:bg-emerald-950 hover:text-emerald-300 rounded transition-colors cursor-pointer"
                        >
                          Received
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {/* Completed Actions */}
              {completedActions.length > 0 && (
                <div className="pt-3 border-t border-[#262626] space-y-1.5">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                    Completed Actions ({completedActions.length}):
                  </span>
                  {completedActions.map((action) => (
                    <div
                      key={action.id}
                      className="p-2 bg-[#191919]/50 border border-[#262626]/50 rounded-lg flex items-center justify-between text-xs text-gray-500 group"
                    >
                      <div className="flex items-center gap-2 line-through flex-1 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span
                          onClick={() => setEditingAction(action)}
                          className="truncate cursor-pointer hover:text-gray-300"
                        >
                          {action.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingAction(action)}
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-white rounded cursor-pointer"
                          title="Edit action"
                          aria-label="Edit action"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActionComplete(action.id)}
                          className="text-[10px] text-gray-500 hover:text-gray-300 underline cursor-pointer"
                        >
                          Reopen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-3.5 sm:p-4 border-t border-[#262626] bg-[#141414] flex items-center justify-between gap-2 text-xs shrink-0">
          <button
            type="button"
            onClick={() => {
              trackButtonClick('project_detail_delete_prompt', 'project_detail_modal', { project_id: project.id });
              setShowDeleteConfirm(true);
            }}
            className="text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1.5 px-3 py-1.5 hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Project</span>
          </button>

          <div className="flex items-center gap-2">
            {project.status !== 'completed' ? (
              <button
                type="button"
                onClick={() => {
                  trackButtonClick('project_detail_complete_prompt', 'project_detail_modal', { project_id: project.id });
                  setShowCompleteConfirm(true);
                }}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Complete Project</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  trackButtonClick('project_detail_reopen', 'project_detail_modal', { project_id: project.id });
                  trackProjectEvent('status_change', { id: project.id, status: 'active' });
                  updateProject(project.id, { status: 'active' });
                }}
                className="px-4 py-2 bg-[#1E1E1E] hover:bg-[#252525] border border-[#262626] text-white rounded-xl font-semibold transition-colors cursor-pointer"
              >
                Reopen Project
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmProjectCompleteModal
        isOpen={showCompleteConfirm}
        onClose={() => setShowCompleteConfirm(false)}
        onConfirm={() => {
          trackButtonClick('project_detail_mark_completed', 'project_detail_modal', { project_id: project.id });
          trackProjectEvent('status_change', { id: project.id, status: 'completed' });
          updateProject(project.id, { status: 'completed' });
          onClose();
        }}
        projectTitle={project.title}
        remainingActionsCount={projectActions.filter((a) => !a.completed).length}
      />

      <ConfirmDeleteModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={() => {
          deleteProject(project.id);
          setShowDeleteConfirm(false);
          onClose();
        }}
        title="Delete Project"
        message={`Are you sure you want to delete project "${project.title}"? Any linked next actions will be preserved as standalone actions.`}
        confirmLabel="Delete Project"
      />

      <ActionEditModal
        action={editingAction}
        isOpen={Boolean(editingAction)}
        onClose={() => setEditingAction(null)}
      />

      {horizonModalOpen && (
        <HorizonItemModal
          isOpen={horizonModalOpen}
          onClose={() => setHorizonModalOpen(false)}
          defaultLevel={horizonModalLevel}
          defaultParentId={horizonModalParentId}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
