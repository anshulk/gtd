import { GTDAction, RecurrenceConfig, RecurrencePeriod } from '../types/gtd';

/**
 * Format a Date object into YYYY-MM-DD
 */
export function formatDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse YYYY-MM-DD into a local Date object
 */
export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Returns ISO week key (e.g., "2026-W35") for grouping weekly completions
 */
export function getISOWeekKey(date: Date): string {
  const target = new Date(date.valueOf());
  const dayNr = (date.getDay() + 6) % 7; // Monday = 0
  target.setDate(target.getDate() - dayNr + 3); // Thursday of same week
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }
  const weekNumber = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  return `${date.getFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
}

/**
 * Get start and end dates of the current week (Monday to Sunday)
 */
export function getCurrentWeekDays(refDate: Date = new Date()): { dateStr: string; dayLabel: string; isToday: boolean }[] {
  const current = new Date(refDate);
  const dayOfWeek = current.getDay(); // 0 is Sunday, 1 is Monday
  const distanceToMonday = (dayOfWeek + 6) % 7;
  
  const monday = new Date(current);
  monday.setDate(current.getDate() - distanceToMonday);
  
  const days: { dateStr: string; dayLabel: string; isToday: boolean }[] = [];
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const todayStr = formatDateKey(refDate);

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dateStr = formatDateKey(d);
    days.push({
      dateStr,
      dayLabel: dayLabels[i],
      isToday: dateStr === todayStr,
    });
  }

  return days;
}

/**
 * Count occurrences of each YYYY-MM-DD date string in a completion history array
 */
export function countDateOccurrences(history: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const dStr of history) {
    counts[dStr] = (counts[dStr] || 0) + 1;
  }
  return counts;
}

/**
 * Remove a single (latest) occurrence of a date string from a completion history array
 */
export function removeOneDateOccurrence(history: string[], dateStr: string): string[] {
  const idx = history.lastIndexOf(dateStr);
  if (idx === -1) return history;
  return [...history.slice(0, idx), ...history.slice(idx + 1)];
}

export interface ActionStreakInfo {
  isRecurring: boolean;
  targetCount: number;
  period: RecurrencePeriod;
  requirementText: string;
  currentPeriodCompletions: number;
  todayCompletions: number;
  isPeriodTargetMet: boolean;
  isPartiallyCompleted: boolean;
  completedToday: boolean;
  currentStreak: number;
  bestStreak: number;
  progressPercent: number;
  periodLabel: string;
  streakBadgeText: string;
  currentWeekDays: {
    dateStr: string;
    dayLabel: string;
    isCompleted: boolean;
    isPartial: boolean;
    count: number;
    isToday: boolean;
  }[];
  historyCount: number;
  currentPeriodDates: string[];
  nextDueDate?: string;
}

/**
 * Calculates current streak and period progress for a recurring action
 */
export function getActionStreakInfo(action: GTDAction, refDate: Date = new Date()): ActionStreakInfo {
  if (!action.isRecurring || !action.recurrence) {
    return {
      isRecurring: false,
      targetCount: 1,
      period: 'day',
      requirementText: 'Single Action',
      currentPeriodCompletions: action.completed ? 1 : 0,
      todayCompletions: action.completed ? 1 : 0,
      isPeriodTargetMet: action.completed,
      isPartiallyCompleted: false,
      completedToday: action.completed,
      currentStreak: 0,
      bestStreak: 0,
      progressPercent: action.completed ? 100 : 0,
      periodLabel: 'today',
      streakBadgeText: '',
      currentWeekDays: [],
      historyCount: 0,
      currentPeriodDates: [],
    };
  }

  const { targetCount = 1, period = 'week' } = action.recurrence;
  const isMultiDaily = period === 'day' && targetCount > 1;
  const rawHistory = [...(action.completionHistory || [])].sort((a, b) =>
    b.localeCompare(a)
  );
  const uniqueHistory = Array.from(new Set(rawHistory));
  const dateCounts = countDateOccurrences(rawHistory);
  const history = isMultiDaily ? rawHistory : uniqueHistory;

  const todayStr = formatDateKey(refDate);
  const todayStart = new Date(refDate);
  todayStart.setHours(0, 0, 0, 0);
  const todayCompletions = dateCounts[todayStr] || 0;
  const completedToday = period === 'day' ? todayCompletions >= targetCount : todayCompletions > 0;

  const weekDays = getCurrentWeekDays(refDate);
  const currentWeekDays = weekDays.map((d) => {
    const count = dateCounts[d.dateStr] || 0;
    const isDayCompleted = period === 'day' ? count >= targetCount : count > 0;
    const isDayPartial = period === 'day' && count > 0 && count < targetCount;
    return {
      ...d,
      count,
      isCompleted: isDayCompleted,
      isPartial: isDayPartial,
    };
  });

  let currentPeriodDates: string[] = [];
  let currentPeriodCompletions = 0;
  let periodLabel = 'this week';
  let requirementText = '';

  if (period === 'day') {
    periodLabel = 'today';
    requirementText = targetCount === 1 ? 'Daily' : `${targetCount}x / day`;
    currentPeriodDates = rawHistory.filter((d) => d === todayStr);
    currentPeriodCompletions = todayCompletions;
  } else if (period === 'week') {
    periodLabel = 'past 7 days';
    requirementText = targetCount === 1 ? '1x / week' : `${targetCount}x / week`;
    const cutoff = new Date(todayStart);
    cutoff.setDate(cutoff.getDate() - 7);
    currentPeriodDates = uniqueHistory.filter((dStr) => {
      const d = parseDateKey(dStr);
      d.setHours(0, 0, 0, 0);
      return d > cutoff && d <= todayStart;
    });
    currentPeriodCompletions = currentPeriodDates.length;
  } else {
    // Rolling 1 month window (e.g. completed Dec 23 -> stays completed until Jan 23)
    periodLabel = 'past month';
    requirementText = targetCount === 1 ? '1x / month' : `${targetCount}x / month`;
    const cutoff = new Date(todayStart);
    cutoff.setMonth(cutoff.getMonth() - 1);
    currentPeriodDates = uniqueHistory.filter((dStr) => {
      const d = parseDateKey(dStr);
      d.setHours(0, 0, 0, 0);
      return d > cutoff && d <= todayStart;
    });
    currentPeriodCompletions = currentPeriodDates.length;
  }

  const isPeriodTargetMet = currentPeriodCompletions >= targetCount;
  const isPartiallyCompleted = currentPeriodCompletions > 0 && currentPeriodCompletions < targetCount;
  const progressPercent = Math.min(100, Math.round((currentPeriodCompletions / targetCount) * 100));

  let nextDueDate: string | undefined;
  if (isPeriodTargetMet && period !== 'day') {
    const anchorStr = currentPeriodDates[targetCount - 1];
    if (anchorStr) {
      const anchor = parseDateKey(anchorStr);
      if (period === 'week') {
        anchor.setDate(anchor.getDate() + 7);
      } else {
        anchor.setMonth(anchor.getMonth() + 1);
      }
      nextDueDate = formatDateKey(anchor);
    }
  }

  // Compute Streak Count
  let calculatedStreak = 0;
  let bestStreak = action.bestStreak || 0;

  if (period === 'week') {
    // Group history by ISO week
    const weekCounts: Record<string, number> = {};
    uniqueHistory.forEach((dStr) => {
      const d = parseDateKey(dStr);
      const wKey = getISOWeekKey(d);
      weekCounts[wKey] = (weekCounts[wKey] || 0) + 1;
    });

    // Check backwards week by week
    const currentWeekKey = getISOWeekKey(refDate);
    const thisWeekMet = (weekCounts[currentWeekKey] || 0) >= targetCount;
    
    // If this week is already met, start streak at 1 and check previous weeks
    if (thisWeekMet) {
      calculatedStreak = 1;
    }

    // Iterate previous weeks
    for (let i = 1; i <= 52; i++) {
      const prevWeekDate = new Date(refDate);
      prevWeekDate.setDate(prevWeekDate.getDate() - i * 7);
      const wKey = getISOWeekKey(prevWeekDate);
      
      if ((weekCounts[wKey] || 0) >= targetCount) {
        calculatedStreak++;
      } else {
        // Streak broken
        break;
      }
    }
  } else if (period === 'day') {
    // Daily streak (requires targetCount completions per day for multi-daily actions)
    let checkDate = new Date(refDate);
    
    if (completedToday) {
      calculatedStreak = 1;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      // If today's target is not met yet, start checking from yesterday to preserve ongoing streak
      checkDate.setDate(checkDate.getDate() - 1);
    }

    for (let i = 0; i < 365; i++) {
      const dStr = formatDateKey(checkDate);
      if ((dateCounts[dStr] || 0) >= targetCount) {
        calculatedStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  } else {
    // Monthly streak
    const monthCounts: Record<string, number> = {};
    uniqueHistory.forEach((dStr) => {
      const mKey = dStr.substring(0, 7);
      monthCounts[mKey] = (monthCounts[mKey] || 0) + 1;
    });

    const currentMKey = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthMet = (monthCounts[currentMKey] || 0) >= targetCount;
    
    if (thisMonthMet) {
      calculatedStreak = 1;
    }

    const testMonth = new Date(refDate);
    for (let i = 1; i <= 24; i++) {
      testMonth.setMonth(testMonth.getMonth() - 1);
      const mKey = `${testMonth.getFullYear()}-${String(testMonth.getMonth() + 1).padStart(2, '0')}`;
      if ((monthCounts[mKey] || 0) >= targetCount) {
        calculatedStreak++;
      } else {
        break;
      }
    }
  }

  bestStreak = Math.max(bestStreak, calculatedStreak);

  // Streak badge text
  let streakBadgeText = '';
  if (calculatedStreak > 0) {
    const unit = period === 'week' ? 'wk' : period === 'day' ? 'day' : 'mo';
    streakBadgeText = `🔥 ${calculatedStreak} ${unit} streak`;
  }

  return {
    isRecurring: true,
    targetCount,
    period,
    requirementText,
    currentPeriodCompletions,
    todayCompletions,
    isPeriodTargetMet,
    isPartiallyCompleted,
    completedToday,
    currentStreak: calculatedStreak,
    bestStreak,
    progressPercent,
    periodLabel,
    streakBadgeText,
    currentWeekDays,
    historyCount: history.length,
    currentPeriodDates,
    nextDueDate,
  };
}

/**
 * Format recurrence requirement into friendly label
 */
export function formatRecurrenceLabel(targetCount: number, period: RecurrencePeriod): string {
  if (period === 'day') {
    return targetCount === 1 ? 'Daily (1x / day)' : `${targetCount}x a day`;
  }
  if (period === 'week') {
    return targetCount === 1 ? '1x a week' : `${targetCount}x a week`;
  }
  return targetCount === 1 ? 'Monthly (1x / mo)' : `${targetCount}x a month`;
}
