/**
 * ================================================================
 * SMART STUDY PLANNER
 * Task and Date Utility Functions
 * ================================================================
 *
 * File location:
 * src/utils/taskUtils.ts
 *
 * Purpose:
 * This file contains reusable business logic for:
 *
 * 1. Parsing and formatting task dates.
 * 2. Validating Add/Edit Task form data.
 * 3. Searching and filtering tasks.
 * 4. Sorting tasks.
 * 5. Calculating dashboard statistics.
 * 6. Finding overdue, upcoming and today's tasks.
 * 7. Grouping tasks for the calendar.
 * 8. Calculating notification reminder times.
 *
 * Keeping this logic outside the screen components makes the
 * components smaller, easier to test and easier to understand.
 */

import {
    addDays,
    differenceInCalendarDays,
    endOfDay,
    endOfWeek,
    format,
    isSameDay,
    isValid,
    isWithinInterval,
    parseISO,
    startOfDay,
    startOfWeek,
    subMinutes,
} from 'date-fns';

import {
    getPriorityOption,
    TASK_CATEGORY_OPTIONS,
    TASK_LIMITS,
    TASK_PRIORITY_OPTIONS,
} from '../constants';

import type {
    StudyTask,
    TaskCategory,
    TaskFilters,
    TaskFormValues,
    TaskPriority,
    TaskStatistics,
} from '../types';

/**
 * Represents possible validation errors from the task form.
 *
 * Each property is optional because a field only receives an error
 * when its current value is invalid.
 */
export interface TaskFormErrors {
  title?: string;
  description?: string;
  courseName?: string;
  dueDate?: string;
  reminderAt?: string;
  estimatedMinutes?: string;
}

/**
 * Optional information passed into task-form validation.
 *
 * The original dates are useful when editing an existing overdue
 * task. The existing past date can remain unchanged, but the user
 * cannot select a new date in the past.
 */
export interface TaskValidationOptions {
  /**
   * Current date used during validation.
   *
   * Supplying this value is useful during automated testing.
   */
  referenceDate?: Date;

  /**
   * Original deadline of an existing task.
   */
  originalDueDate?: string | null;

  /**
   * Original reminder of an existing task.
   */
  originalReminderAt?: string | null;
}

/**
 * Represents the deadline status of a task.
 */
export type TaskDueStatus =
  | 'completed'
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'upcoming';

/**
 * Represents the beginning and end of a calendar week.
 */
export interface WeekDateRange {
  start: Date;
  end: Date;
}

/**
 * Summary information for one date on the calendar.
 */
export interface CalendarDaySummary {
  /**
   * Date in the local YYYY-MM-DD format required by the calendar.
   */
  dateKey: string;

  /**
   * Total tasks scheduled for the date.
   */
  total: number;

  /**
   * Completed tasks scheduled for the date.
   */
  completed: number;

  /**
   * Pending tasks scheduled for the date.
   */
  pending: number;

  /**
   * High-priority pending tasks scheduled for the date.
   */
  highPriority: number;

  /**
   * True when at least one pending task on this date is overdue.
   */
  hasOverdueTask: boolean;
}

/**
 * Contains task totals for every category.
 */
export type TaskCategoryCounts = Record<TaskCategory, number>;

/**
 * Contains task totals for every priority level.
 */
export type TaskPriorityCounts = Record<TaskPriority, number>;

/**
 * Safely converts an ISO string or Date object into a Date.
 *
 * Invalid values return null instead of causing the application
 * to crash while formatting or comparing dates.
 */
export const parseTaskDate = (
  value: string | Date | null | undefined
): Date | null => {
  /**
   * Return null immediately when no value was provided.
   */
  if (!value) {
    return null;
  }

  /**
   * Clone Date objects so other code cannot accidentally mutate
   * the original date object.
   */
  const parsedDate =
    value instanceof Date ? new Date(value.getTime()) : parseISO(value);

  /**
   * date-fns isValid checks whether the Date contains a valid time.
   */
  if (!isValid(parsedDate)) {
    return null;
  }

  return parsedDate;
};

/**
 * Converts a valid Date object into an ISO string.
 *
 * An error is thrown when the supplied Date is invalid. This prevents
 * invalid dates from being saved permanently in AsyncStorage.
 */
export const dateToIsoString = (date: Date): string => {
  if (!isValid(date)) {
    throw new Error('Cannot convert an invalid date into an ISO string.');
  }

  return date.toISOString();
};

/**
 * Produces the local date key required by react-native-calendars.
 *
 * Example:
 * 28 July 2026 becomes "2026-07-28".
 *
 * The local date is used instead of slicing an ISO string because
 * ISO strings use UTC and could display the wrong calendar date in
 * some time zones.
 */
export const getCalendarDateKey = (
  value: string | Date
): string => {
  const parsedDate = parseTaskDate(value);

  if (!parsedDate) {
    return '';
  }

  return format(parsedDate, 'yyyy-MM-dd');
};

/**
 * Formats a date for normal interface text.
 *
 * Example:
 * "Tue, 28 Jul 2026"
 */
export const formatTaskDate = (
  value: string | Date | null | undefined
): string => {
  const parsedDate = parseTaskDate(value);

  if (!parsedDate) {
    return 'Invalid date';
  }

  return format(parsedDate, 'EEE, d MMM yyyy');
};

/**
 * Formats only the time portion of a task deadline.
 *
 * Example:
 * "09:00"
 */
export const formatTaskTime = (
  value: string | Date | null | undefined
): string => {
  const parsedDate = parseTaskDate(value);

  if (!parsedDate) {
    return 'Invalid time';
  }

  return format(parsedDate, 'HH:mm');
};

/**
 * Formats both date and time.
 *
 * Example:
 * "Tue, 28 Jul 2026 at 09:00"
 */
export const formatTaskDateTime = (
  value: string | Date | null | undefined
): string => {
  const parsedDate = parseTaskDate(value);

  if (!parsedDate) {
    return 'Invalid date';
  }

  return format(parsedDate, "EEE, d MMM yyyy 'at' HH:mm");
};

/**
 * Returns a short month and day label.
 *
 * Example:
 * "28 Jul"
 *
 * This will be useful on compact task cards.
 */
export const formatCompactTaskDate = (
  value: string | Date | null | undefined
): string => {
  const parsedDate = parseTaskDate(value);

  if (!parsedDate) {
    return '--';
  }

  return format(parsedDate, 'd MMM');
};

/**
 * Compares two dates using their exact timestamps.
 */
const datesHaveSameTimestamp = (
  firstDate: Date | null,
  secondDate: Date | null
): boolean => {
  if (!firstDate || !secondDate) {
    return firstDate === secondDate;
  }

  return firstDate.getTime() === secondDate.getTime();
};

/**
 * Returns a readable relative deadline label.
 *
 * Examples:
 * - "Today"
 * - "Tomorrow"
 * - "In 3 days"
 * - "2 days overdue"
 */
export const getRelativeDueDateLabel = (
  value: string | Date,
  referenceDate: Date = new Date()
): string => {
  const dueDate = parseTaskDate(value);

  if (!dueDate) {
    return 'Invalid deadline';
  }

  /**
   * differenceInCalendarDays compares calendar dates rather than
   * calculating complete 24-hour periods.
   */
  const dayDifference = differenceInCalendarDays(
    startOfDay(dueDate),
    startOfDay(referenceDate)
  );

  if (dayDifference === 0) {
    return 'Today';
  }

  if (dayDifference === 1) {
    return 'Tomorrow';
  }

  if (dayDifference === -1) {
    return '1 day overdue';
  }

  if (dayDifference < -1) {
    return `${Math.abs(dayDifference)} days overdue`;
  }

  if (dayDifference <= 7) {
    return `In ${dayDifference} days`;
  }

  return formatTaskDate(dueDate);
};

/**
 * Returns true when a task is incomplete and its exact deadline
 * has already passed.
 */
export const isTaskOverdue = (
  task: StudyTask,
  referenceDate: Date = new Date()
): boolean => {
  if (task.isCompleted) {
    return false;
  }

  const dueDate = parseTaskDate(task.dueDate);

  if (!dueDate) {
    return false;
  }

  return dueDate.getTime() < referenceDate.getTime();
};

/**
 * Returns true when a task deadline occurs on the current date.
 */
export const isTaskDueToday = (
  task: StudyTask,
  referenceDate: Date = new Date()
): boolean => {
  const dueDate = parseTaskDate(task.dueDate);

  if (!dueDate) {
    return false;
  }

  return isSameDay(dueDate, referenceDate);
};

/**
 * Returns true when a task is due tomorrow.
 */
export const isTaskDueTomorrow = (
  task: StudyTask,
  referenceDate: Date = new Date()
): boolean => {
  const dueDate = parseTaskDate(task.dueDate);

  if (!dueDate) {
    return false;
  }

  return isSameDay(dueDate, addDays(referenceDate, 1));
};

/**
 * Checks whether a pending task is due within a selected number
 * of future calendar days.
 */
export const isTaskUpcoming = (
  task: StudyTask,
  numberOfDays: number = 7,
  referenceDate: Date = new Date()
): boolean => {
  if (task.isCompleted) {
    return false;
  }

  const dueDate = parseTaskDate(task.dueDate);

  if (!dueDate) {
    return false;
  }

  /**
   * Upcoming tasks begin from the current time and continue until
   * the end of the selected future date.
   */
  const intervalStart = referenceDate;
  const intervalEnd = endOfDay(
    addDays(referenceDate, Math.max(0, numberOfDays))
  );

  return (
    dueDate.getTime() >= intervalStart.getTime() &&
    dueDate.getTime() <= intervalEnd.getTime()
  );
};

/**
 * Returns the main deadline status for a task.
 *
 * The order is important:
 * 1. Completed
 * 2. Overdue
 * 3. Today
 * 4. Tomorrow
 * 5. Upcoming
 */
export const getTaskDueStatus = (
  task: StudyTask,
  referenceDate: Date = new Date()
): TaskDueStatus => {
  if (task.isCompleted) {
    return 'completed';
  }

  if (isTaskOverdue(task, referenceDate)) {
    return 'overdue';
  }

  if (isTaskDueToday(task, referenceDate)) {
    return 'today';
  }

  if (isTaskDueTomorrow(task, referenceDate)) {
    return 'tomorrow';
  }

  return 'upcoming';
};

/**
 * Creates a human-readable task status label.
 */
export const getTaskStatusLabel = (
  task: StudyTask,
  referenceDate: Date = new Date()
): string => {
  const status = getTaskDueStatus(task, referenceDate);

  switch (status) {
    case 'completed':
      return 'Completed';

    case 'overdue':
      return getRelativeDueDateLabel(task.dueDate, referenceDate);

    case 'today':
      return `Today at ${formatTaskTime(task.dueDate)}`;

    case 'tomorrow':
      return `Tomorrow at ${formatTaskTime(task.dueDate)}`;

    case 'upcoming':
      return getRelativeDueDateLabel(task.dueDate, referenceDate);

    default:
      return 'Upcoming';
  }
};

/**
 * Calculates a reminder date by subtracting a selected number of
 * minutes from the task deadline.
 *
 * Example:
 * Deadline: 28 July at 09:00
 * Reminder: 60 minutes before
 * Result: 28 July at 08:00
 */
export const calculateReminderDate = (
  dueDate: Date,
  minutesBefore: number
): Date => {
  if (!isValid(dueDate)) {
    throw new Error('A valid deadline is required.');
  }

  const safeMinutesBefore = Math.max(
    0,
    Math.floor(minutesBefore)
  );

  return subMinutes(dueDate, safeMinutesBefore);
};

/**
 * Checks whether a notification reminder can still be scheduled.
 */
export const isReminderInFuture = (
  reminderDate: Date,
  referenceDate: Date = new Date()
): boolean => {
  if (!isValid(reminderDate)) {
    return false;
  }

  return reminderDate.getTime() > referenceDate.getTime();
};

/**
 * Generates a unique local ID for a new task.
 *
 * The application currently stores data locally and does not receive
 * database IDs from a backend. The timestamp and random section make
 * accidental duplicate IDs extremely unlikely.
 */
export const generateTaskId = (): string => {
  const timestamp = Date.now().toString(36);

  const randomSection = Math.random()
    .toString(36)
    .slice(2, 10);

  return `task-${timestamp}-${randomSection}`;
};

/**
 * Cleans task-form values before they are saved.
 *
 * Text spaces are removed from the beginning and end, while Date
 * objects are cloned to prevent accidental mutation.
 */
export const sanitizeTaskFormValues = (
  values: TaskFormValues
): TaskFormValues => {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    courseName: values.courseName.trim(),
    category: values.category,
    priority: values.priority,
    dueDate: new Date(values.dueDate.getTime()),
    reminderAt: values.reminderAt
      ? new Date(values.reminderAt.getTime())
      : null,
    estimatedMinutes: Math.round(values.estimatedMinutes),
  };
};

/**
 * Validates all values from the Add/Edit Task screen.
 *
 * Returning an object instead of one message allows the interface
 * to display an error directly underneath each invalid input.
 */
export const validateTaskForm = (
  values: TaskFormValues,
  options: TaskValidationOptions = {}
): TaskFormErrors => {
  const errors: TaskFormErrors = {};

  const referenceDate = options.referenceDate ?? new Date();

  const cleanedTitle = values.title.trim();
  const cleanedDescription = values.description.trim();
  const cleanedCourseName = values.courseName.trim();

  /**
   * Validate the task title.
   */
  if (!cleanedTitle) {
    errors.title = 'Task title is required.';
  } else if (
    cleanedTitle.length < TASK_LIMITS.minimumTitleLength
  ) {
    errors.title = `Enter at least ${TASK_LIMITS.minimumTitleLength} characters.`;
  } else if (
    cleanedTitle.length > TASK_LIMITS.maximumTitleLength
  ) {
    errors.title = `Task title cannot exceed ${TASK_LIMITS.maximumTitleLength} characters.`;
  }

  /**
   * Validate the optional task description.
   */
  if (
    cleanedDescription.length >
    TASK_LIMITS.maximumDescriptionLength
  ) {
    errors.description = `Description cannot exceed ${TASK_LIMITS.maximumDescriptionLength} characters.`;
  }

  /**
   * Every task should belong to a course or module.
   */
  if (!cleanedCourseName) {
    errors.courseName = 'Course or module name is required.';
  } else if (
    cleanedCourseName.length >
    TASK_LIMITS.maximumCourseNameLength
  ) {
    errors.courseName = `Course name cannot exceed ${TASK_LIMITS.maximumCourseNameLength} characters.`;
  }

  /**
   * Validate the task deadline.
   */
  if (!isValid(values.dueDate)) {
    errors.dueDate = 'Select a valid deadline.';
  } else {
    const originalDueDate = parseTaskDate(
      options.originalDueDate
    );

    const deadlineIsUnchanged = datesHaveSameTimestamp(
      values.dueDate,
      originalDueDate
    );

    /**
     * A one-minute grace period prevents an error when the user
     * selects the current minute and saves a few seconds later.
     */
    const earliestAllowedTime =
      referenceDate.getTime() - 60 * 1000;

    const deadlineIsInPast =
      values.dueDate.getTime() < earliestAllowedTime;

    /**
     * An existing overdue date may remain unchanged during editing.
     * A newly selected past deadline is not accepted.
     */
    if (deadlineIsInPast && !deadlineIsUnchanged) {
      errors.dueDate =
        'The deadline must be in the future.';
    }
  }

  /**
   * Validate the optional notification reminder.
   */
  if (values.reminderAt) {
    if (!isValid(values.reminderAt)) {
      errors.reminderAt = 'Select a valid reminder time.';
    } else if (
      isValid(values.dueDate) &&
      values.reminderAt.getTime() >
        values.dueDate.getTime()
    ) {
      errors.reminderAt =
        'The reminder cannot be after the deadline.';
    } else {
      const originalReminderDate = parseTaskDate(
        options.originalReminderAt
      );

      const reminderIsUnchanged = datesHaveSameTimestamp(
        values.reminderAt,
        originalReminderDate
      );

      const reminderIsInPast =
        values.reminderAt.getTime() <=
        referenceDate.getTime();

      /**
       * Existing reminders may remain visible while editing, but a
       * new reminder cannot be scheduled in the past.
       */
      if (reminderIsInPast && !reminderIsUnchanged) {
        errors.reminderAt =
          'The reminder must be in the future.';
      }
    }
  }

  /**
   * Validate estimated study duration.
   */
  if (!Number.isFinite(values.estimatedMinutes)) {
    errors.estimatedMinutes =
      'Enter a valid study duration.';
  } else if (
    values.estimatedMinutes <
    TASK_LIMITS.minimumEstimatedMinutes
  ) {
    errors.estimatedMinutes = `Study duration must be at least ${TASK_LIMITS.minimumEstimatedMinutes} minutes.`;
  } else if (
    values.estimatedMinutes >
    TASK_LIMITS.maximumEstimatedMinutes
  ) {
    errors.estimatedMinutes = `Study duration cannot exceed ${TASK_LIMITS.maximumEstimatedMinutes} minutes.`;
  }

  return errors;
};

/**
 * Returns true when at least one task-form validation error exists.
 */
export const hasTaskFormErrors = (
  errors: TaskFormErrors
): boolean => {
  return Object.keys(errors).length > 0;
};

/**
 * Converts search text into a consistent comparison value.
 */
const normalizeSearchText = (value: string): string => {
  return value.trim().toLocaleLowerCase();
};

/**
 * Applies the selected search and filters to the task array.
 *
 * Array.filter creates a new array, meaning the original application
 * state is never mutated.
 */
export const filterTasks = (
  tasks: StudyTask[],
  filters: TaskFilters
): StudyTask[] => {
  const normalizedSearch = normalizeSearchText(
    filters.searchText
  );

  return tasks.filter((task) => {
    /**
     * Search title, description and course/module name.
     */
    const searchableText = normalizeSearchText(
      `${task.title} ${task.description} ${task.courseName}`
    );

    const matchesSearch =
      !normalizedSearch ||
      searchableText.includes(normalizedSearch);

    /**
     * Match the selected task category.
     */
    const matchesCategory =
      filters.category === 'all' ||
      task.category === filters.category;

    /**
     * Match the selected priority.
     */
    const matchesPriority =
      filters.priority === 'all' ||
      task.priority === filters.priority;

    /**
     * Match the selected completion status.
     */
    const matchesCompletion =
      filters.completion === 'all' ||
      (filters.completion === 'completed' &&
        task.isCompleted) ||
      (filters.completion === 'pending' &&
        !task.isCompleted);

    return (
      matchesSearch &&
      matchesCategory &&
      matchesPriority &&
      matchesCompletion
    );
  });
};

/**
 * Returns a safe numeric deadline timestamp for sorting.
 *
 * Invalid dates are moved to the end of the list.
 */
const getDueDateTimestamp = (task: StudyTask): number => {
  const dueDate = parseTaskDate(task.dueDate);

  return dueDate
    ? dueDate.getTime()
    : Number.MAX_SAFE_INTEGER;
};

/**
 * Returns a safe creation timestamp for sorting.
 */
const getCreatedAtTimestamp = (
  task: StudyTask
): number => {
  const createdDate = parseTaskDate(task.createdAt);

  return createdDate ? createdDate.getTime() : 0;
};

/**
 * Sorts tasks without modifying the original task array.
 */
export const sortTasks = (
  tasks: StudyTask[],
  sortBy: TaskFilters['sortBy']
): StudyTask[] => {
  return [...tasks].sort((firstTask, secondTask) => {
    /**
     * Keep pending tasks above completed tasks in every sorting mode.
     */
    if (
      firstTask.isCompleted !== secondTask.isCompleted
    ) {
      return firstTask.isCompleted ? 1 : -1;
    }

    switch (sortBy) {
      case 'priority': {
        const firstPriorityRank =
          getPriorityOption(firstTask.priority).rank;

        const secondPriorityRank =
          getPriorityOption(secondTask.priority).rank;

        /**
         * Higher rank means higher priority, so it comes first.
         */
        const priorityDifference =
          secondPriorityRank - firstPriorityRank;

        if (priorityDifference !== 0) {
          return priorityDifference;
        }

        /**
         * Tasks with equal priority are ordered by deadline.
         */
        return (
          getDueDateTimestamp(firstTask) -
          getDueDateTimestamp(secondTask)
        );
      }

      case 'createdAt': {
        /**
         * Recently created tasks appear first.
         */
        return (
          getCreatedAtTimestamp(secondTask) -
          getCreatedAtTimestamp(firstTask)
        );
      }

      case 'title': {
        /**
         * Locale comparison provides alphabetical sorting without
         * treating upper- and lowercase letters as separate groups.
         */
        return firstTask.title.localeCompare(
          secondTask.title,
          'en',
          {
            sensitivity: 'base',
          }
        );
      }

      case 'dueDate':
      default: {
        /**
         * Earlier deadlines appear first.
         */
        return (
          getDueDateTimestamp(firstTask) -
          getDueDateTimestamp(secondTask)
        );
      }
    }
  });
};

/**
 * Filters and sorts tasks in one reusable operation.
 *
 * This will be used by the Task List screen.
 */
export const filterAndSortTasks = (
  tasks: StudyTask[],
  filters: TaskFilters
): StudyTask[] => {
  const filteredTasks = filterTasks(tasks, filters);

  return sortTasks(filteredTasks, filters.sortBy);
};

/**
 * Calculates all dashboard statistics from the current task array.
 *
 * Statistics are derived instead of being saved separately. This
 * prevents stored statistics from becoming inconsistent with tasks.
 */
export const calculateTaskStatistics = (
  tasks: StudyTask[],
  referenceDate: Date = new Date()
): TaskStatistics => {
  const total = tasks.length;

  const completed = tasks.filter(
    (task) => task.isCompleted
  ).length;

  const pending = total - completed;

  const overdue = tasks.filter((task) =>
    isTaskOverdue(task, referenceDate)
  ).length;

  const dueToday = tasks.filter(
    (task) =>
      !task.isCompleted &&
      isTaskDueToday(task, referenceDate)
  ).length;

  const highPriority = tasks.filter(
    (task) =>
      !task.isCompleted &&
      task.priority === 'high'
  ).length;

  const remainingStudyMinutes = tasks.reduce(
    (totalMinutes, task) => {
      if (task.isCompleted) {
        return totalMinutes;
      }

      return (
        totalMinutes +
        Math.max(0, task.estimatedMinutes)
      );
    },
    0
  );

  /**
   * A planner with no tasks begins at 0% instead of displaying NaN.
   */
  const completionPercentage =
    total === 0
      ? 0
      : Math.round((completed / total) * 100);

  return {
    total,
    completed,
    pending,
    overdue,
    dueToday,
    highPriority,
    remainingStudyMinutes,
    completionPercentage,
  };
};

/**
 * Returns all tasks scheduled for a selected calendar date.
 */
export const getTasksForDate = (
  tasks: StudyTask[],
  selectedDate: Date
): StudyTask[] => {
  if (!isValid(selectedDate)) {
    return [];
  }

  const matchingTasks = tasks.filter((task) => {
    const dueDate = parseTaskDate(task.dueDate);

    return dueDate
      ? isSameDay(dueDate, selectedDate)
      : false;
  });

  return sortTasks(matchingTasks, 'dueDate');
};

/**
 * Returns all tasks due today.
 */
export const getTodayTasks = (
  tasks: StudyTask[],
  referenceDate: Date = new Date()
): StudyTask[] => {
  const todayTasks = tasks.filter((task) =>
    isTaskDueToday(task, referenceDate)
  );

  return sortTasks(todayTasks, 'dueDate');
};

/**
 * Returns incomplete overdue tasks.
 */
export const getOverdueTasks = (
  tasks: StudyTask[],
  referenceDate: Date = new Date()
): StudyTask[] => {
  const overdueTasks = tasks.filter((task) =>
    isTaskOverdue(task, referenceDate)
  );

  return sortTasks(overdueTasks, 'dueDate');
};

/**
 * Returns a limited list of upcoming pending tasks.
 *
 * This will be used on the dashboard to avoid displaying a very
 * long list.
 */
export const getUpcomingTasks = (
  tasks: StudyTask[],
  numberOfDays: number = 14,
  maximumResults: number = 5,
  referenceDate: Date = new Date()
): StudyTask[] => {
  const upcomingTasks = tasks.filter((task) =>
    isTaskUpcoming(
      task,
      numberOfDays,
      referenceDate
    )
  );

  return sortTasks(upcomingTasks, 'dueDate').slice(
    0,
    Math.max(0, maximumResults)
  );
};

/**
 * Calculates the beginning and end of the week containing a date.
 */
export const getWeekDateRange = (
  referenceDate: Date = new Date(),
  weekStartsOn: 0 | 1 = 1
): WeekDateRange => {
  const start = startOfWeek(referenceDate, {
    weekStartsOn,
  });

  const end = endOfWeek(referenceDate, {
    weekStartsOn,
  });

  return {
    start,
    end,
  };
};

/**
 * Returns tasks whose deadline occurs during the selected week.
 */
export const getTasksForWeek = (
  tasks: StudyTask[],
  referenceDate: Date = new Date(),
  weekStartsOn: 0 | 1 = 1
): StudyTask[] => {
  const weekRange = getWeekDateRange(
    referenceDate,
    weekStartsOn
  );

  const weeklyTasks = tasks.filter((task) => {
    const dueDate = parseTaskDate(task.dueDate);

    if (!dueDate) {
      return false;
    }

    return isWithinInterval(dueDate, {
      start: weekRange.start,
      end: weekRange.end,
    });
  });

  return sortTasks(weeklyTasks, 'dueDate');
};

/**
 * Groups tasks using their local calendar date.
 *
 * Example result:
 *
 * {
 *   "2026-07-28": [task1, task2],
 *   "2026-07-29": [task3]
 * }
 */
export const groupTasksByDate = (
  tasks: StudyTask[]
): Record<string, StudyTask[]> => {
  const groupedTasks: Record<string, StudyTask[]> = {};

  tasks.forEach((task) => {
    const dateKey = getCalendarDateKey(task.dueDate);

    /**
     * Ignore tasks containing an invalid date.
     */
    if (!dateKey) {
      return;
    }

    if (!groupedTasks[dateKey]) {
      groupedTasks[dateKey] = [];
    }

    groupedTasks[dateKey].push(task);
  });

  /**
   * Sort every date group by deadline time.
   */
  Object.keys(groupedTasks).forEach((dateKey) => {
    groupedTasks[dateKey] = sortTasks(
      groupedTasks[dateKey],
      'dueDate'
    );
  });

  return groupedTasks;
};

/**
 * Builds summary information for each date containing tasks.
 *
 * The Calendar screen can use this information to display markers
 * without recalculating task totals during every render.
 */
export const buildCalendarDaySummaries = (
  tasks: StudyTask[],
  referenceDate: Date = new Date()
): Record<string, CalendarDaySummary> => {
  const groupedTasks = groupTasksByDate(tasks);

  const summaries: Record<
    string,
    CalendarDaySummary
  > = {};

  Object.entries(groupedTasks).forEach(
    ([dateKey, tasksForDate]) => {
      const completed = tasksForDate.filter(
        (task) => task.isCompleted
      ).length;

      const pending =
        tasksForDate.length - completed;

      const highPriority = tasksForDate.filter(
        (task) =>
          !task.isCompleted &&
          task.priority === 'high'
      ).length;

      const hasOverdueTask = tasksForDate.some(
        (task) =>
          isTaskOverdue(task, referenceDate)
      );

      summaries[dateKey] = {
        dateKey,
        total: tasksForDate.length,
        completed,
        pending,
        highPriority,
        hasOverdueTask,
      };
    }
  );

  return summaries;
};

/**
 * Counts pending tasks in every academic category.
 *
 * This can be used later for dashboard workload cards.
 */
export const getPendingTaskCountsByCategory = (
  tasks: StudyTask[]
): TaskCategoryCounts => {
  const initialCounts = TASK_CATEGORY_OPTIONS.reduce(
    (counts, categoryOption) => {
      counts[categoryOption.value] = 0;
      return counts;
    },
    {} as TaskCategoryCounts
  );

  return tasks.reduce((counts, task) => {
    if (!task.isCompleted) {
      counts[task.category] += 1;
    }

    return counts;
  }, initialCounts);
};

/**
 * Counts pending tasks at every priority level.
 */
export const getPendingTaskCountsByPriority = (
  tasks: StudyTask[]
): TaskPriorityCounts => {
  const initialCounts = TASK_PRIORITY_OPTIONS.reduce(
    (counts, priorityOption) => {
      counts[priorityOption.value] = 0;
      return counts;
    },
    {} as TaskPriorityCounts
  );

  return tasks.reduce((counts, task) => {
    if (!task.isCompleted) {
      counts[task.priority] += 1;
    }

    return counts;
  }, initialCounts);
};

/**
 * Returns a safe default deadline for the Add Task screen.
 *
 * The default deadline is tomorrow at 18:00, giving the user a
 * reasonable starting value that can still be changed.
 */
export const createDefaultDueDate = (
  referenceDate: Date = new Date()
): Date => {
  const tomorrow = addDays(referenceDate, 1);

  tomorrow.setHours(18, 0, 0, 0);

  return tomorrow;
};

/**
 * Returns a safe default reminder one hour before a deadline.
 */
export const createDefaultReminderDate = (
  dueDate: Date
): Date => {
  return calculateReminderDate(dueDate, 60);
};

/**
 * Returns a date interval containing today and a selected number
 * of future days.
 */
export const getUpcomingDateInterval = (
  numberOfDays: number,
  referenceDate: Date = new Date()
): {
  start: Date;
  end: Date;
} => {
  return {
    start: startOfDay(referenceDate),
    end: endOfDay(
      addDays(
        referenceDate,
        Math.max(0, numberOfDays)
      )
    ),
  };
};