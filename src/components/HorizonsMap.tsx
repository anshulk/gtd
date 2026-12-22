import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Compass, 
  Eye, 
  Target, 
  ShieldCheck, 
  Briefcase, 
  CheckCircle2, 
  Plus, 
  Edit3, 
  Trash2, 
  ArrowRight, 
  Link as LinkIcon, 
  Calendar, 
  Layers,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Filter,
  Search,
  Tag,
  CheckSquare,
  Clock,
  AlertCircle,
  ExternalLink,
  Zap,
  Network,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Check,
  GitBranch
} from 'lucide-react';
import { useGTD } from '../context/GTDContext';
import { HORIZON_DEFINITIONS, LIFE_DOMAINS } from '../data/gtdData';
import { HorizonLevel, HorizonItem, GTDProject, GTDAction } from '../types/gtd';
import { getHorizonItemDomain, getProjectInheritedDomain } from '../utils/domainHierarchy';
import { ProjectModal } from './ProjectModal';
import { ActionEditModal } from './ActionEditModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ConfirmProjectCompleteModal } from './ConfirmProjectCompleteModal';
import { ConfirmHorizonCompleteModal } from './ConfirmHorizonCompleteModal';

interface HorizonsMapProps {
  onOpenAddModal: (level: HorizonLevel, parentId?: string) => void;
  onOpenEditModal: (item: HorizonItem) => void;
  onDeletePrompt: (item: HorizonItem) => void;
  onCompletePrompt?: (item: HorizonItem) => void;
  activeLayout?: 'graph-view' | 'altitude-cascade';
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  selectedDomain?: string;
  onSelectedDomainChange?: (domain: string) => void;
  collapsedNodes?: Record<string, boolean>;
  onToggleCollapse?: (id: string) => void;
  zoomScale?: number;
  onZoomChange?: (scale: number | ((prev: number) => number)) => void;
  onExpandAll?: () => void;
  onCollapseAll?: () => void;
}

export const HorizonsMap: React.FC<HorizonsMapProps> = ({
  onOpenAddModal,
  onOpenEditModal,
  onDeletePrompt,
  onCompletePrompt,
  activeLayout = 'graph-view',
  searchQuery: externalSearchQuery,
  onSearchQueryChange,
  selectedDomain: externalSelectedDomain,
  onSelectedDomainChange,
  collapsedNodes: externalCollapsedNodes,
  onToggleCollapse: externalToggleCollapse,
  zoomScale: externalZoomScale,
  onZoomChange,
  onExpandAll,
  onCollapseAll,
}) => {
  const {
    horizonItems = [],
    projects = [],
    actions = [],
    setActiveTab,
    setSelectedProjectId,
    setQuickCaptureOpen,
    updateHorizonItem,
    toggleActionComplete,
    toggleProjectStatus,
    deleteProject,
    addAction,
  } = useGTD();

  // Layout switcher: Graph View (Central H5 Node Tree Graph) vs Linear Cascade
  const [mapLayout, setMapLayout] = useState<'graph-view' | 'altitude-cascade'>(activeLayout);

  useEffect(() => {
    if (activeLayout) {
      setMapLayout(activeLayout);
    }
  }, [activeLayout]);

  // Filters & State (with internal state fallbacks)
  const [internalDomain, setInternalDomain] = useState<string>('all');
  const [internalSearchQuery, setInternalSearchQuery] = useState<string>('');
  const [selectedH5Id, setSelectedH5Id] = useState<string>('all');
  const [internalCollapsedNodes, setInternalCollapsedNodes] = useState<Record<string, boolean>>({});
  const [internalZoomScale, setInternalZoomScale] = useState<number>(100);

  const selectedDomain = externalSelectedDomain !== undefined ? externalSelectedDomain : internalDomain;
  const setSelectedDomain = onSelectedDomainChange || setInternalDomain;

  const searchQuery = externalSearchQuery !== undefined ? externalSearchQuery : internalSearchQuery;
  const setSearchQuery = onSearchQueryChange || setInternalSearchQuery;

  const collapsedNodes = externalCollapsedNodes !== undefined ? externalCollapsedNodes : internalCollapsedNodes;

  const zoomScale = externalZoomScale !== undefined ? externalZoomScale : internalZoomScale;
  const setZoomScale = onZoomChange || setInternalZoomScale;

  // Cascade View Selection & Hover State for Focus Filter & Connecting Lines
  const [selectedCascadeItem, setSelectedCascadeItem] = useState<{
    id: string;
    type: 'h5' | 'h4' | 'h2' | 'h3' | 'project';
  } | null>(null);

  const [hoveredCascadeItemId, setHoveredCascadeItemId] = useState<string | null>(null);
  const [mobileCascadeTab, setMobileCascadeTab] = useState<'all' | 'h5-h4' | 'h2' | 'h3' | 'projects'>('all');
  const [cascadeSortByParent, setCascadeSortByParent] = useState<boolean>(true);
  const cascadeContainerRef = useRef<HTMLDivElement>(null);

  const handleCascadeItemClick = (id: string, type: 'h5' | 'h4' | 'h2' | 'h3' | 'project') => {
    if (selectedCascadeItem?.id === id) {
      setSelectedCascadeItem(null); // Unhighlight & restore all
    } else {
      setSelectedCascadeItem({ id, type });
    }
  };

  // Project / Action Modals
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [defaultAreaForProject, setDefaultAreaForProject] = useState<string | undefined>(undefined);
  const [defaultGoalForProject, setDefaultGoalForProject] = useState<string | undefined>(undefined);

  // Action Edit Modal
  const [actionToEdit, setActionToEdit] = useState<GTDAction | null>(null);
  const [actionModalOpen, setActionModalOpen] = useState(false);

  // Quick Action Input State per Project (for in-place addition)
  const [quickActionInput, setQuickActionInput] = useState<{ projectId: string; title: string } | null>(null);

  // Delete / Complete project & horizon confirmation
  const [projectToDelete, setProjectToDelete] = useState<GTDProject | null>(null);
  const [projectToComplete, setProjectToComplete] = useState<GTDProject | null>(null);
  const [horizonToComplete, setHorizonToComplete] = useState<HorizonItem | null>(null);

  const toggleCollapse = (id: string) => {
    if (externalToggleCollapse) {
      externalToggleCollapse(id);
    } else {
      setInternalCollapsedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
    }
  };

  const expandAll = () => {
    if (onExpandAll) {
      onExpandAll();
    } else {
      setInternalCollapsedNodes({});
    }
  };

  const collapseAll = () => {
    if (onCollapseAll) {
      onCollapseAll();
    } else {
      const allCollapsed: Record<string, boolean> = {};
      horizonItems.forEach((h) => {
        allCollapsed[h.id] = true;
      });
      projects.forEach((p) => {
        allCollapsed[p.id] = true;
      });
      setInternalCollapsedNodes(allCollapsed);
    }
  };

  // Completion helpers & active item filters (completed items are hidden in Horizons view)
  const isHorizonCompleted = (h: HorizonItem) =>
    h.status === 'achieved' || h.status === 'archived' || (h.status as string) === 'completed';

  const handleCompleteHorizonItem = (item: HorizonItem) => {
    if (onCompletePrompt) {
      onCompletePrompt(item);
      return;
    }
    setHorizonToComplete(item);
  };

  // Group active horizons by level
  const h5Purposes = useMemo(
    () => horizonItems.filter((h) => h.level === 5 && !isHorizonCompleted(h)),
    [horizonItems]
  );
  const h4Visions = useMemo(
    () => horizonItems.filter((h) => h.level === 4 && !isHorizonCompleted(h)),
    [horizonItems]
  );
  const h3Goals = useMemo(
    () => horizonItems.filter((h) => h.level === 3 && !isHorizonCompleted(h)),
    [horizonItems]
  );
  const h2Areas = useMemo(
    () => horizonItems.filter((h) => h.level === 2 && !isHorizonCompleted(h)),
    [horizonItems]
  );
  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'completed'),
    [projects]
  );

  // Clear cascade focus selection if the selected item was completed or removed
  useEffect(() => {
    if (!selectedCascadeItem) return;
    const { id, type } = selectedCascadeItem;
    const stillExists =
      (type === 'h5' && h5Purposes.some((h) => h.id === id)) ||
      (type === 'h4' && h4Visions.some((h) => h.id === id)) ||
      (type === 'h2' && h2Areas.some((h) => h.id === id)) ||
      (type === 'h3' && h3Goals.some((h) => h.id === id)) ||
      (type === 'project' && activeProjects.some((p) => p.id === id));
    if (!stillExists) {
      setSelectedCascadeItem(null);
    }
  }, [selectedCascadeItem, h5Purposes, h4Visions, h2Areas, h3Goals, activeProjects]);

  // Search match evaluator
  const matchesSearch = (text?: string, extra?: string) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const tMatch = text ? text.toLowerCase().includes(q) : false;
    const eMatch = extra ? extra.toLowerCase().includes(q) : false;
    return tMatch || eMatch;
  };

  // Build the hierarchical Graph View Model
  // Central Node: H5
  // Daughter Nodes: H4 Visions
  // Daughter Nodes of H4: H2 Areas
  // Daughter Nodes of H2: H3 Goals AND/OR Direct H1 Projects
  // Daughter Nodes of H3 Goals: H1 Projects
  // Daughter Nodes of H1 Projects: Next Actions (Leaf Nodes)
  const graphData = useMemo(() => {
    // If no H5 purposes exist, create a fallback virtual root
    const rootPurposes = h5Purposes.length > 0 ? h5Purposes : [
      {
        id: 'virtual-h5',
        level: 5 as HorizonLevel,
        title: 'Core Purpose, Values & Guiding Ethos',
        description: 'Define your ultimate 50,000+ ft life purpose and personal operating principles.',
        lifeDomain: 'Purpose & Legacy',
        status: 'active' as const,
        createdAt: new Date().toISOString(),
      }
    ];

    const filteredRoots = selectedH5Id === 'all' 
      ? rootPurposes 
      : rootPurposes.filter((p) => p.id === selectedH5Id);

    return filteredRoots.map((h5) => {
      // Find daughter H4 Visions linked to this H5 Purpose
      const daughterH4s = h4Visions.filter((h4) => {
        if (h4.parentId === h5.id) return true;
        if (!h4.parentId && (h5Purposes.length <= 1 || h4.lifeDomain === h5.lifeDomain)) return true;
        if (h5.id === 'virtual-h5') return true;
        return false;
      }).filter((h4) => {
        if (selectedDomain !== 'all' && h4.lifeDomain !== selectedDomain) return false;
        return true;
      });

      // Build each H4 daughter branch
      const h4Branches = daughterH4s.map((h4) => {
        // Find daughter H2 Areas linked to this H4 Vision
        const daughterH2s = h2Areas.filter((h2) => {
          if (h2.parentId === h4.id) return true;
          if (!h2.parentId && getHorizonItemDomain(h2, horizonItems) === h4.lifeDomain) return true;
          return false;
        }).filter((h2) => {
          const h2Domain = getHorizonItemDomain(h2, horizonItems);
          if (selectedDomain !== 'all' && h2Domain !== selectedDomain) return false;
          return true;
        });

        // Build each H2 daughter branch
        const h2Branches = daughterH2s.map((h2) => {
          // Daughter H3 Goals under this H2 Area
          const daughterH3Goals = h3Goals.filter((g) => {
            if (g.parentId === h2.id) return true;
            return false;
          }).filter((g) => {
            const gDomain = getHorizonItemDomain(g, horizonItems);
            if (selectedDomain !== 'all' && gDomain !== selectedDomain) return false;
            return true;
          });

          // Build H3 Goal branches with their daughter Projects & Actions
          const h3Branches = daughterH3Goals.map((goal) => {
            // Active projects linked to this goal
            const goalProjects = activeProjects.filter((p) => p.goalId === goal.id);

            const projectBranches = goalProjects.map((project) => {
              // Incomplete Next Actions linked to this project
              const projectActions = actions.filter(
                (a) => a.projectId === project.id && a.type === 'action' && !a.completed
              );
              return {
                project,
                actions: projectActions,
              };
            });

            return {
              goal,
              projects: projectBranches,
            };
          });

          // Direct active Projects under this H2 Area (not linked to any H3 goal)
          const directProjects = activeProjects.filter((p) => {
            if (p.areaId !== h2.id) return false;
            // Only direct if not already linked to an active H3 goal that sits under this H2
            if (p.goalId && h3Goals.some((g) => g.id === p.goalId)) return false;
            return true;
          });

          const directProjectBranches = directProjects.map((project) => {
            const projectActions = actions.filter(
              (a) => a.projectId === project.id && a.type === 'action' && !a.completed
            );
            return {
              project,
              actions: projectActions,
            };
          });

          return {
            area: h2,
            goals: h3Branches,
            directProjects: directProjectBranches,
          };
        });

        return {
          vision: h4,
          areas: h2Branches,
        };
      });

      return {
        purpose: h5,
        visions: h4Branches,
      };
    });
  }, [h5Purposes, h4Visions, h3Goals, h2Areas, activeProjects, actions, horizonItems, selectedH5Id, selectedDomain]);

  // Handler for adding a new project
  const handleOpenAddProject = (areaId?: string, goalId?: string) => {
    setDefaultAreaForProject(areaId);
    setDefaultGoalForProject(goalId);
    setProjectModalOpen(true);
  };

  // Handler for quick adding a next action directly to a project
  const handleQuickAddAction = (projectId: string) => {
    if (!quickActionInput || quickActionInput.projectId !== projectId || !quickActionInput.title.trim()) {
      setQuickActionInput({ projectId, title: '' });
      return;
    }

    addAction({
      title: quickActionInput.title.trim(),
      type: 'action',
      projectId,
      priority: 'medium',
    });

    setQuickActionInput(null);
  };

  // Helpers to resolve parent relationships for Altitude Cascade sorting & alignment
  const getH4Parent = (v: HorizonItem) => {
    if (v.parentId) {
      const parent = h5Purposes.find((p) => p.id === v.parentId);
      if (parent) return parent;
    }
    if (v.lifeDomain) {
      const parent = h5Purposes.find((p) => p.lifeDomain === v.lifeDomain);
      if (parent) return parent;
    }
    if (h5Purposes.length === 1) return h5Purposes[0];
    return null;
  };

  const getH2Parent = (a: HorizonItem) => {
    if (a.parentId) {
      const parent = h4Visions.find((v) => v.id === a.parentId);
      if (parent) return parent;
    }
    if (h4Visions.length === 1) return h4Visions[0];
    return null;
  };

  const getH3Parent = (g: HorizonItem) => {
    if (g.parentId) {
      const parent = h2Areas.find((area) => area.id === g.parentId);
      if (parent) return parent;
    }
    return null;
  };

  const getProjectParent = (p: GTDProject) => {
    if (p.goalId) {
      const goal = h3Goals.find((g) => g.id === p.goalId);
      if (goal) {
        return { type: 'goal' as const, id: goal.id, title: goal.title, item: goal };
      }
    }
    if (p.areaId) {
      const area = h2Areas.find((a) => a.id === p.areaId);
      if (area) {
        return { type: 'area' as const, id: area.id, title: area.title, item: area };
      }
    }
    return null;
  };

  // Sorting helpers to order items in each cascade list by parent hierarchy
  const sortH4sByParent = (items: HorizonItem[]) => {
    return [...items].sort((a, b) => {
      const parentA = getH4Parent(a);
      const parentB = getH4Parent(b);

      if (parentA && !parentB) return -1;
      if (!parentA && parentB) return 1;

      if (parentA && parentB && parentA.id !== parentB.id) {
        const idxA = h5Purposes.findIndex((p) => p.id === parentA.id);
        const idxB = h5Purposes.findIndex((p) => p.id === parentB.id);
        if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
          return idxA - idxB;
        }
        return parentA.title.localeCompare(parentB.title);
      }

      return a.title.localeCompare(b.title);
    });
  };

  const sortH2sByParent = (items: HorizonItem[]) => {
    return [...items].sort((a, b) => {
      const parentA = getH2Parent(a);
      const parentB = getH2Parent(b);

      if (parentA && !parentB) return -1;
      if (!parentA && parentB) return 1;

      if (parentA && parentB && parentA.id !== parentB.id) {
        const idxA = h4Visions.findIndex((v) => v.id === parentA.id);
        const idxB = h4Visions.findIndex((v) => v.id === parentB.id);
        if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
          return idxA - idxB;
        }
        return parentA.title.localeCompare(parentB.title);
      }

      return a.title.localeCompare(b.title);
    });
  };

  const sortH3sByParent = (items: HorizonItem[]) => {
    return [...items].sort((a, b) => {
      const parentA = getH3Parent(a);
      const parentB = getH3Parent(b);

      if (parentA && !parentB) return -1;
      if (!parentA && parentB) return 1;

      if (parentA && parentB && parentA.id !== parentB.id) {
        const idxA = h2Areas.findIndex((area) => area.id === parentA.id);
        const idxB = h2Areas.findIndex((area) => area.id === parentB.id);
        if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
          return idxA - idxB;
        }
        return parentA.title.localeCompare(parentB.title);
      }

      return a.title.localeCompare(b.title);
    });
  };

  const sortProjectsByParent = (items: GTDProject[]) => {
    return [...items].sort((a, b) => {
      const parentA = getProjectParent(a);
      const parentB = getProjectParent(b);

      if (parentA && !parentB) return -1;
      if (!parentA && parentB) return 1;
      if (!parentA && !parentB) return a.title.localeCompare(b.title);

      if (parentA && parentB) {
        if (parentA.type === 'goal' && parentB.type === 'goal') {
          if (parentA.id !== parentB.id) {
            const idxA = h3Goals.findIndex((g) => g.id === parentA.id);
            const idxB = h3Goals.findIndex((g) => g.id === parentB.id);
            if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
              return idxA - idxB;
            }
            return parentA.title.localeCompare(parentB.title);
          }
        } else if (parentA.type === 'goal' && parentB.type === 'area') {
          return -1; // Goal-linked projects first to align with Column 3
        } else if (parentA.type === 'area' && parentB.type === 'goal') {
          return 1;
        } else if (parentA.type === 'area' && parentB.type === 'area') {
          if (parentA.id !== parentB.id) {
            const idxA = h2Areas.findIndex((area) => area.id === parentA.id);
            const idxB = h2Areas.findIndex((area) => area.id === parentB.id);
            if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
              return idxA - idxB;
            }
            return parentA.title.localeCompare(parentB.title);
          }
        }
      }

      return a.title.localeCompare(b.title);
    });
  };

  // Compute filtered dataset for Altitude Cascade view when an item is selected
  // When an item is selected, we highlight it and only show its downstream children
  const cascadeFilteredData = useMemo(() => {
    // Base filtered items by life domain & search query
    const baseH5s = h5Purposes.filter((p) => {
      if (selectedDomain !== 'all' && p.lifeDomain !== selectedDomain) return false;
      return matchesSearch(p.title, p.description);
    });

    const baseH4s = h4Visions.filter((v) => {
      if (selectedDomain !== 'all' && v.lifeDomain !== selectedDomain) return false;
      return matchesSearch(v.title, v.description);
    });

    const baseH2s = h2Areas.filter((a) => {
      if (selectedDomain !== 'all' && getHorizonItemDomain(a, horizonItems) !== selectedDomain) return false;
      return matchesSearch(a.title, a.description);
    });

    const baseH3s = h3Goals.filter((g) => {
      if (selectedDomain !== 'all' && getHorizonItemDomain(g, horizonItems) !== selectedDomain) return false;
      return matchesSearch(g.title, g.description);
    });

    const baseProjects = activeProjects.filter((p) => {
      if (selectedDomain !== 'all' && getProjectInheritedDomain(p, horizonItems) !== selectedDomain) return false;
      return matchesSearch(p.title, p.desiredOutcome);
    });

    const computeFiltered = () => {
      if (!selectedCascadeItem) {
        return {
          h5s: baseH5s,
          h4s: baseH4s,
          h2s: baseH2s,
          h3s: baseH3s,
          projects: baseProjects,
          selectedItem: null,
        };
      }

      const { id: selId, type: selType } = selectedCascadeItem;

      if (selType === 'h5') {
        const selectedH5 = h5Purposes.find((p) => p.id === selId);
        // Children H4 Visions:
        const childrenH4s = h4Visions.filter((v) =>
          v.parentId === selId || (!v.parentId && (h5Purposes.length <= 1 || v.lifeDomain === selectedH5?.lifeDomain))
        );
        const h4Ids = new Set(childrenH4s.map((v) => v.id));

        // Children H2 Areas:
        const childrenH2s = h2Areas.filter((a) =>
          (a.parentId && h4Ids.has(a.parentId)) ||
          a.parentId === selId ||
          (!a.parentId && selectedH5?.lifeDomain && getHorizonItemDomain(a, horizonItems) === selectedH5.lifeDomain)
        );
        const h2Ids = new Set(childrenH2s.map((a) => a.id));

        // Children H3 Goals:
        const childrenH3s = h3Goals.filter((g) => g.parentId && h2Ids.has(g.parentId));
        const h3Ids = new Set(childrenH3s.map((g) => g.id));

        // Children Projects:
        const childrenProjects = activeProjects.filter((p) =>
          (p.goalId && h3Ids.has(p.goalId)) || (p.areaId && h2Ids.has(p.areaId))
        );

        return {
          h5s: baseH5s.filter((p) => p.id === selId),
          h4s: childrenH4s,
          h2s: childrenH2s,
          h3s: childrenH3s,
          projects: childrenProjects,
          selectedItem: {
            id: selId,
            type: 'H5 Purpose' as const,
            title: selectedH5?.title || 'H5 Purpose',
            color: '#C5A47E',
          },
        };
      }

      if (selType === 'h4') {
        const selectedH4 = h4Visions.find((v) => v.id === selId);
        const parentH5s = h5Purposes.filter((p) => p.id === selectedH4?.parentId || (selectedH4?.lifeDomain && p.lifeDomain === selectedH4.lifeDomain));

        // Children H2 Areas:
        const childrenH2s = h2Areas.filter((a) =>
          a.parentId === selId || (!a.parentId && selectedH4?.lifeDomain && getHorizonItemDomain(a, horizonItems) === selectedH4.lifeDomain)
        );
        const h2Ids = new Set(childrenH2s.map((a) => a.id));

        // Children H3 Goals:
        const childrenH3s = h3Goals.filter((g) => g.parentId && h2Ids.has(g.parentId));
        const h3Ids = new Set(childrenH3s.map((g) => g.id));

        // Children Projects:
        const childrenProjects = activeProjects.filter((p) =>
          (p.goalId && h3Ids.has(p.goalId)) || (p.areaId && h2Ids.has(p.areaId))
        );

        return {
          h5s: parentH5s.length > 0 ? parentH5s : baseH5s,
          h4s: baseH4s.filter((v) => v.id === selId),
          h2s: childrenH2s,
          h3s: childrenH3s,
          projects: childrenProjects,
          selectedItem: {
            id: selId,
            type: 'H4 Vision' as const,
            title: selectedH4?.title || 'H4 Vision',
            color: '#818cf8',
          },
        };
      }

      if (selType === 'h2') {
        const selectedH2 = h2Areas.find((a) => a.id === selId);
        const parentH4s = h4Visions.filter((v) => v.id === selectedH2?.parentId || (!selectedH2?.parentId && v.lifeDomain === getHorizonItemDomain(selectedH2, horizonItems)));
        const parentH5s = h5Purposes.filter((p) => parentH4s.some((v) => v.parentId === p.id || (v.lifeDomain && v.lifeDomain === p.lifeDomain)));

        // Children H3 Goals:
        const childrenH3s = h3Goals.filter((g) => g.parentId === selId);
        const h3Ids = new Set(childrenH3s.map((g) => g.id));

        // Children Projects (under this Area or under this Area's Goals):
        const childrenProjects = activeProjects.filter((p) =>
          p.areaId === selId || (p.goalId && h3Ids.has(p.goalId))
        );

        return {
          h5s: parentH5s.length > 0 ? parentH5s : baseH5s,
          h4s: parentH4s.length > 0 ? parentH4s : baseH4s,
          h2s: baseH2s.filter((a) => a.id === selId),
          h3s: childrenH3s,
          projects: childrenProjects,
          selectedItem: {
            id: selId,
            type: 'H2 Area of Focus' as const,
            title: selectedH2?.title || 'H2 Area of Focus',
            color: '#34d399',
          },
        };
      }

      if (selType === 'h3') {
        const selectedH3 = h3Goals.find((g) => g.id === selId);
        const parentH2s = h2Areas.filter((a) => a.id === selectedH3?.parentId);
        const parentH4s = h4Visions.filter((v) => parentH2s.some((a) => a.parentId === v.id || (!a.parentId && v.lifeDomain === getHorizonItemDomain(a, horizonItems))));
        const parentH5s = h5Purposes.filter((p) => parentH4s.some((v) => v.parentId === p.id || (v.lifeDomain && v.lifeDomain === p.lifeDomain)));

        // Children Projects (specifically linked to this H3 Goal):
        const childrenProjects = activeProjects.filter((p) => p.goalId === selId);

        return {
          h5s: parentH5s.length > 0 ? parentH5s : baseH5s,
          h4s: parentH4s.length > 0 ? parentH4s : baseH4s,
          h2s: parentH2s.length > 0 ? parentH2s : baseH2s,
          h3s: baseH3s.filter((g) => g.id === selId),
          projects: childrenProjects,
          selectedItem: {
            id: selId,
            type: 'H3 Goal' as const,
            title: selectedH3?.title || 'H3 Goal',
            color: '#38bdf8',
          },
        };
      }

      if (selType === 'project') {
        const selectedProj = activeProjects.find((p) => p.id === selId);
        const parentH3s = h3Goals.filter((g) => g.id === selectedProj?.goalId);
        const parentH2s = h2Areas.filter((a) => a.id === selectedProj?.areaId || parentH3s.some((g) => g.parentId === a.id));
        const parentH4s = h4Visions.filter((v) => parentH2s.some((a) => a.parentId === v.id));

        return {
          h5s: baseH5s,
          h4s: parentH4s.length > 0 ? parentH4s : baseH4s,
          h2s: parentH2s.length > 0 ? parentH2s : baseH2s,
          h3s: parentH3s.length > 0 ? parentH3s : baseH3s,
          projects: baseProjects.filter((p) => p.id === selId),
          selectedItem: {
            id: selId,
            type: 'H1 Project' as const,
            title: selectedProj?.title || 'H1 Project',
            color: '#fbbf24',
          },
        };
      }

      return {
        h5s: baseH5s,
        h4s: baseH4s,
        h2s: baseH2s,
        h3s: baseH3s,
        projects: baseProjects,
        selectedItem: null,
      };
    };

    const raw = computeFiltered();

    if (!cascadeSortByParent) {
      return raw;
    }

    return {
      ...raw,
      h4s: sortH4sByParent(raw.h4s),
      h2s: sortH2sByParent(raw.h2s),
      h3s: sortH3sByParent(raw.h3s),
      projects: sortProjectsByParent(raw.projects),
    };
  }, [selectedCascadeItem, h5Purposes, h4Visions, h2Areas, h3Goals, activeProjects, horizonItems, selectedDomain, searchQuery, cascadeSortByParent]);

  // Active Cascade Highlight ID (hover takes precedence, fallback to selected focus item)
  const activeCascadeId = hoveredCascadeItemId || selectedCascadeItem?.id || null;

  // Active Connection Links across the 4 Cascade Columns on hover/highlight
  const { activeLinks, activeConnectedIds } = useMemo(() => {
    const links: Array<{
      id: string;
      fromId: string;
      toId: string;
      gradientId: string;
      color: string;
      startColor: string;
      endColor: string;
      isDirect?: boolean;
    }> = [];
    const connectedIds = new Set<string>();

    if (!activeCascadeId) {
      return { activeLinks: links, activeConnectedIds: connectedIds };
    }

    connectedIds.add(activeCascadeId);

    const isH5 = h5Purposes.some((p) => p.id === activeCascadeId);
    const isH4 = h4Visions.some((v) => v.id === activeCascadeId);
    const isH2 = h2Areas.some((a) => a.id === activeCascadeId);
    const isH3 = h3Goals.some((g) => g.id === activeCascadeId);
    const isProj = activeProjects.some((p) => p.id === activeCascadeId);

    // 1. If H5 is active
    if (isH5) {
      const curH5 = h5Purposes.find((p) => p.id === activeCascadeId);
      const childH4s = h4Visions.filter(
        (v) => v.parentId === activeCascadeId || (!v.parentId && (h5Purposes.length <= 1 || v.lifeDomain === curH5?.lifeDomain))
      );
      childH4s.forEach((v) => {
        connectedIds.add(v.id);
        links.push({
          id: `${activeCascadeId}->${v.id}`,
          fromId: activeCascadeId,
          toId: v.id,
          gradientId: 'cascade-grad-gold',
          color: '#C5A47E',
          startColor: '#C5A47E',
          endColor: '#818cf8',
        });

        const childH2s = h2Areas.filter(
          (a) => a.parentId === v.id || (!a.parentId && v.lifeDomain && getHorizonItemDomain(a, horizonItems) === v.lifeDomain)
        );
        childH2s.forEach((a) => {
          connectedIds.add(a.id);
          links.push({
            id: `${v.id}->${a.id}`,
            fromId: v.id,
            toId: a.id,
            gradientId: 'cascade-grad-indigo-emerald',
            color: '#818cf8',
            startColor: '#818cf8',
            endColor: '#34d399',
          });

          const childH3s = h3Goals.filter((g) => g.parentId === a.id);
          childH3s.forEach((g) => {
            connectedIds.add(g.id);
            links.push({
              id: `${a.id}->${g.id}`,
              fromId: a.id,
              toId: g.id,
              gradientId: 'cascade-grad-emerald-sky',
              color: '#34d399',
              startColor: '#34d399',
              endColor: '#38bdf8',
            });

            const childProjs = activeProjects.filter((p) => p.goalId === g.id);
            childProjs.forEach((p) => {
              connectedIds.add(p.id);
              links.push({
                id: `${g.id}->${p.id}`,
                fromId: g.id,
                toId: p.id,
                gradientId: 'cascade-grad-sky-amber',
                color: '#38bdf8',
                startColor: '#38bdf8',
                endColor: '#fbbf24',
              });
            });
          });

          const directProjs = activeProjects.filter(
            (p) => p.areaId === a.id && (!p.goalId || !h3Goals.some((g) => g.id === p.goalId))
          );
          directProjs.forEach((p) => {
            connectedIds.add(p.id);
            links.push({
              id: `${a.id}->${p.id}`,
              fromId: a.id,
              toId: p.id,
              gradientId: 'cascade-grad-emerald-amber',
              color: '#34d399',
              startColor: '#34d399',
              endColor: '#fbbf24',
              isDirect: true,
            });
          });
        });
      });
    }

    // 2. If H4 is active
    if (isH4) {
      const curH4 = h4Visions.find((v) => v.id === activeCascadeId);
      const parentH5 = h5Purposes.find(
        (p) => p.id === curH4?.parentId || (curH4?.lifeDomain && p.lifeDomain === curH4.lifeDomain)
      );
      if (parentH5) {
        connectedIds.add(parentH5.id);
        links.push({
          id: `${parentH5.id}->${activeCascadeId}`,
          fromId: parentH5.id,
          toId: activeCascadeId,
          gradientId: 'cascade-grad-gold',
          color: '#C5A47E',
          startColor: '#C5A47E',
          endColor: '#818cf8',
        });
      }

      const childH2s = h2Areas.filter(
        (a) => a.parentId === activeCascadeId || (!a.parentId && curH4?.lifeDomain && getHorizonItemDomain(a, horizonItems) === curH4.lifeDomain)
      );
      childH2s.forEach((a) => {
        connectedIds.add(a.id);
        links.push({
          id: `${activeCascadeId}->${a.id}`,
          fromId: activeCascadeId,
          toId: a.id,
          gradientId: 'cascade-grad-indigo-emerald',
          color: '#818cf8',
          startColor: '#818cf8',
          endColor: '#34d399',
        });

        const childH3s = h3Goals.filter((g) => g.parentId === a.id);
        childH3s.forEach((g) => {
          connectedIds.add(g.id);
          links.push({
            id: `${a.id}->${g.id}`,
            fromId: a.id,
            toId: g.id,
            gradientId: 'cascade-grad-emerald-sky',
            color: '#34d399',
            startColor: '#34d399',
            endColor: '#38bdf8',
          });

          const childProjs = activeProjects.filter((p) => p.goalId === g.id);
          childProjs.forEach((p) => {
            connectedIds.add(p.id);
            links.push({
              id: `${g.id}->${p.id}`,
              fromId: g.id,
              toId: p.id,
              gradientId: 'cascade-grad-sky-amber',
              color: '#38bdf8',
              startColor: '#38bdf8',
              endColor: '#fbbf24',
            });
          });
        });

        const directProjs = activeProjects.filter(
          (p) => p.areaId === a.id && (!p.goalId || !h3Goals.some((g) => g.id === p.goalId))
        );
        directProjs.forEach((p) => {
          connectedIds.add(p.id);
          links.push({
            id: `${a.id}->${p.id}`,
            fromId: a.id,
            toId: p.id,
            gradientId: 'cascade-grad-emerald-amber',
            color: '#34d399',
            startColor: '#34d399',
            endColor: '#fbbf24',
            isDirect: true,
          });
        });
      });
    }

    // 3. If H2 is active
    if (isH2) {
      const curH2 = h2Areas.find((a) => a.id === activeCascadeId);
      const parentH4 = h4Visions.find(
        (v) => v.id === curH2?.parentId || (!curH2?.parentId && v.lifeDomain === getHorizonItemDomain(curH2, horizonItems))
      );
      if (parentH4) {
        connectedIds.add(parentH4.id);
        links.push({
          id: `${parentH4.id}->${activeCascadeId}`,
          fromId: parentH4.id,
          toId: activeCascadeId,
          gradientId: 'cascade-grad-indigo-emerald',
          color: '#818cf8',
          startColor: '#818cf8',
          endColor: '#34d399',
        });

        const parentH5 = h5Purposes.find(
          (p) => p.id === parentH4.parentId || (parentH4.lifeDomain && p.lifeDomain === parentH4.lifeDomain)
        );
        if (parentH5) {
          connectedIds.add(parentH5.id);
          links.push({
            id: `${parentH5.id}->${parentH4.id}`,
            fromId: parentH5.id,
            toId: parentH4.id,
            gradientId: 'cascade-grad-gold',
            color: '#C5A47E',
            startColor: '#C5A47E',
            endColor: '#818cf8',
          });
        }
      }

      const childH3s = h3Goals.filter((g) => g.parentId === activeCascadeId);
      childH3s.forEach((g) => {
        connectedIds.add(g.id);
        links.push({
          id: `${activeCascadeId}->${g.id}`,
          fromId: activeCascadeId,
          toId: g.id,
          gradientId: 'cascade-grad-emerald-sky',
          color: '#34d399',
          startColor: '#34d399',
          endColor: '#38bdf8',
        });

        const childProjs = activeProjects.filter((p) => p.goalId === g.id);
        childProjs.forEach((p) => {
          connectedIds.add(p.id);
          links.push({
            id: `${g.id}->${p.id}`,
            fromId: g.id,
            toId: p.id,
            gradientId: 'cascade-grad-sky-amber',
            color: '#38bdf8',
            startColor: '#38bdf8',
            endColor: '#fbbf24',
          });
        });
      });

      const directProjs = activeProjects.filter(
        (p) => p.areaId === activeCascadeId && (!p.goalId || !h3Goals.some((g) => g.id === p.goalId))
      );
      directProjs.forEach((p) => {
        connectedIds.add(p.id);
        links.push({
          id: `${activeCascadeId}->${p.id}`,
          fromId: activeCascadeId,
          toId: p.id,
          gradientId: 'cascade-grad-emerald-amber',
          color: '#34d399',
          startColor: '#34d399',
          endColor: '#fbbf24',
          isDirect: true,
        });
      });
    }

    // 4. If H3 is active
    if (isH3) {
      const curH3 = h3Goals.find((g) => g.id === activeCascadeId);
      const parentH2 = h2Areas.find((a) => a.id === curH3?.parentId);
      if (parentH2) {
        connectedIds.add(parentH2.id);
        links.push({
          id: `${parentH2.id}->${activeCascadeId}`,
          fromId: parentH2.id,
          toId: activeCascadeId,
          gradientId: 'cascade-grad-emerald-sky',
          color: '#34d399',
          startColor: '#34d399',
          endColor: '#38bdf8',
        });

        const parentH4 = h4Visions.find(
          (v) => v.id === parentH2.parentId || (!parentH2.parentId && v.lifeDomain === getHorizonItemDomain(parentH2, horizonItems))
        );
        if (parentH4) {
          connectedIds.add(parentH4.id);
          links.push({
            id: `${parentH4.id}->${parentH2.id}`,
            fromId: parentH4.id,
            toId: parentH2.id,
            gradientId: 'cascade-grad-indigo-emerald',
            color: '#818cf8',
            startColor: '#818cf8',
            endColor: '#34d399',
          });

          const parentH5 = h5Purposes.find(
            (p) => p.id === parentH4.parentId || (parentH4.lifeDomain && p.lifeDomain === parentH4.lifeDomain)
          );
          if (parentH5) {
            connectedIds.add(parentH5.id);
            links.push({
              id: `${parentH5.id}->${parentH4.id}`,
              fromId: parentH5.id,
              toId: parentH4.id,
              gradientId: 'cascade-grad-gold',
              color: '#C5A47E',
              startColor: '#C5A47E',
              endColor: '#818cf8',
            });
          }
        }
      }

      const childProjs = activeProjects.filter((p) => p.goalId === activeCascadeId);
      childProjs.forEach((p) => {
        connectedIds.add(p.id);
        links.push({
          id: `${activeCascadeId}->${p.id}`,
          fromId: activeCascadeId,
          toId: p.id,
          gradientId: 'cascade-grad-sky-amber',
          color: '#38bdf8',
          startColor: '#38bdf8',
          endColor: '#fbbf24',
        });
      });
    }

    // 5. If Project is active
    if (isProj) {
      const curProj = activeProjects.find((p) => p.id === activeCascadeId);
      if (curProj?.goalId) {
        const parentH3 = h3Goals.find((g) => g.id === curProj.goalId);
        if (parentH3) {
          connectedIds.add(parentH3.id);
          links.push({
            id: `${parentH3.id}->${activeCascadeId}`,
            fromId: parentH3.id,
            toId: activeCascadeId,
            gradientId: 'cascade-grad-sky-amber',
            color: '#38bdf8',
            startColor: '#38bdf8',
            endColor: '#fbbf24',
          });

          const parentH2 = h2Areas.find((a) => a.id === parentH3.parentId);
          if (parentH2) {
            connectedIds.add(parentH2.id);
            links.push({
              id: `${parentH2.id}->${parentH3.id}`,
              fromId: parentH2.id,
              toId: parentH3.id,
              gradientId: 'cascade-grad-emerald-sky',
              color: '#34d399',
              startColor: '#34d399',
              endColor: '#38bdf8',
            });

            const parentH4 = h4Visions.find(
              (v) => v.id === parentH2.parentId || (!parentH2.parentId && v.lifeDomain === getHorizonItemDomain(parentH2, horizonItems))
            );
            if (parentH4) {
              connectedIds.add(parentH4.id);
              links.push({
                id: `${parentH4.id}->${parentH2.id}`,
                fromId: parentH4.id,
                toId: parentH2.id,
                gradientId: 'cascade-grad-indigo-emerald',
                color: '#818cf8',
                startColor: '#818cf8',
                endColor: '#34d399',
              });

              const parentH5 = h5Purposes.find(
                (p) => p.id === parentH4.parentId || (parentH4.lifeDomain && p.lifeDomain === parentH4.lifeDomain)
              );
              if (parentH5) {
                connectedIds.add(parentH5.id);
                links.push({
                  id: `${parentH5.id}->${parentH4.id}`,
                  fromId: parentH5.id,
                  toId: parentH4.id,
                  gradientId: 'cascade-grad-gold',
                  color: '#C5A47E',
                  startColor: '#C5A47E',
                  endColor: '#818cf8',
                });
              }
            }
          }
        }
      } else if (curProj?.areaId) {
        const parentH2 = h2Areas.find((a) => a.id === curProj.areaId);
        if (parentH2) {
          connectedIds.add(parentH2.id);
          links.push({
            id: `${parentH2.id}->${activeCascadeId}`,
            fromId: parentH2.id,
            toId: activeCascadeId,
            gradientId: 'cascade-grad-emerald-amber',
            color: '#34d399',
            startColor: '#34d399',
            endColor: '#fbbf24',
            isDirect: true,
          });

          const parentH4 = h4Visions.find(
            (v) => v.id === parentH2.parentId || (!parentH2.parentId && v.lifeDomain === getHorizonItemDomain(parentH2, horizonItems))
          );
          if (parentH4) {
            connectedIds.add(parentH4.id);
            links.push({
              id: `${parentH4.id}->${parentH2.id}`,
              fromId: parentH4.id,
              toId: parentH2.id,
              gradientId: 'cascade-grad-indigo-emerald',
              color: '#818cf8',
              startColor: '#818cf8',
              endColor: '#34d399',
            });

            const parentH5 = h5Purposes.find(
              (p) => p.id === parentH4.parentId || (parentH4.lifeDomain && p.lifeDomain === parentH4.lifeDomain)
            );
            if (parentH5) {
              connectedIds.add(parentH5.id);
              links.push({
                id: `${parentH5.id}->${parentH4.id}`,
                fromId: parentH5.id,
                toId: parentH4.id,
                gradientId: 'cascade-grad-gold',
                color: '#C5A47E',
                startColor: '#C5A47E',
                endColor: '#818cf8',
              });
            }
          }
        }
      }
    }

    return { activeLinks: links, activeConnectedIds: connectedIds };
  }, [activeCascadeId, h5Purposes, h4Visions, h2Areas, h3Goals, activeProjects, horizonItems]);

  // Position state for SVG connecting paths in Altitude Cascade
  const [cardsBounds, setCardsBounds] = useState<{ top: number; height: number }>({ top: 0, height: 1000 });
  const [computedLines, setComputedLines] = useState<Array<{
    id: string;
    d: string;
    gradientId: string;
    color: string;
    startColor: string;
    endColor: string;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    isDirect?: boolean;
  }>>([]);

  useEffect(() => {
    if (mapLayout !== 'altitude-cascade' || activeLinks.length === 0 || !cascadeContainerRef.current) {
      setComputedLines([]);
      return;
    }

    const updateLinePositions = () => {
      const container = cascadeContainerRef.current;
      if (!container) return;
      const cRect = container.getBoundingClientRect();

      // Measure the visible vertical window of the kanban cards area (scroll containers)
      const scrollContainers = container.querySelectorAll<HTMLElement>('.cascade-scroll-container');
      let minCardsTop = 0;
      let maxCardsBottom = cRect.height;

      if (scrollContainers.length > 0) {
        let minT = Infinity;
        let maxB = -Infinity;
        scrollContainers.forEach((sc) => {
          const scRect = sc.getBoundingClientRect();
          const topRel = scRect.top - cRect.top;
          const bottomRel = scRect.bottom - cRect.top;
          if (topRel < minT) minT = topRel;
          if (bottomRel > maxB) maxB = bottomRel;
        });

        if (minT !== Infinity && maxB !== -Infinity) {
          minCardsTop = Math.max(0, minT);
          maxCardsBottom = maxB;
          setCardsBounds({
            top: minCardsTop,
            height: Math.max(0, maxCardsBottom - minCardsTop),
          });
        }
      }

      const newLines: Array<{
        id: string;
        d: string;
        gradientId: string;
        color: string;
        startColor: string;
        endColor: string;
        startX: number;
        startY: number;
        endX: number;
        endY: number;
        isDirect?: boolean;
      }> = [];

      activeLinks.forEach((link) => {
        const fromEl = container.querySelector<HTMLElement>(`[data-cascade-id="${link.fromId}"]`);
        const toEl = container.querySelector<HTMLElement>(`[data-cascade-id="${link.toId}"]`);

        if (!fromEl || !toEl) return;

        const fromScrollParent = fromEl.closest('.cascade-scroll-container') as HTMLElement | null;
        const toScrollParent = toEl.closest('.cascade-scroll-container') as HTMLElement | null;

        const fromRect = fromEl.getBoundingClientRect();
        const toRect = toEl.getBoundingClientRect();

        let startX = 0;
        let startY = fromRect.top + fromRect.height / 2 - cRect.top;
        let endX = 0;
        let endY = toRect.top + toRect.height / 2 - cRect.top;

        // Skip only if BOTH endpoints are completely outside the cards view on the same side
        // (if both are far above or both are far below, the line never enters the cards view)
        if (
          (startY < minCardsTop - 50 && endY < minCardsTop - 50) ||
          (startY > maxCardsBottom + 50 && endY > maxCardsBottom + 50)
        ) {
          return;
        }

        if (fromRect.left < toRect.left) {
          // Left-to-right columns (tucked slightly under cards)
          startX = fromRect.right - cRect.left - 4;
          endX = toRect.left - cRect.left + 4;
        } else if (fromRect.left > toRect.left) {
          // Right-to-left
          startX = fromRect.left - cRect.left + 4;
          endX = toRect.right - cRect.left - 4;
        } else {
          // Same column (H5 to H4 in Col 1)
          startX = fromRect.right - cRect.left - 16;
          startY = fromRect.bottom - cRect.top - 4;
          endX = toRect.right - cRect.left - 16;
          endY = toRect.top - cRect.top + 4;
        }

        const dx = Math.max(20, Math.abs(endX - startX) * 0.45);
        const d = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

        newLines.push({
          id: link.id,
          d,
          gradientId: link.gradientId,
          color: link.color,
          startColor: link.startColor,
          endColor: link.endColor,
          startX,
          startY,
          endX,
          endY,
          isDirect: link.isDirect,
        });
      });

      setComputedLines(newLines);
    };

    const frameId = requestAnimationFrame(updateLinePositions);

    const handleResize = () => {
      updateLinePositions();
    };

    const handleRecompute = () => {
      updateLinePositions();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);
    window.addEventListener('cascade-recompute-lines', handleRecompute);

    const observer = new ResizeObserver(handleResize);
    if (cascadeContainerRef.current) {
      observer.observe(cascadeContainerRef.current);
    }

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
      window.removeEventListener('cascade-recompute-lines', handleRecompute);
      observer.disconnect();
    };
  }, [activeLinks, mapLayout, cascadeFilteredData, hoveredCascadeItemId, selectedCascadeItem]);

  // Auto-scroll connected items into view in their respective scrollable column containers (excluding the list on which mouse is hovering)
  useEffect(() => {
    if (mapLayout !== 'altitude-cascade' || !activeCascadeId || !cascadeContainerRef.current) return;

    const container = cascadeContainerRef.current;

    // In horizon kanban view, don't try to keep H5 card in focus, prioritize H4 card
    const h5IdSet = new Set(h5Purposes.map((p) => p.id));
    const h4IdSet = new Set(h4Visions.map((v) => v.id));

    // Exclude H5 cards from auto-scroll targeting completely so H5 does not hijack focus
    const targetIds = Array.from(activeConnectedIds).filter((id) => !h5IdSet.has(id));
    if (targetIds.length === 0) return;

    // Identify the scrollable list container on which the mouse is currently hovering (if any)
    let hoveredScrollParent: HTMLElement | null = null;
    if (hoveredCascadeItemId) {
      const hoveredEl = container.querySelector<HTMLElement>(`[data-cascade-id="${hoveredCascadeItemId}"]`);
      hoveredScrollParent = hoveredEl?.closest('.cascade-scroll-container') as HTMLElement | null;
    }

    // Sort targetIds so that H4 items are prioritized first when scrolling
    const prioritizedIds = [...targetIds].sort((a, b) => {
      const aIsH4 = h4IdSet.has(a);
      const bIsH4 = h4IdSet.has(b);
      if (aIsH4 && !bIsH4) return -1;
      if (!aIsH4 && bIsH4) return 1;
      return 0;
    });

    const scrolledContainers = new Set<HTMLElement>();

    prioritizedIds.forEach((id) => {
      // Never auto-scroll the hovered item itself
      if (hoveredCascadeItemId && id === hoveredCascadeItemId) return;

      const el = container.querySelector<HTMLElement>(`[data-cascade-id="${id}"]`);
      if (el) {
        const scrollParent = el.closest('.cascade-scroll-container') as HTMLElement | null;
        if (scrollParent) {
          // If this scroll container was already scrolled for a higher-priority item (e.g. H4), don't scroll it again
          if (scrolledContainers.has(scrollParent)) {
            return;
          }

          // Do not auto scroll the list on which the mouse is hovering
          const isHoveredList =
            (hoveredScrollParent && (scrollParent === hoveredScrollParent || scrollParent.contains(hoveredScrollParent))) ||
            (typeof scrollParent.matches === 'function' && scrollParent.matches(':hover')) ||
            (scrollParent.parentElement && typeof scrollParent.parentElement.matches === 'function' && scrollParent.parentElement.matches(':hover'));

          if (isHoveredList) {
            return;
          }

          const parentRect = scrollParent.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();

          const isAbove = elRect.top < parentRect.top + 16;
          const isBelow = elRect.bottom > parentRect.bottom - 16;

          if (isAbove || isBelow) {
            scrolledContainers.add(scrollParent);
            el.scrollIntoView({
              behavior: 'smooth',
              block: 'nearest',
              inline: 'nearest'
            });
          }
        }
      }
    });

    // Smoothly recompute SVG connecting line paths during scrolling animation
    let animStart = performance.now();
    let animFrame: number;

    const tick = (now: number) => {
      window.dispatchEvent(new CustomEvent('cascade-recompute-lines'));
      if (now - animStart < 400) {
        animFrame = requestAnimationFrame(tick);
      }
    };
    animFrame = requestAnimationFrame(tick);

    return () => {
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [activeCascadeId, activeConnectedIds, mapLayout, hoveredCascadeItemId, h5Purposes, h4Visions]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* GRAPH VIEW: CENTRAL H5 NODE GRAPH */}
      {mapLayout === 'graph-view' ? (
        <div 
          className="space-y-6 sm:space-y-12 transition-transform origin-top-left"
          style={{ transform: zoomScale !== 100 ? `scale(${zoomScale / 100})` : undefined }}
        >
          {graphData.map(({ purpose, visions }) => {
            const isH5Collapsed = collapsedNodes[purpose.id];
            const h5Matched = matchesSearch(purpose.title, purpose.description);

            return (
              <div
                key={purpose.id}
                className="bg-[#121212] rounded-2xl sm:rounded-3xl border border-[#262626] p-3 sm:p-8 shadow-xl relative overflow-hidden"
              >
                {/* Background Ambient Glow */}
                <div className="absolute -right-20 -top-20 w-80 h-80 bg-[#C5A47E]/5 rounded-full blur-3xl pointer-events-none opacity-30 sm:opacity-100" />

                {/* ==================================================================== */}
                {/* CENTRAL ROOT NODE: HORIZON 5 PURPOSE & PRINCIPLES (50,000+ FT)       */}
                {/* ==================================================================== */}
                <div className="relative z-10 flex flex-col items-center text-center max-w-4xl mx-auto mb-4 sm:mb-10">
                  
                  {/* Central Node Card */}
                  <div
                    className={`w-full max-w-2xl bg-[#181818] rounded-xl sm:rounded-2xl border-2 p-3 sm:p-6 shadow-xl transition-all ${
                      h5Matched
                        ? 'border-[#C5A47E] shadow-[#C5A47E]/10'
                        : 'border-[#333] opacity-60'
                    }`}
                  >
                    {/* Top Altitude Badge & Controls (Clickable header blank space toggles collapse) */}
                    <div 
                      onClick={() => toggleCollapse(purpose.id)}
                      className="flex items-center justify-between gap-2 sm:gap-3 mb-2 sm:mb-3 cursor-pointer select-none group/h5header hover:opacity-90 transition-opacity"
                      title="Click header to collapse / expand tree"
                    >
                      <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#C5A47E]/15 border border-[#C5A47E]/40 text-[#C5A47E] text-[9px] sm:text-xs font-extrabold uppercase font-mono tracking-wider">
                        <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-pulse shrink-0" />
                        <span className="sm:hidden">H5 • Purpose (50k+ ft)</span>
                        <span className="hidden sm:inline">Central Root • Horizon 5 • Purpose & Principles (50,000+ ft)</span>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-1.5" onClick={(e) => e.stopPropagation()}>
                        {purpose.id !== 'virtual-h5' && (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCompleteHorizonItem(purpose);
                              }}
                              className="p-1 sm:p-1.5 text-gray-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                              title="Mark H5 Purpose Done"
                              aria-label="Mark H5 Purpose Done"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenEditModal(purpose);
                              }}
                              className="p-1 sm:p-1.5 text-gray-400 hover:text-[#C5A47E] hover:bg-[#222] rounded-lg transition-colors cursor-pointer"
                              title="Edit H5 Purpose"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeletePrompt(purpose);
                              }}
                              className="p-1 sm:p-1.5 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                              title="Delete H5 Purpose"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCollapse(purpose.id);
                          }}
                          className="p-1 sm:p-1.5 text-gray-400 hover:text-white hover:bg-[#222] rounded-lg transition-colors cursor-pointer"
                          title={isH5Collapsed ? 'Expand Tree' : 'Collapse Tree'}
                        >
                          {isH5Collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* H5 Title */}
                    <h2 className="text-base sm:text-2xl font-black text-white font-serif tracking-tight leading-snug">
                      {purpose.title}
                    </h2>

                    {/* H5 Description */}
                    {purpose.description && (
                      <p className="text-xs sm:text-sm text-gray-400 mt-1.5 sm:mt-2.5 leading-relaxed line-clamp-3 sm:line-clamp-none">
                        {purpose.description}
                      </p>
                    )}

                    {/* H5 Guiding Key Results / Principles */}
                    {purpose.keyResults && purpose.keyResults.length > 0 && (
                      <div className="mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-[#262626] text-left">
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#C5A47E] uppercase tracking-wider font-mono">
                          Guiding Core Principles:
                        </span>
                        <div className="flex flex-wrap gap-1 sm:gap-1.5 mt-1 sm:mt-1.5">
                          {purpose.keyResults.map((kr, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] sm:text-[11px] px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#141414] border border-[#282828] text-gray-300"
                            >
                              ✦ {kr}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Root Action Footer: Add H4 Daughter */}
                    <div className="mt-2.5 sm:mt-4 pt-2 sm:pt-3 border-t border-[#262626] flex items-center justify-between text-xs">
                      <span className="text-gray-400 font-mono text-[9px] sm:text-[11px]">
                        {visions.length} Vision{visions.length === 1 ? '' : 's'} (H4)
                      </span>
                      <button
                        onClick={() => onOpenAddModal(4, purpose.id)}
                        className="px-2 sm:px-3 py-1 sm:py-1.5 bg-[#C5A47E] hover:bg-[#b8946e] text-black font-bold rounded-lg sm:rounded-xl flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs transition-all cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        <span className="sm:hidden">Vision</span>
                        <span className="hidden sm:inline">Add H4 Vision Node</span>
                      </button>
                    </div>

                  </div>

                  {/* Vertical Trunk Line from H5 to H4 Visions */}
                  {!isH5Collapsed && visions.length > 0 && (
                    <div className="flex flex-col items-center mt-2 sm:mt-3 -mb-3 sm:-mb-4">
                      <div className="w-0.5 h-5 sm:h-8 bg-gradient-to-b from-[#C5A47E] to-indigo-500" />
                      <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-indigo-500 shadow-sm" />
                    </div>
                  )}

                </div>

                {/* ==================================================================== */}
                {/* LEVEL 1 DAUGHTER NODES: HORIZON 4 VISIONS (40,000 FT)                */}
                {/* ==================================================================== */}
                {!isH5Collapsed && (
                  <div className="space-y-4 sm:space-y-12">
                    {visions.length === 0 ? (
                      <div className="text-center py-5 sm:py-8 bg-[#161616] rounded-xl sm:rounded-2xl border border-dashed border-[#282828] max-w-lg mx-auto p-3 sm:p-4">
                        <Eye className="w-6 h-6 sm:w-8 sm:h-8 text-indigo-400 mx-auto opacity-50 mb-1.5 sm:mb-2" />
                        <p className="text-xs text-gray-400">No Horizon 4 Visions anchored to this purpose yet.</p>
                        <button
                          onClick={() => onOpenAddModal(4, purpose.id)}
                          className="mt-2.5 px-2.5 sm:px-3 py-1 sm:py-1.5 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/50 rounded-lg sm:rounded-xl text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add H4 Vision (3-5 Years)</span>
                        </button>
                      </div>
                    ) : (
                      visions.map(({ vision, areas }) => {
                        const isH4Collapsed = collapsedNodes[vision.id];
                        const h4Matched = matchesSearch(vision.title, vision.description);

                        return (
                          <div
                            key={vision.id}
                            className="bg-[#161616] rounded-xl sm:rounded-2xl border border-indigo-950/80 p-2.5 sm:p-6 relative shadow-lg"
                          >
                            {/* H4 Vision Node Card Header (Clickable blank space toggles collapse) */}
                            <div 
                              onClick={() => toggleCollapse(vision.id)}
                              className="flex flex-col md:flex-row md:items-start justify-between gap-2.5 sm:gap-4 pb-2.5 sm:pb-4 border-b border-[#242424] cursor-pointer select-none group/h4header hover:bg-white/[0.02] -m-2.5 sm:-m-6 p-2.5 sm:p-6 mb-0 rounded-t-xl sm:rounded-t-2xl transition-colors"
                              title="Click header blank space to expand / collapse H4 Vision"
                            >
                              <div className="space-y-1 sm:space-y-1.5 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                  <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full bg-indigo-950/80 border border-indigo-700/50 text-indigo-300 text-[9px] sm:text-[10px] font-extrabold font-mono uppercase tracking-wider flex items-center gap-1">
                                    <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                                    <span className="sm:hidden">H4 • 40k ft</span>
                                    <span className="hidden sm:inline">H4 Daughter Node • 40,000 ft Vision</span>
                                  </span>

                                  {vision.lifeDomain && (
                                    <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#1e1e1e] border border-[#333] text-gray-300 text-[9px] sm:text-[10px] flex items-center gap-1 font-medium">
                                      <Tag className="w-2.5 h-2.5 text-[#C5A47E]" />
                                      <span>{vision.lifeDomain}</span>
                                    </span>
                                  )}

                                  {vision.targetDate && (
                                    <span className="text-[9px] sm:text-[10px] text-indigo-300/80 font-mono flex items-center gap-1">
                                      <Calendar className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-400" />
                                      <span>{vision.targetDate}</span>
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-sm sm:text-lg font-bold text-white font-serif">
                                  {vision.title}
                                </h3>

                                {vision.description && (
                                  <p className="text-xs text-gray-400 max-w-3xl leading-relaxed line-clamp-2 sm:line-clamp-none">
                                    {vision.description}
                                  </p>
                                )}

                                {vision.keyResults && vision.keyResults.length > 0 && (
                                  <div className="flex flex-wrap gap-1 sm:gap-1.5 pt-0.5 sm:pt-1">
                                    {vision.keyResults.map((kr, idx) => (
                                      <span
                                        key={idx}
                                        className="text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded bg-indigo-950/40 border border-indigo-800/30 text-indigo-200"
                                      >
                                        • {kr}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* H4 Controls & Daughter Add Button */}
                              <div className="flex items-center justify-between md:justify-start gap-1 sm:gap-2 shrink-0 pt-0.5 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenAddModal(2, vision.id);
                                  }}
                                  className="px-2 sm:px-3 py-1 sm:py-1.5 bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/50 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer"
                                  title="Add H2 Area daughter node"
                                >
                                  <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                  <span className="sm:hidden">Area</span>
                                  <span className="hidden sm:inline">Add H2 Area</span>
                                </button>

                                <div className="flex items-center gap-0.5 sm:gap-1">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCompleteHorizonItem(vision);
                                    }}
                                    className="p-1 sm:p-1.5 text-gray-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                                    title="Mark H4 Vision Done"
                                    aria-label="Mark H4 Vision Done"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenEditModal(vision);
                                    }}
                                    className="p-1 sm:p-1.5 text-gray-400 hover:text-indigo-300 hover:bg-[#222] rounded-lg transition-colors cursor-pointer"
                                    title="Edit H4 Vision"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeletePrompt(vision);
                                    }}
                                    className="p-1 sm:p-1.5 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                                    title="Delete H4 Vision"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleCollapse(vision.id);
                                    }}
                                    className="p-1 sm:p-1.5 text-gray-400 hover:text-white hover:bg-[#222] rounded-lg transition-colors cursor-pointer"
                                    title={isH4Collapsed ? 'Expand H2 Areas' : 'Collapse H2 Areas'}
                                  >
                                    {isH4Collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* ==================================================================== */}
                            {/* LEVEL 2 DAUGHTER NODES: HORIZON 2 AREAS OF FOCUS (20,000 FT)        */}
                            {/* ==================================================================== */}
                            {!isH4Collapsed && (
                              <div className="mt-3 sm:mt-5 space-y-3 sm:space-y-6">
                                {areas.length === 0 ? (
                                  <div className="text-center py-4 sm:py-6 bg-[#141414] rounded-xl border border-dashed border-[#242424]">
                                    <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400/50 mx-auto mb-1.5" />
                                    <p className="text-xs text-gray-500">No H2 Areas of Focus assigned to this vision.</p>
                                    <button
                                      onClick={() => onOpenAddModal(2, vision.id)}
                                      className="mt-1.5 text-xs text-emerald-400 hover:underline font-bold"
                                    >
                                      + Add H2 Area of Focus
                                    </button>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 gap-3 sm:gap-6">
                                    {areas.map(({ area, goals, directProjects }) => {
                                      const isH2Collapsed = collapsedNodes[area.id];
                                      const h2Matched = matchesSearch(area.title, area.description);

                                      return (
                                        <div
                                          key={area.id}
                                          className="bg-[#131313] rounded-xl border border-emerald-950/70 p-2.5 sm:p-5 relative shadow-md"
                                        >
                                          {/* H2 Area Node Header (Clickable blank space toggles collapse) */}
                                          <div 
                                            onClick={() => toggleCollapse(area.id)}
                                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 border-b border-[#222] cursor-pointer select-none group/h2header hover:bg-white/[0.02] -m-2.5 sm:-m-5 p-2.5 sm:p-5 mb-0 rounded-t-xl transition-colors"
                                            title="Click header blank space to expand / collapse H2 Area"
                                          >
                                            <div className="space-y-1">
                                              {(() => {
                                                const totalAreaProjects = directProjects.length + goals.reduce((acc, g) => acc + g.projects.length, 0);
                                                return (
                                                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                                    <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 text-[9px] sm:text-[10px] font-extrabold font-mono uppercase tracking-wider flex items-center gap-1">
                                                      <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                      <span className="sm:hidden">H2 • 20k ft</span>
                                                      <span className="hidden sm:inline">H2 Area • 20,000 ft</span>
                                                    </span>
                                                    {(() => {
                                                      const d = getHorizonItemDomain(area, horizonItems);
                                                      return d ? (
                                                        <span className="text-[9px] sm:text-[10px] text-gray-400 font-medium px-1.5 py-0.5 rounded bg-[#1c1c1c] border border-[#2c2c2c]">
                                                          {d}
                                                        </span>
                                                      ) : null;
                                                    })()}
                                                    <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-neutral-800/80 border border-neutral-700/50 text-gray-300 text-[9px] sm:text-[10px] font-mono flex items-center gap-1">
                                                      <span>{goals.length} {goals.length === 1 ? 'goal' : 'goals'}</span>
                                                      <span>·</span>
                                                      <span>{totalAreaProjects} {totalAreaProjects === 1 ? 'proj' : 'projects'}</span>
                                                    </span>
                                                  </div>
                                                );
                                              })()}

                                              <h4 className="text-sm sm:text-base font-bold text-white font-serif">
                                                {area.title}
                                              </h4>

                                              {area.description && (
                                                <p className="text-xs text-gray-400 leading-relaxed line-clamp-2 sm:line-clamp-none">
                                                  {area.description}
                                                </p>
                                              )}
                                            </div>

                                            {/* H2 Actions & Add Goal/Project */}
                                            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 shrink-0 pt-1 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                                              <div className="flex items-center gap-1">
                                                {/* Add H3 Goal Button */}
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onOpenAddModal(3, area.id);
                                                  }}
                                                  className="px-2 sm:px-2.5 py-1 sm:py-1.5 bg-sky-950/80 hover:bg-sky-900 text-sky-300 border border-sky-700/50 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                                  title="Add H3 Goal (1-2y) under this Area"
                                                >
                                                  <Plus className="w-3 h-3" />
                                                  <span className="sm:hidden">Goal</span>
                                                  <span className="hidden sm:inline">Add H3 Goal</span>
                                                </button>

                                                {/* Add H1 Direct Project Button */}
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleOpenAddProject(area.id, undefined);
                                                  }}
                                                  className="px-2 sm:px-2.5 py-1 sm:py-1.5 bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-700/50 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                                  title="Add Direct Project under this Area"
                                                >
                                                  <Plus className="w-3 h-3" />
                                                  <span className="sm:hidden">Proj</span>
                                                  <span className="hidden sm:inline">Add Project</span>
                                                </button>
                                              </div>

                                              <div className="flex items-center gap-0.5 sm:gap-1">
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleCompleteHorizonItem(area);
                                                  }}
                                                  className="p-1 sm:p-1.5 text-gray-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                                                  title="Mark H2 Area Done"
                                                  aria-label="Mark H2 Area Done"
                                                >
                                                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                </button>

                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onOpenEditModal(area);
                                                  }}
                                                  className="p-1 sm:p-1.5 text-gray-400 hover:text-emerald-300 hover:bg-[#202020] rounded-lg transition-colors cursor-pointer"
                                                  title="Edit H2 Area"
                                                >
                                                  <Edit3 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                </button>

                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onDeletePrompt(area);
                                                  }}
                                                  className="p-1 sm:p-1.5 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                                                  title="Delete H2 Area"
                                                >
                                                  <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                                </button>

                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleCollapse(area.id);
                                                  }}
                                                  className="p-1 sm:p-1.5 text-gray-400 hover:text-white hover:bg-[#202020] rounded-lg transition-colors cursor-pointer"
                                                  title={isH2Collapsed ? 'Expand Area Daughters' : 'Collapse Area Daughters'}
                                                >
                                                  {isH2Collapsed ? <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                                                </button>
                                              </div>
                                            </div>
                                          </div>

                                          {/* ==================================================================== */}
                                          {/* LEVEL 3 DAUGHTER NODES: H3 GOALS & H1 DIRECT PROJECTS                */}
                                          {/* ==================================================================== */}
                                          {!isH2Collapsed && (
                                            <div className="mt-2.5 sm:mt-4 space-y-2.5 sm:space-y-4">
                                              
                                              {/* 1. H3 GOALS SECTION */}
                                              {goals.map(({ goal, projects: goalProjects }) => {
                                                const isGoalCollapsed = collapsedNodes[goal.id];
                                                const goalMatched = matchesSearch(goal.title, goal.description);

                                                return (
                                                  <div
                                                    key={goal.id}
                                                    className="bg-[#161616] rounded-lg sm:rounded-xl border border-sky-950/70 p-2.5 sm:p-4 ml-1 sm:ml-4 border-l-2 sm:border-l-4 border-l-sky-500 shadow-xs"
                                                  >
                                                    {/* Goal Node Header (Clickable blank space toggles collapse) */}
                                                    <div 
                                                      onClick={() => toggleCollapse(goal.id)}
                                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 pb-1.5 sm:pb-2 border-b border-[#222] cursor-pointer select-none group/goalheader hover:bg-white/[0.02] -m-2.5 sm:-m-4 p-2.5 sm:p-4 mb-0 rounded-t-lg sm:rounded-t-xl transition-colors"
                                                      title="Click header blank space to expand / collapse H3 Goal"
                                                    >
                                                      <div className="space-y-0.5">
                                                        <div className="flex items-center gap-1.5 sm:gap-2">
                                                          <span className="px-1.5 sm:px-2 py-0.5 rounded bg-sky-950/90 border border-sky-700/50 text-sky-300 text-[9px] sm:text-[10px] font-bold font-mono uppercase flex items-center gap-1">
                                                            <Target className="w-2.5 h-2.5" />
                                                            <span className="sm:hidden">H3 • 30k ft</span>
                                                            <span className="hidden sm:inline">H3 Goal • 30,000 ft</span>
                                                          </span>
                                                          {goal.targetDate && (
                                                            <span className="text-[9px] sm:text-[10px] text-sky-400/80 font-mono">
                                                              {goal.targetDate}
                                                            </span>
                                                          )}
                                                        </div>
                                                        <h5 className="text-xs sm:text-sm font-bold text-white font-serif">
                                                          {goal.title}
                                                        </h5>
                                                        {goal.description && (
                                                          <p className="text-[10px] sm:text-[11px] text-gray-400 line-clamp-1 sm:line-clamp-2">
                                                            {goal.description}
                                                          </p>
                                                        )}
                                                      </div>

                                                      {/* Goal Action Controls */}
                                                      <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 shrink-0 pt-0.5 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleOpenAddProject(area.id, goal.id);
                                                          }}
                                                          className="px-2 py-0.5 sm:py-1 bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-700/40 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                                          title="Add Project under this Goal"
                                                        >
                                                          <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                          <span className="sm:hidden">Proj</span>
                                                          <span className="hidden sm:inline">Add Project</span>
                                                        </button>

                                                        <div className="flex items-center gap-0.5 sm:gap-1">
                                                          <button
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              handleCompleteHorizonItem(goal);
                                                            }}
                                                            className="p-1 text-gray-400 hover:text-emerald-400 hover:bg-emerald-950/40 rounded cursor-pointer transition-colors"
                                                            title="Mark Goal Done"
                                                            aria-label="Mark Goal Done"
                                                          >
                                                            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                          </button>

                                                          <button
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              onOpenEditModal(goal);
                                                            }}
                                                            className="p-1 text-gray-400 hover:text-sky-300 rounded cursor-pointer"
                                                            title="Edit Goal"
                                                          >
                                                            <Edit3 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                          </button>

                                                          <button
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              onDeletePrompt(goal);
                                                            }}
                                                            className="p-1 text-gray-400 hover:text-rose-400 rounded cursor-pointer"
                                                            title="Delete Goal"
                                                          >
                                                            <Trash2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                          </button>

                                                          {goalProjects.length > 0 && (
                                                            <button
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                toggleCollapse(goal.id);
                                                              }}
                                                              className="p-1 text-gray-400 hover:text-white rounded cursor-pointer"
                                                            >
                                                              {isGoalCollapsed ? <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
                                                            </button>
                                                          )}
                                                        </div>
                                                      </div>
                                                    </div>

                                                    {/* ==================================================================== */}
                                                    {/* LEVEL 4 DAUGHTER NODES: H1 PROJECTS UNDER GOAL                       */}
                                                    {/* ==================================================================== */}
                                                    {!isGoalCollapsed && (
                                                      <div className="mt-2 sm:mt-3 space-y-2 sm:space-y-3 pl-1 sm:pl-4 border-l border-[#262626]">
                                                        {goalProjects.length === 0 ? (
                                                          <div className="text-[10px] sm:text-[11px] text-gray-500 italic py-0.5">
                                                            No active projects linked to this goal.
                                                          </div>
                                                        ) : (
                                                          goalProjects.map(({ project, actions: projActions }) => {
                                                            const isProjCollapsed = collapsedNodes[project.id];

                                                            return (
                                                              <div
                                                                key={project.id}
                                                                className="bg-[#121212] rounded-lg sm:rounded-xl border border-amber-950/60 p-2 sm:p-3 relative shadow-xs"
                                                              >
                                                                {/* Project Node Card Header (Click to open Project Modal) */}
                                                                <div 
                                                                  onClick={() => setSelectedProjectId(project.id)}
                                                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 cursor-pointer select-none group/projheader hover:bg-white/[0.02] -m-2 sm:-m-3 p-2 sm:p-3 mb-0 rounded-lg sm:rounded-xl transition-colors"
                                                                  title="Click to open project details"
                                                                >
                                                                  <div className="space-y-0.5 sm:space-y-1">
                                                                    <div className="flex items-center gap-1.5 sm:gap-2">
                                                                      <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-700/40 text-amber-300 text-[9px] sm:text-[10px] font-bold font-mono uppercase flex items-center gap-1">
                                                                        <Briefcase className="w-2.5 h-2.5" />
                                                                        <span className="sm:hidden">H1 • 10k ft</span>
                                                                        <span className="hidden sm:inline">H1 Project • 10,000 ft</span>
                                                                      </span>
                                                                      <span className="text-[9px] sm:text-[10px] text-gray-400 font-mono">
                                                                        {projActions.length} {projActions.length === 1 ? 'Action' : 'Actions'}
                                                                      </span>
                                                                    </div>
                                                                    <h6 className="text-[11px] sm:text-xs font-bold text-gray-200">
                                                                      {project.title}
                                                                    </h6>
                                                                    {project.desiredOutcome && (
                                                                      <p className="text-[9px] sm:text-[10px] text-gray-400 italic line-clamp-1">
                                                                        Outcome: {project.desiredOutcome}
                                                                      </p>
                                                                    )}
                                                                  </div>

                                                                  {/* Project Actions & Add Next Action */}
                                                                  <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 shrink-0 pt-0.5 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                                                                    <button
                                                                      onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setQuickActionInput({ projectId: project.id, title: '' });
                                                                      }}
                                                                      className="px-1.5 sm:px-2 py-0.5 bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/40 rounded text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                                                      title="Add Next Action Leaf Node"
                                                                    >
                                                                      <Plus className="w-2.5 h-2.5" />
                                                                      <span className="sm:hidden">Act</span>
                                                                      <span className="hidden sm:inline">Add Action</span>
                                                                    </button>

                                                                    <div className="flex items-center gap-0.5">
                                                                      <button
                                                                        onClick={(e) => {
                                                                          e.stopPropagation();
                                                                          if (project.status === 'completed') {
                                                                            toggleProjectStatus(project.id, 'active');
                                                                          } else {
                                                                            setProjectToComplete(project);
                                                                          }
                                                                        }}
                                                                        className={`p-1 rounded cursor-pointer transition-colors ${
                                                                          project.status === 'completed'
                                                                            ? 'text-emerald-400 bg-emerald-950/50'
                                                                            : 'text-gray-400 hover:text-emerald-400'
                                                                        }`}
                                                                        title={project.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                                                                        aria-label={project.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                                                                      >
                                                                        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                                      </button>

                                                                      <button
                                                                        onClick={(e) => {
                                                                          e.stopPropagation();
                                                                          setProjectToDelete(project);
                                                                        }}
                                                                        className="p-1 text-gray-400 hover:text-rose-400 rounded cursor-pointer"
                                                                        title="Delete Project"
                                                                      >
                                                                        <Trash2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                                      </button>

                                                                      {projActions.length > 0 && (
                                                                        <button
                                                                          onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            toggleCollapse(project.id);
                                                                          }}
                                                                          className="p-1 text-gray-400 hover:text-white rounded cursor-pointer"
                                                                        >
                                                                          {isProjCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                                                        </button>
                                                                      )}
                                                                    </div>
                                                                  </div>
                                                                </div>

                                                                {/* Quick Action Input field (if triggered) */}
                                                                {quickActionInput?.projectId === project.id && (
                                                                  <div className="mt-2 p-1.5 sm:p-2 bg-[#181818] rounded-lg border border-emerald-800/40 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                                    <input
                                                                      type="text"
                                                                      autoFocus
                                                                      value={quickActionInput.title}
                                                                      onChange={(e) => setQuickActionInput({ projectId: project.id, title: e.target.value })}
                                                                      onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleQuickAddAction(project.id);
                                                                        if (e.key === 'Escape') setQuickActionInput(null);
                                                                      }}
                                                                      placeholder="Enter next physical action..."
                                                                      className="flex-1 px-2 py-1 bg-[#101010] border border-[#282828] rounded text-xs text-gray-200 placeholder-gray-500 focus:outline-hidden focus:border-emerald-400"
                                                                    />
                                                                    <button
                                                                      onClick={() => handleQuickAddAction(project.id)}
                                                                      className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-black font-bold text-xs rounded transition-colors cursor-pointer"
                                                                    >
                                                                      Save
                                                                    </button>
                                                                    <button
                                                                      onClick={() => setQuickActionInput(null)}
                                                                      className="px-1.5 py-1 text-gray-400 hover:text-gray-200 text-xs cursor-pointer"
                                                                    >
                                                                      Cancel
                                                                    </button>
                                                                  </div>
                                                                )}

                                                                {/* ==================================================================== */}
                                                                {/* LEVEL 5 DAUGHTER NODES: NEXT ACTIONS (RUNWAY LEAF NODES)             */}
                                                                {/* ==================================================================== */}
                                                                {!isProjCollapsed && projActions.length > 0 && (
                                                                  <div className="mt-2 pt-1.5 border-t border-[#1e1e1e] space-y-1 pl-1 sm:pl-2">
                                                                    {projActions.map((action) => (
                                                                      <div
                                                                        key={action.id}
                                                                        className="flex items-center justify-between gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-md sm:rounded-lg border transition-all bg-[#181818] border-[#282828] hover:border-[#383838]"
                                                                      >
                                                                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                                          {/* Action Completion Checkbox */}
                                                                          <button
                                                                            onClick={() => toggleActionComplete(action.id)}
                                                                            className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded flex items-center justify-center border border-gray-500 hover:border-emerald-400 hover:bg-emerald-400/15 text-transparent hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                                                                            title="Mark complete"
                                                                            aria-label="Mark action complete"
                                                                          >
                                                                            <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
                                                                          </button>

                                                                          <span className="text-[11px] sm:text-xs truncate text-gray-300">
                                                                            {action.title}
                                                                          </span>
                                                                        </div>

                                                                        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                                                          {action.context && (
                                                                            <span className="text-[9px] sm:text-[10px] px-1 sm:px-1.5 py-0.5 rounded bg-neutral-800 text-gray-400 font-mono">
                                                                              {action.context}
                                                                            </span>
                                                                          )}
                                                                          <button
                                                                            onClick={() => {
                                                                              setActionToEdit(action);
                                                                              setActionModalOpen(true);
                                                                            }}
                                                                            className="p-0.5 text-gray-500 hover:text-gray-300 rounded cursor-pointer"
                                                                            title="Edit action details"
                                                                          >
                                                                            <Edit3 className="w-2.5 h-2.5" />
                                                                          </button>
                                                                        </div>
                                                                      </div>
                                                                    ))}
                                                                  </div>
                                                                )}

                                                              </div>
                                                            );
                                                          })
                                                        )}
                                                      </div>
                                                    )}

                                                  </div>
                                                );
                                              })}

                                              {/* 2. DIRECT H1 PROJECTS (Under H2 Area without a goal) */}
                                              {directProjects.length > 0 && (
                                                <div className="space-y-2 sm:space-y-3 pl-1 sm:pl-4 border-l-2 border-amber-800/40">
                                                  <span className="text-[9px] sm:text-[10px] font-bold text-amber-400 uppercase tracking-wider font-mono flex items-center gap-1">
                                                    <Briefcase className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                    <span>Direct Area Projects:</span>
                                                  </span>

                                                  {directProjects.map(({ project, actions: projActions }) => {
                                                    const isProjCollapsed = collapsedNodes[project.id];

                                                    return (
                                                      <div
                                                        key={project.id}
                                                        className="bg-[#141414] rounded-lg sm:rounded-xl border border-amber-950/60 p-2 sm:p-3 relative shadow-xs"
                                                      >
                                                        {/* Project Card Header (Click to open Project Modal) */}
                                                        <div 
                                                          onClick={() => setSelectedProjectId(project.id)}
                                                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 cursor-pointer select-none group/projheader hover:bg-white/[0.02] -m-2 sm:-m-3 p-2 sm:p-3 mb-0 rounded-lg sm:rounded-xl transition-colors"
                                                          title="Click to open project details"
                                                        >
                                                          <div className="space-y-0.5 sm:space-y-1">
                                                            <div className="flex items-center gap-1.5 sm:gap-2">
                                                              <span className="px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-700/40 text-amber-300 text-[9px] sm:text-[10px] font-bold font-mono uppercase flex items-center gap-1">
                                                                <Briefcase className="w-2.5 h-2.5" />
                                                                <span className="sm:hidden">H1 • 10k ft</span>
                                                                <span className="hidden sm:inline">H1 Direct Project • 10,000 ft</span>
                                                              </span>
                                                              <span className="text-[9px] sm:text-[10px] text-gray-400 font-mono">
                                                                {projActions.length} {projActions.length === 1 ? 'Action' : 'Actions'}
                                                              </span>
                                                            </div>
                                                            <h6 className="text-[11px] sm:text-xs font-bold text-gray-200">
                                                              {project.title}
                                                            </h6>
                                                            {project.desiredOutcome && (
                                                              <p className="text-[9px] sm:text-[10px] text-gray-400 italic line-clamp-1">
                                                                Outcome: {project.desiredOutcome}
                                                              </p>
                                                            )}
                                                          </div>

                                                          {/* Project Controls */}
                                                          <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 shrink-0 pt-0.5 sm:pt-0" onClick={(e) => e.stopPropagation()}>
                                                            <button
                                                              onClick={(e) => {
                                                                e.stopPropagation();
                                                                setQuickActionInput({ projectId: project.id, title: '' });
                                                              }}
                                                              className="px-1.5 sm:px-2 py-0.5 bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/40 rounded text-[10px] sm:text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                                                              title="Add Next Action Leaf Node"
                                                            >
                                                              <Plus className="w-2.5 h-2.5" />
                                                              <span className="sm:hidden">Act</span>
                                                              <span className="hidden sm:inline">Add Action</span>
                                                            </button>

                                                            <div className="flex items-center gap-0.5">
                                                              <button
                                                                onClick={(e) => {
                                                                  e.stopPropagation();
                                                                  if (project.status === 'completed') {
                                                                    toggleProjectStatus(project.id, 'active');
                                                                  } else {
                                                                    setProjectToComplete(project);
                                                                  }
                                                                }}
                                                                className={`p-1 rounded cursor-pointer transition-colors ${
                                                                  project.status === 'completed'
                                                                    ? 'text-emerald-400 bg-emerald-950/50'
                                                                    : 'text-gray-400 hover:text-emerald-400'
                                                                }`}
                                                                title={project.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                                                                aria-label={project.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                                                              >
                                                                <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                              </button>

                                                              <button
                                                                onClick={(e) => {
                                                                  e.stopPropagation();
                                                                  setProjectToDelete(project);
                                                                }}
                                                                className="p-1 text-gray-400 hover:text-rose-400 rounded cursor-pointer"
                                                                title="Delete Project"
                                                              >
                                                                <Trash2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                                              </button>

                                                              {projActions.length > 0 && (
                                                                <button
                                                                  onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleCollapse(project.id);
                                                                  }}
                                                                  className="p-1 text-gray-400 hover:text-white rounded cursor-pointer"
                                                                >
                                                                  {isProjCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                                                </button>
                                                              )}
                                                            </div>
                                                          </div>
                                                        </div>

                                                        {/* Quick Action Input field (if triggered) */}
                                                        {quickActionInput?.projectId === project.id && (
                                                          <div className="mt-2 p-1.5 sm:p-2 bg-[#181818] rounded-lg border border-emerald-800/40 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                            <input
                                                              type="text"
                                                              autoFocus
                                                              value={quickActionInput.title}
                                                              onChange={(e) => setQuickActionInput({ projectId: project.id, title: e.target.value })}
                                                              onKeyDown={(e) => {
                                                                if (e.key === 'Enter') handleQuickAddAction(project.id);
                                                                if (e.key === 'Escape') setQuickActionInput(null);
                                                              }}
                                                              placeholder="Enter next physical action..."
                                                              className="flex-1 px-2 py-1 bg-[#101010] border border-[#282828] rounded text-xs text-gray-200 placeholder-gray-500 focus:outline-hidden focus:border-emerald-400"
                                                            />
                                                            <button
                                                              onClick={() => handleQuickAddAction(project.id)}
                                                              className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-black font-bold text-xs rounded transition-colors cursor-pointer"
                                                            >
                                                              Save
                                                            </button>
                                                            <button
                                                              onClick={() => setQuickActionInput(null)}
                                                              className="px-1.5 py-1 text-gray-400 hover:text-gray-200 text-xs cursor-pointer"
                                                            >
                                                              Cancel
                                                            </button>
                                                          </div>
                                                        )}

                                                        {/* Leaf Next Actions */}
                                                        {!isProjCollapsed && projActions.length > 0 && (
                                                          <div className="mt-2 pt-1.5 border-t border-[#1e1e1e] space-y-1 pl-1 sm:pl-2">
                                                            {projActions.map((action) => (
                                                              <div
                                                                key={action.id}
                                                                className="flex items-center justify-between gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-md sm:rounded-lg border transition-all bg-[#181818] border-[#282828] hover:border-[#383838]"
                                                              >
                                                                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                                                  <button
                                                                    onClick={() => toggleActionComplete(action.id)}
                                                                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded flex items-center justify-center border border-gray-500 hover:border-emerald-400 hover:bg-emerald-400/15 text-transparent hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                                                                    title="Mark complete"
                                                                    aria-label="Mark action complete"
                                                                  >
                                                                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
                                                                  </button>
                                                                  <span className="text-[11px] sm:text-xs truncate text-gray-300">
                                                                    {action.title}
                                                                  </span>
                                                                </div>

                                                                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                                                  {action.context && (
                                                                    <span className="text-[9px] sm:text-[10px] px-1 sm:px-1.5 py-0.5 rounded bg-neutral-800 text-gray-400 font-mono">
                                                                      {action.context}
                                                                    </span>
                                                                  )}
                                                                  <button
                                                                    onClick={() => {
                                                                      setActionToEdit(action);
                                                                      setActionModalOpen(true);
                                                                    }}
                                                                    className="p-0.5 text-gray-500 hover:text-gray-300 rounded cursor-pointer"
                                                                  >
                                                                    <Edit3 className="w-2.5 h-2.5" />
                                                                  </button>
                                                                </div>
                                                              </div>
                                                            ))}
                                                          </div>
                                                        )}

                                                      </div>
                                                    );
                                                  })}
                                                </div>
                                              )}

                                            </div>
                                          )}

                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                          </div>
                        );
                      })
                    )}
                  </div>
                )}

              </div>
            );
          })}
        </div>
      ) : (
        /* ALTITUDE CASCADE VIEW (LINEAR STACK WITH FOCUS MODE & CONNECTING LINES) */
        <div className="space-y-4">
          {/* Focus Filter Active Notification Header */}
          {selectedCascadeItem && cascadeFilteredData.selectedItem && (
            <div className="bg-[#181818] border border-[#C5A47E]/40 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-[#C5A47E]/20 text-[#C5A47E] border border-[#C5A47E]/40">
                  <Filter className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">Focus Mode Active:</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#262626] text-[#C5A47E] font-bold font-mono border border-[#383838]">
                      {cascadeFilteredData.selectedItem.type}
                    </span>
                  </div>
                  <p className="text-xs text-gray-300 font-medium">
                    Showing only downstream children of <span className="text-white font-bold underline decoration-[#C5A47E]">"{cascadeFilteredData.selectedItem.title}"</span>. Click item again or reset below.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCascadeItem(null)}
                className="px-3 py-1.5 bg-[#222] hover:bg-[#2c2c2c] text-gray-200 border border-[#3a3a3a] hover:border-gray-500 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0"
              >
                Clear Focus Filter (Show All)
              </button>
            </div>
          )}

          {/* 4-Column Cascade Layout with Active Connecting SVG Overlay */}
          <div ref={cascadeContainerRef} className="relative grid grid-cols-1 lg:grid-cols-4 gap-6 isolate">
            
            {/* SVG Connecting Lines Overlay - Rendered under cards (z-10) and clipped strictly to cards view */}
            {computedLines.length > 0 && (
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-hidden hidden lg:block">
                <defs>
                  <clipPath id="cascade-cards-view-clip">
                    <rect x="0" y={cardsBounds.top} width="100%" height={cardsBounds.height} />
                  </clipPath>
                  <linearGradient id="cascade-grad-gold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#C5A47E" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#818cf8" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="cascade-grad-indigo-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#818cf8" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#34d399" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="cascade-grad-gold-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#C5A47E" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#34d399" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="cascade-grad-emerald-sky" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="cascade-grad-sky-amber" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="cascade-grad-emerald-amber" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.9" />
                  </linearGradient>
                  <filter id="cascade-line-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="1.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <g clipPath="url(#cascade-cards-view-clip)">
                  {computedLines.map((line) => (
                    <g key={line.id}>
                      {/* Subtler outer ambient glow */}
                      <path
                        d={line.d}
                        fill="none"
                        stroke={'url(#' + line.gradientId + ')'}
                        strokeWidth="3.5"
                        strokeOpacity="0.12"
                        filter="url(#cascade-line-glow)"
                        strokeLinecap="round"
                      />
                      {/* Solid, thinner, refined core connecting line */}
                      <path
                        d={line.d}
                        fill="none"
                        stroke={'url(#' + line.gradientId + ')'}
                        strokeWidth="1.25"
                        strokeOpacity="0.75"
                        strokeLinecap="round"
                        className="transition-all duration-200"
                      />
                      {/* Subtle terminal origin node dot */}
                      <circle cx={line.startX} cy={line.startY} r="2.5" fill={line.startColor} fillOpacity="0.85" />
                      {/* Subtle terminal target node dot */}
                      <circle cx={line.endX} cy={line.endY} r="2.5" fill={line.endColor} fillOpacity="0.85" />
                    </g>
                  ))}
                </g>
              </svg>
            )}

            {/* Column 1: Horizon 5 & 4 */}
            <div className="space-y-3 flex flex-col">
              <div className="bg-[#141414] rounded-2xl border border-[#262626] px-4 py-3 h-[72px] flex items-center justify-between shadow-md shrink-0 relative z-20">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-1.5 rounded-lg bg-[#C5A47E]/20 text-[#C5A47E] border border-[#C5A47E]/30 shrink-0">
                    <Compass className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-white font-serif uppercase tracking-wider truncate" title="H5 Purpose & H4 Vision">
                      H5 Purpose & H4 Vision
                    </h3>
                    <span className="text-[10px] text-[#C5A47E] font-mono block truncate">50k+ & 40k ft</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenAddModal(4)}
                  className="p-1.5 text-gray-400 hover:text-[#C5A47E] hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0 ml-1"
                  title="Add Vision"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="cascade-scroll-container no-scrollbar space-y-3 max-h-[620px] overflow-y-auto scroll-smooth">
                {cascadeFilteredData.h5s.length > 0 && (
                  <div className="flex items-center gap-2 pb-0.5 px-1">
                    <span className="text-[10px] font-bold text-[#C5A47E]/80 font-mono uppercase tracking-wider">
                      H5 Purpose ({cascadeFilteredData.h5s.length})
                    </span>
                    <div className="flex-1 h-px bg-[#C5A47E]/15" />
                  </div>
                )}

                {cascadeFilteredData.h5s.map((p) => {
                  const isSelected = selectedCascadeItem?.id === p.id && selectedCascadeItem.type === 'h5';
                  const isHovered = hoveredCascadeItemId === p.id;
                  const isConnected = activeConnectedIds.has(p.id);
                  const linkedVisions = cascadeFilteredData.h4s.filter((v) => v.parentId === p.id);

                  return (
                    <div
                      key={p.id}
                      data-cascade-id={p.id}
                      onMouseEnter={() => setHoveredCascadeItemId(p.id)}
                      onMouseLeave={() => setHoveredCascadeItemId(null)}
                      onClick={() => handleCascadeItemClick(p.id, 'h5')}
                      className={'rounded-2xl p-3 sm:p-3.5 space-y-1.5 cursor-pointer transition-all duration-200 relative z-20 ' + (
                        isSelected
                          ? 'bg-[#1a1714] border-2 border-[#C5A47E] shadow-lg shadow-[#C5A47E]/15 ring-2 ring-[#C5A47E]/30'
                          : isHovered
                          ? 'bg-[#181612] border-2 border-[#C5A47E] shadow-md shadow-[#C5A47E]/10'
                          : isConnected
                          ? 'bg-[#161410] border-2 border-[#C5A47E]/80 shadow-xs'
                          : 'bg-[#141414] border border-[#262626] hover:border-[#C5A47E]/60'
                      )}
                      title={isSelected ? 'Click to unselect / show all' : 'Click to isolate and show only its children'}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-[#C5A47E] uppercase font-mono">
                        <span className="flex items-center gap-1.5 truncate">
                          {(isSelected || isHovered || isConnected) && <span className="w-2 h-2 rounded-full bg-[#C5A47E] animate-pulse shrink-0" />}
                          <span className="truncate">{isSelected ? '✓ Selected H5' : isConnected ? '🔗 Linked H5' : 'H5 Purpose'}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleCompleteHorizonItem(p)}
                            className="p-1 text-gray-400 hover:text-emerald-400 rounded transition-colors cursor-pointer"
                            title="Mark H5 Purpose Done"
                            aria-label="Mark H5 Purpose Done"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onOpenEditModal(p)}
                            className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                            title="Edit H5 Purpose"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onDeletePrompt(p)}
                            className="p-1 text-gray-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                            title="Delete H5 Purpose"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <h4 className="text-xs font-bold text-white font-serif">{p.title}</h4>
                      {p.description && <p className="text-[11px] text-gray-400 line-clamp-2">{p.description}</p>}

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#222]" onClick={(e) => e.stopPropagation()}>
                        <span className="text-gray-500 text-[10px]">Visions</span>
                        <button
                          onClick={() => onOpenAddModal(4, p.id)}
                          className="group/btn px-1.5 py-0.5 rounded-md bg-indigo-950/90 hover:bg-indigo-900 border border-indigo-800/50 hover:border-indigo-600 text-indigo-300 font-mono text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Add H4 Vision under this Purpose"
                        >
                          <Eye className="w-2.5 h-2.5 shrink-0" />
                          <span>{linkedVisions.length}</span>
                          <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Vision</span>
                          <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                        </button>
                      </div>

                      <div className="text-[10px] text-gray-500 pt-0.5 flex items-center justify-between border-t border-[#1e1e1e]">
                        <span>{isSelected ? 'Showing linked visions & areas' : 'Click to isolate children'}</span>
                        <ArrowRight className={'w-3 h-3 text-[#C5A47E] transition-transform ' + (isSelected || isHovered ? 'translate-x-1' : '')} />
                      </div>
                    </div>
                  );
                })}

                {cascadeFilteredData.h4s.length > 0 && (
                  <div className="flex items-center gap-2 pt-1 pb-0.5 px-1">
                    <span className="text-[10px] font-bold text-indigo-400 font-mono uppercase tracking-wider">
                      H4 Vision ({cascadeFilteredData.h4s.length})
                    </span>
                    <div className="flex-1 h-px bg-indigo-950/60" />
                  </div>
                )}

                {cascadeFilteredData.h4s.map((v) => {
                  const isSelected = selectedCascadeItem?.id === v.id && selectedCascadeItem.type === 'h4';
                  const isHovered = hoveredCascadeItemId === v.id;
                  const isConnected = activeConnectedIds.has(v.id);
                  const linkedAreas = cascadeFilteredData.h2s.filter((a) => a.parentId === v.id);

                  return (
                    <div
                      key={v.id}
                      data-cascade-id={v.id}
                      onMouseEnter={() => setHoveredCascadeItemId(v.id)}
                      onMouseLeave={() => setHoveredCascadeItemId(null)}
                      onClick={() => handleCascadeItemClick(v.id, 'h4')}
                      className={'rounded-2xl p-4 space-y-2 cursor-pointer transition-all duration-200 relative z-20 ' + (
                        isSelected
                          ? 'bg-[#141624] border-2 border-indigo-500 shadow-lg shadow-indigo-500/20 ring-2 ring-indigo-500/30'
                          : isHovered
                          ? 'bg-[#121528] border-2 border-indigo-400 shadow-md shadow-indigo-500/10'
                          : isConnected
                          ? 'bg-[#111320] border-2 border-indigo-500/80 shadow-xs'
                          : 'bg-[#141414] border border-indigo-950/60 hover:border-indigo-700/60'
                      )}
                      title={isSelected ? 'Click to unselect / show all' : 'Click to isolate and show only its children'}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-indigo-400 uppercase font-mono">
                        <span className="flex items-center gap-1.5 truncate">
                          {(isSelected || isHovered || isConnected) && <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse shrink-0" />}
                          <span className="truncate">{isSelected ? '✓ Selected H4' : isConnected ? '🔗 Linked H4' : 'H4 Vision'}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleCompleteHorizonItem(v)}
                            className="p-1 text-gray-400 hover:text-emerald-400 rounded transition-colors cursor-pointer"
                            title="Mark H4 Vision Done"
                            aria-label="Mark H4 Vision Done"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onOpenEditModal(v)}
                            className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                            title="Edit H4 Vision"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onDeletePrompt(v)}
                            className="p-1 text-gray-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                            title="Delete H4 Vision"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <h4 className="text-xs font-bold text-white font-serif">{v.title}</h4>
                      {(() => {
                        const parentH5 = getH4Parent(v);
                        return parentH5 ? (
                          <div className="text-[10px] text-[#C5A47E] flex items-center gap-1 font-medium truncate" title={`Parent Purpose: ${parentH5.title}`}>
                            <Compass className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{parentH5.title}</span>
                          </div>
                        ) : null;
                      })()}

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#222]" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[10px] text-indigo-300/80 font-mono truncate">{v.targetDate ? `Target: ${v.targetDate}` : 'Areas of Focus'}</span>
                        <button
                          onClick={() => onOpenAddModal(2, v.id)}
                          className="group/btn px-1.5 py-0.5 rounded-md bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-800/50 hover:border-emerald-600 text-emerald-300 font-mono text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                          title="Add H2 Area under this Vision"
                        >
                          <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                          <span>{linkedAreas.length}</span>
                          <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Area</span>
                          <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                        </button>
                      </div>

                      <div className="text-[10px] text-gray-500 pt-0.5 flex items-center justify-between border-t border-[#1e1e1e]">
                        <span>{isSelected ? 'Showing linked areas & goals' : 'Click to isolate children'}</span>
                        <ArrowRight className={'w-3 h-3 text-indigo-400 transition-transform ' + (isSelected || isHovered ? 'translate-x-1' : '')} />
                      </div>
                    </div>
                  );
                })}

                {cascadeFilteredData.h5s.length === 0 && cascadeFilteredData.h4s.length === 0 && (
                  <div className="p-4 bg-[#141414] rounded-2xl border border-dashed border-[#262626] text-center text-xs text-gray-500">
                    No H5 Purposes or H4 Visions matching filter.
                  </div>
                )}
              </div>
            </div>

            {/* Column 2: Horizon 2 (Areas of Focus) */}
            <div className="space-y-3 flex flex-col">
              <div className="bg-[#141414] rounded-2xl border border-[#262626] px-4 py-3 h-[72px] flex items-center justify-between shadow-md shrink-0 relative z-20">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-1.5 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/40 shrink-0">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-white font-serif uppercase tracking-wider truncate" title="H2 • Areas of Focus">
                      H2 • Areas of Focus
                    </h3>
                    <span className="text-[10px] text-emerald-400/90 font-mono block truncate">20,000 ft Roles</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenAddModal(2)}
                  className="p-1.5 text-gray-400 hover:text-emerald-400 hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0 ml-1"
                  title="Add Area of Focus"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="cascade-scroll-container no-scrollbar space-y-3 max-h-[620px] overflow-y-auto scroll-smooth">
                {cascadeFilteredData.h2s.length === 0 ? (
                  <div className="p-4 bg-[#141414] rounded-2xl border border-dashed border-[#262626] text-center text-xs text-gray-500">
                    {selectedCascadeItem ? 'No linked H2 Areas found under selected item.' : 'No H2 Areas of Focus found.'}
                  </div>
                ) : (
                  cascadeFilteredData.h2s.map((area) => {
                    const isSelected = selectedCascadeItem?.id === area.id && selectedCascadeItem.type === 'h2';
                    const isHovered = hoveredCascadeItemId === area.id;
                    const isConnected = activeConnectedIds.has(area.id);

                    const linkedGoals = cascadeFilteredData.h3s.filter((g) => g.parentId === area.id);
                    const linkedGoalIds = new Set(linkedGoals.map((g) => g.id));
                    const linkedProjects = cascadeFilteredData.projects.filter(
                      (p) => p.areaId === area.id || (p.goalId && linkedGoalIds.has(p.goalId))
                    );

                    return (
                      <div
                        key={area.id}
                        data-cascade-id={area.id}
                        onMouseEnter={() => setHoveredCascadeItemId(area.id)}
                        onMouseLeave={() => setHoveredCascadeItemId(null)}
                        onClick={() => handleCascadeItemClick(area.id, 'h2')}
                        className={'rounded-2xl p-4 space-y-2.5 cursor-pointer transition-all duration-200 relative z-20 ' + (
                          isSelected
                            ? 'bg-[#121c16] border-2 border-emerald-500 shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-500/30'
                            : isHovered
                            ? 'bg-[#101a14] border-2 border-emerald-400 shadow-md shadow-emerald-500/10'
                            : isConnected
                            ? 'bg-[#0f1712] border-2 border-emerald-500/80 shadow-xs'
                            : 'bg-[#141414] border border-[#262626] hover:border-emerald-700/60'
                        )}
                        title={isSelected ? 'Click to unselect / show all' : 'Click to isolate and show only its children'}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-emerald-400 uppercase font-mono">
                          <span className="flex items-center gap-1.5 truncate">
                            {(isSelected || isHovered || isConnected) && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />}
                            <span className="truncate">{isSelected ? '✓ Selected H2 Area' : isConnected ? '🔗 Linked H2' : 'Horizon 2 Area'}</span>
                          </span>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleCompleteHorizonItem(area)}
                              className="p-1 text-gray-400 hover:text-emerald-400 rounded transition-colors cursor-pointer"
                              title="Mark H2 Area Done"
                              aria-label="Mark H2 Area Done"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onOpenEditModal(area)}
                              className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                              title="Edit H2 Area"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onDeletePrompt(area)}
                              className="p-1 text-gray-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                              title="Delete H2 Area"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        
                        <h4 className="text-xs font-bold text-white font-serif leading-snug">{area.title}</h4>
                        {(() => {
                          const parentVision = getH2Parent(area);
                          return parentVision ? (
                            <div className="text-[10px] text-indigo-400 flex items-center gap-1 font-medium truncate" title={`Parent Vision: ${parentVision.title}`}>
                              <Eye className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{parentVision.title}</span>
                            </div>
                          ) : null;
                        })()}
                        
                        {/* Area Life Domain & Counts for Goals + Projects as interactive buttons */}
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#222]">
                          <span className="text-gray-400 font-medium truncate">{getHorizonItemDomain(area, horizonItems) || 'General Area'}</span>
                          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => onOpenAddModal(3, area.id)}
                              className="group/btn px-1.5 py-0.5 rounded-md bg-sky-950/90 hover:bg-sky-900 border border-sky-800/50 hover:border-sky-600 text-sky-300 flex items-center gap-1 transition-all cursor-pointer"
                              title="Add H3 Goal under this Area"
                            >
                              <Target className="w-2.5 h-2.5 shrink-0" />
                              <span>{linkedGoals.length}</span>
                              <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Goal</span>
                              <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                            </button>
                            <button
                              onClick={() => handleOpenAddProject(area.id, undefined)}
                              className="group/btn px-1.5 py-0.5 rounded-md bg-amber-950/90 hover:bg-amber-900 border border-amber-800/50 hover:border-amber-600 text-amber-300 flex items-center gap-1 transition-all cursor-pointer"
                              title="Add Project under this Area"
                            >
                              <Briefcase className="w-2.5 h-2.5 shrink-0" />
                              <span>{linkedProjects.length}</span>
                              <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Project</span>
                              <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                            </button>
                          </div>
                        </div>

                        <div className="text-[10px] text-gray-500 pt-0.5 flex items-center justify-between border-t border-[#1e1e1e]">
                          <span>{isSelected ? 'Showing linked goals & projects' : 'Click to isolate children'}</span>
                          <ArrowRight className={'w-3 h-3 text-emerald-400 transition-transform ' + (isSelected || isHovered ? 'translate-x-1' : '')} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Column 3: Horizon 3 (Goals) */}
            <div className="space-y-3 flex flex-col">
              <div className="bg-[#141414] rounded-2xl border border-[#262626] px-4 py-3 h-[72px] flex items-center justify-between shadow-md shrink-0 relative z-20">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-1.5 rounded-lg bg-sky-950/80 text-sky-300 border border-sky-800/40 shrink-0">
                    <Target className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-white font-serif uppercase tracking-wider truncate" title="H3 • 1-2y Goals">
                      H3 • 1-2y Goals
                    </h3>
                    <span className="text-[10px] text-sky-300/90 font-mono block truncate">30,000 ft Targets</span>
                  </div>
                </div>
                <button
                  onClick={() => onOpenAddModal(3)}
                  className="p-1.5 text-gray-400 hover:text-sky-300 hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0 ml-1"
                  title="Add Goal"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="cascade-scroll-container no-scrollbar space-y-3 max-h-[620px] overflow-y-auto scroll-smooth">
                {cascadeFilteredData.h3s.length === 0 ? (
                  <div className="p-4 bg-[#141414] rounded-2xl border border-dashed border-[#262626] text-center text-xs text-gray-500">
                    {selectedCascadeItem ? 'No linked H3 Goals found under selected item.' : 'No H3 Goals found.'}
                  </div>
                ) : (
                  cascadeFilteredData.h3s.map((goal) => {
                    const isSelected = selectedCascadeItem?.id === goal.id && selectedCascadeItem.type === 'h3';
                    const isHovered = hoveredCascadeItemId === goal.id;
                    const isConnected = activeConnectedIds.has(goal.id);

                    const parentArea = h2Areas.find((a) => a.id === goal.parentId);
                    const goalProjects = cascadeFilteredData.projects.filter((p) => p.goalId === goal.id);

                    return (
                      <div
                        key={goal.id}
                        data-cascade-id={goal.id}
                        onMouseEnter={() => setHoveredCascadeItemId(goal.id)}
                        onMouseLeave={() => setHoveredCascadeItemId(null)}
                        onClick={() => handleCascadeItemClick(goal.id, 'h3')}
                        className={'rounded-2xl p-4 space-y-2 cursor-pointer transition-all duration-200 relative z-20 ' + (
                          isSelected
                            ? 'bg-[#101a24] border-2 border-sky-500 shadow-lg shadow-sky-500/20 ring-2 ring-sky-500/30'
                            : isHovered
                            ? 'bg-[#0f1722] border-2 border-sky-400 shadow-md shadow-sky-500/10'
                            : isConnected
                            ? 'bg-[#0e1520] border-2 border-sky-500/80 shadow-xs'
                            : 'bg-[#141414] border border-[#262626] hover:border-sky-700/60'
                        )}
                        title={isSelected ? 'Click to unselect / show all' : 'Click to isolate and show only its children'}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-sky-400 uppercase font-mono">
                          <span className="flex items-center gap-1.5 truncate">
                            {(isSelected || isHovered || isConnected) && <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse shrink-0" />}
                            <span className="truncate">{isSelected ? '✓ Selected H3 Goal' : isConnected ? '🔗 Linked H3' : 'H3 Goal'}</span>
                          </span>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleCompleteHorizonItem(goal)}
                              className="p-1 text-gray-400 hover:text-emerald-400 rounded transition-colors cursor-pointer"
                              title="Mark H3 Goal Done"
                              aria-label="Mark H3 Goal Done"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onOpenEditModal(goal)}
                              className="p-1 text-gray-400 hover:text-white rounded transition-colors cursor-pointer"
                              title="Edit H3 Goal"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => onDeletePrompt(goal)}
                              className="p-1 text-gray-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                              title="Delete H3 Goal"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <h4 className="text-xs font-bold text-white font-serif leading-snug">{goal.title}</h4>
                        {(() => {
                          const parentArea = getH3Parent(goal);
                          return parentArea ? (
                            <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium truncate" title={`Parent Area: ${parentArea.title}`}>
                              <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{parentArea.title}</span>
                            </div>
                          ) : null;
                        })()}
                        <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1 border-t border-[#222]" onClick={(e) => e.stopPropagation()}>
                          <span>{goal.targetDate || ''}</span>
                          <button
                            onClick={() => handleOpenAddProject(goal.parentId, goal.id)}
                            className="group/btn px-1.5 py-0.5 rounded-md bg-amber-950/90 hover:bg-amber-900 border border-amber-800/50 hover:border-amber-600 text-amber-300 font-mono text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                            title="Add Project under this Goal"
                          >
                            <Briefcase className="w-2.5 h-2.5 shrink-0" />
                            <span>{goalProjects.length}</span>
                            <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Project</span>
                            <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                          </button>
                        </div>
                        <div className="text-[10px] text-gray-500 pt-1 flex items-center justify-between border-t border-[#222]">
                          <span>{isSelected ? 'Showing linked projects' : 'Click to isolate children'}</span>
                          <ArrowRight className={'w-3 h-3 text-sky-400 transition-transform ' + (isSelected || isHovered ? 'translate-x-1' : '')} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Column 4: H1 Projects & Runway */}
            <div className="space-y-3 flex flex-col">
              <div className="bg-[#141414] rounded-2xl border border-[#262626] px-4 py-3 h-[72px] flex items-center justify-between shadow-md shrink-0 relative z-20">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="p-1.5 rounded-lg bg-amber-950/80 text-amber-300 border border-amber-800/40 shrink-0">
                    <Briefcase className="w-4 h-4 shrink-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-white font-serif uppercase tracking-wider truncate" title="H1 Projects & Runway">
                      H1 Projects & Runway
                    </h3>
                    <span className="text-[10px] text-amber-300/90 font-mono block truncate">10k ft & Ground</span>
                  </div>
                </div>
                <button
                  onClick={() => handleOpenAddProject()}
                  className="p-1.5 text-gray-400 hover:text-amber-300 hover:bg-[#1E1E1E] rounded-lg transition-colors cursor-pointer shrink-0 ml-1"
                  title="Add New Project"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="cascade-scroll-container no-scrollbar space-y-3 max-h-[620px] overflow-y-auto scroll-smooth">
                {cascadeFilteredData.projects.length === 0 ? (
                  <div className="p-4 bg-[#141414] rounded-2xl border border-dashed border-[#262626] text-center text-xs text-gray-500">
                    {selectedCascadeItem ? 'No linked H1 Projects found under selected item.' : 'No H1 Projects found.'}
                  </div>
                ) : (
                  cascadeFilteredData.projects.map((proj) => {
                    const isSelected = selectedCascadeItem?.id === proj.id && selectedCascadeItem.type === 'project';
                    const isHovered = hoveredCascadeItemId === proj.id;
                    const isConnected = activeConnectedIds.has(proj.id);
                    const projActions = actions.filter((a) => a.projectId === proj.id && a.type === 'action' && !a.completed);

                    return (
                      <div
                        key={proj.id}
                        data-cascade-id={proj.id}
                        onMouseEnter={() => setHoveredCascadeItemId(proj.id)}
                        onMouseLeave={() => setHoveredCascadeItemId(null)}
                        onClick={() => setSelectedProjectId(proj.id)}
                        className={'rounded-2xl p-3.5 space-y-2 cursor-pointer transition-all duration-200 relative z-20 ' + (
                          isSelected
                            ? 'bg-[#1e1710] border-2 border-amber-500 shadow-lg shadow-amber-500/20 ring-2 ring-amber-500/30'
                            : isHovered
                            ? 'bg-[#1c150e] border-2 border-amber-400 shadow-md shadow-amber-500/10'
                            : isConnected
                            ? 'bg-[#18120c] border-2 border-amber-500/80 shadow-xs'
                            : 'bg-[#141414] border border-[#262626] hover:border-amber-700/60'
                        )}
                        title="Click to open project details"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <h4 className="text-xs font-bold text-gray-200 truncate">
                              {proj.title}
                            </h4>
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setQuickActionInput({ projectId: proj.id, title: '' })}
                              className="group/btn px-1.5 py-0.5 rounded-md bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-800/50 hover:border-emerald-600 text-emerald-300 font-mono text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                              title="Add Next Action to this Project"
                            >
                              <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                              <span>{projActions.length}</span>
                              <span className="hidden group-hover/btn:inline text-[9px] font-sans font-medium transition-all">Action</span>
                              <Plus className="w-2.5 h-2.5 opacity-80 group-hover/btn:opacity-100 group-hover/btn:scale-110 transition-transform shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (proj.status === 'completed') {
                                  toggleProjectStatus(proj.id, 'active');
                                } else {
                                  setProjectToComplete(proj);
                                }
                              }}
                              className={`p-1 rounded transition-colors cursor-pointer ${
                                proj.status === 'completed'
                                  ? 'text-emerald-400 bg-emerald-950/50 hover:bg-emerald-900/60'
                                  : 'text-gray-400 hover:text-emerald-400'
                              }`}
                              title={proj.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                              aria-label={proj.status === 'completed' ? 'Reopen Project' : 'Complete Project'}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setProjectToDelete(proj)}
                              className="p-1 text-gray-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                              title="Delete Project"
                              aria-label="Delete Project"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCascadeItemClick(proj.id, 'project')}
                              className={`p-1 rounded transition-colors cursor-pointer ${
                                isSelected
                                  ? 'text-amber-300 bg-amber-950/60'
                                  : 'text-gray-400 hover:text-amber-300'
                              }`}
                              title={isSelected ? 'Show all cascade links' : 'Isolate cascade connections'}
                              aria-label={isSelected ? 'Show all cascade links' : 'Isolate cascade connections'}
                            >
                              <GitBranch className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {(() => {
                          const parent = getProjectParent(proj);
                          if (!parent) return null;
                          if (parent.type === 'goal') {
                            return (
                              <div className="text-[10px] text-sky-400 flex items-center gap-1 font-medium truncate" title={`Parent Goal: ${parent.title}`}>
                                <Target className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{parent.title}</span>
                              </div>
                            );
                          }
                          return (
                            <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-medium truncate" title={`Parent Area: ${parent.title}`}>
                              <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{parent.title}</span>
                            </div>
                          );
                        })()}

                        {/* Inline Quick Action Creation Input */}
                        {quickActionInput?.projectId === proj.id && (
                          <div className="mt-1.5 p-1.5 bg-[#181818] rounded-lg border border-emerald-800/40 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              autoFocus
                              value={quickActionInput.title}
                              onChange={(e) => setQuickActionInput({ projectId: proj.id, title: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleQuickAddAction(proj.id);
                                if (e.key === 'Escape') setQuickActionInput(null);
                              }}
                              placeholder="Enter next physical action..."
                              className="flex-1 px-2 py-1 bg-[#101010] border border-[#282828] rounded text-xs text-gray-200 placeholder-gray-500 focus:outline-hidden focus:border-emerald-400"
                            />
                            <button
                              onClick={() => handleQuickAddAction(proj.id)}
                              className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-black font-bold text-xs rounded transition-colors cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setQuickActionInput(null)}
                              className="px-1.5 py-1 text-gray-400 hover:text-gray-200 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {projActions.length > 0 ? (
                          <div className="space-y-1 pt-1 border-t border-[#222]" onClick={(e) => e.stopPropagation()}>
                            {projActions.slice(0, 3).map((a) => (
                              <div key={a.id} className="text-[11px] text-gray-300 flex items-center justify-between gap-1.5 group/act">
                                <div className="flex items-center gap-1.5 truncate">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleActionComplete(a.id);
                                    }}
                                    className="w-3.5 h-3.5 rounded border border-neutral-600 hover:border-amber-400 hover:bg-amber-400/15 flex items-center justify-center text-transparent hover:text-amber-400 transition-colors shrink-0 cursor-pointer"
                                    title="Mark action complete"
                                  >
                                    <Check className="w-2.5 h-2.5" />
                                  </button>
                                  <span className="truncate">{a.title}</span>
                                </div>
                              </div>
                            ))}
                            {projActions.length > 3 && (
                              <span className="text-[10px] text-gray-500 block">+{projActions.length - 3} more actions</span>
                            )}
                          </div>
                        ) : (
                          quickActionInput?.projectId !== proj.id && (
                            <div className="pt-1 border-t border-[#1e1e1e] flex items-center justify-between text-[10px] text-gray-500" onClick={(e) => e.stopPropagation()}>
                              <span>No actions yet</span>
                              <button
                                onClick={() => setQuickActionInput({ projectId: proj.id, title: '' })}
                                className="text-emerald-400 hover:underline font-medium cursor-pointer"
                              >
                                + Add Next Action
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Create Project Modal */}
      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        defaultAreaId={defaultAreaForProject}
        defaultGoalId={defaultGoalForProject}
      />

      {/* Action Edit Modal */}
      <ActionEditModal
        action={actionToEdit}
        isOpen={Boolean(actionToEdit) && actionModalOpen}
        onClose={() => {
          setActionModalOpen(false);
          setActionToEdit(null);
        }}
      />

      {/* Confirm Complete Project Modal */}
      <ConfirmProjectCompleteModal
        isOpen={!!projectToComplete}
        onClose={() => setProjectToComplete(null)}
        onConfirm={() => {
          if (projectToComplete) {
            const completedId = projectToComplete.id;
            toggleProjectStatus(completedId, 'completed');
            if (selectedCascadeItem?.id === completedId) {
              setSelectedCascadeItem(null);
            }
            if (hoveredCascadeItemId === completedId) {
              setHoveredCascadeItemId(null);
            }
            setProjectToComplete(null);
          }
        }}
        projectTitle={projectToComplete?.title || ''}
        remainingActionsCount={
          projectToComplete
            ? actions.filter((a) => a.projectId === projectToComplete.id && !a.completed).length
            : 0
        }
      />

      {/* Confirm Delete Project Modal */}
      <ConfirmDeleteModal
        isOpen={!!projectToDelete}
        onClose={() => setProjectToDelete(null)}
        onConfirm={() => {
          if (projectToDelete) {
            deleteProject(projectToDelete.id);
            setProjectToDelete(null);
          }
        }}
        title="Delete Project"
        message={`Are you sure you want to delete "${projectToDelete?.title}"? All associated actions will be deleted.`}
        confirmLabel="Delete Project"
      />

      {/* Confirm Complete Horizon Item Modal (fallback when used standalone) */}
      <ConfirmHorizonCompleteModal
        isOpen={!!horizonToComplete}
        onClose={() => setHorizonToComplete(null)}
        onConfirm={() => {
          if (horizonToComplete) {
            const completedId = horizonToComplete.id;
            updateHorizonItem(completedId, { status: 'achieved' });
            if (selectedCascadeItem?.id === completedId) {
              setSelectedCascadeItem(null);
            }
            if (hoveredCascadeItemId === completedId) {
              setHoveredCascadeItemId(null);
            }
            setHorizonToComplete(null);
          }
        }}
        item={horizonToComplete}
        activeChildrenCount={
          horizonToComplete
            ? horizonItems.filter((h) => h.parentId === horizonToComplete.id && !isHorizonCompleted(h)).length
            : 0
        }
        activeProjectsCount={
          horizonToComplete
            ? projects.filter(
                (p) => p.status !== 'completed' && (p.areaId === horizonToComplete.id || p.goalId === horizonToComplete.id)
              ).length
            : 0
        }
      />

    </div>
  );
};
