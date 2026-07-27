/**
 * ================================================================
 * SMART STUDY PLANNER
 * Task Context and Custom Hook
 * ================================================================
 *
 * File location:
 * src/context/TaskContext.tsx
 *
 * Purpose:
 * This file manages all study tasks globally.
 *
 * It demonstrates:
 * - React Context
 * - Custom Hooks
 * - TypeScript
 * - CRUD operations
 * - AsyncStorage persistence
 * - Notification integration
 * - Derived state
 * - Error handling
 * - Loading states
 *
 * CRUD operations:
 * Create: createTask()
 * Read: tasks and getTaskById()
 * Update: updateTask() and toggleTaskCompletion()
 * Delete: deleteTask() and deleteCompletedTasks()
 */

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import {
    cancelTaskReminder,
    isNotificationScheduled,
    scheduleTaskReminder,
} from '../services/notificationService';

import {
    loadTasks,
    saveTasks,
} from '../services/storageService';

import {
    calculateTaskStatistics,
    dateToIsoString,
    generateTaskId,
    hasTaskFormErrors,
    sanitizeTaskFormValues,
    validateTaskForm,
} from '../utils/taskUtils';

import type {
    AppError,
    AsyncStatus,
    StudyTask,
    TaskFormValues,
    TaskStatistics,
} from '../types';

import {
    useSettings,
} from './SettingsContext';

/**
 * Options used when synchronizing reminders.
 */
export interface SyncReminderOptions {
  /**
   * Optional setting override.
   *
   * This is useful immediately after the user changes the
   * notification setting.
   */
  notificationsEnabled?: boolean;

  /**
   * Determines whether the operating-system permission prompt may
   * appear.
   */
  requestPermissionIfNeeded?: boolean;
}

/**
 * Complete value supplied by TaskContext.
 */
export interface TaskContextValue {
  /**
   * Complete task array.
   */
  tasks: StudyTask[];

  /**
   * Pending tasks only.
   */
  pendingTasks: StudyTask[];

  /**
   * Completed tasks only.
   */
  completedTasks: StudyTask[];

  /**
   * Dashboard statistics derived from the task array.
   */
  statistics: TaskStatistics;

  /**
   * Task loading status.
   */
  status: AsyncStatus;

  /**
   * True after tasks have loaded successfully.
   */
  isReady: boolean;

  /**
   * True while a task operation is being saved.
   */
  isSaving: boolean;

  /**
   * Current task-related error.
   */
  error: AppError | null;

  /**
   * Reloads tasks from AsyncStorage.
   */
  refreshTasks: () => Promise<void>;

  /**
   * Returns one task using its ID.
   */
  getTaskById: (
    taskId: string
  ) => StudyTask | undefined;

  /**
   * Creates and saves a task.
   */
  createTask: (
    values: TaskFormValues
  ) => Promise<StudyTask>;

  /**
   * Updates and saves an existing task.
   */
  updateTask: (
    taskId: string,
    values: TaskFormValues
  ) => Promise<StudyTask>;

  /**
   * Marks a task as completed or pending.
   */
  toggleTaskCompletion: (
    taskId: string
  ) => Promise<StudyTask>;

  /**
   * Permanently deletes one task.
   */
  deleteTask: (
    taskId: string
  ) => Promise<void>;

  /**
   * Deletes all completed tasks.
   *
   * Returns the number of deleted tasks.
   */
  deleteCompletedTasks: () => Promise<number>;

  /**
   * Checks and repairs scheduled task reminders.
   */
  syncTaskReminders: (
    options?: SyncReminderOptions
  ) => Promise<void>;

  /**
   * Dismisses the current task error.
   */
  clearTaskError: () => void;
}

/**
 * Context starts as undefined so the custom Hook can detect incorrect
 * usage.
 */
const TaskContext =
  createContext<TaskContextValue | undefined>(
    undefined
  );

/**
 * Props accepted by TaskProvider.
 */
export interface TaskProviderProps {
  children: ReactNode;
}

/**
 * Converts an unknown error into a friendly AppError.
 */
const createTaskError = (
  error: unknown,
  code: string,
  fallbackMessage: string
): AppError => {
  return {
    code,

    message:
      error instanceof Error &&
      error.message.trim().length > 0
        ? error.message
        : fallbackMessage,
  };
};

/**
 * Returns the first form-validation message.
 */
const getFirstValidationMessage = (
  values: TaskFormValues,
  options?: {
    originalDueDate?: string | null;
    originalReminderAt?: string | null;
  }
): string | null => {
  const validationErrors =
    validateTaskForm(values, {
      originalDueDate:
        options?.originalDueDate,

      originalReminderAt:
        options?.originalReminderAt,
    });

  if (
    !hasTaskFormErrors(
      validationErrors
    )
  ) {
    return null;
  }

  const firstMessage =
    Object.values(
      validationErrors
    ).find(
      (
        message
      ): message is string =>
        typeof message === 'string'
    );

  return (
    firstMessage ??
    'Check the task information.'
  );
};

/**
 * Provides task state to the complete application.
 */
export function TaskProvider({
  children,
}: TaskProviderProps) {
  /**
   * Notification settings are supplied by SettingsContext.
   */
  const {
    settings,
  } = useSettings();

  /**
   * Complete task array.
   */
  const [tasks, setTasks] =
    useState<StudyTask[]>([]);

  /**
   * Initial task loading status.
   */
  const [status, setStatus] =
    useState<AsyncStatus>('loading');

  /**
   * Separate mutation state.
   */
  const [isSaving, setIsSaving] =
    useState(false);

  /**
   * Friendly error displayed by task screens.
   */
  const [error, setError] =
    useState<AppError | null>(null);

  /**
   * Always contains the most recent task array.
   *
   * Async functions can use this reference without receiving stale
   * state from an earlier render.
   */
  const tasksRef =
    useRef<StudyTask[]>([]);

  /**
   * Prevents updates after the Provider has unmounted.
   */
  const isMountedRef = useRef(true);

  /**
   * Updates React state and the current task reference together.
   */
  const updateLocalTasks =
    useCallback(
      (
        nextTasks: StudyTask[]
      ): void => {
        tasksRef.current =
          nextTasks;

        if (isMountedRef.current) {
          setTasks(nextTasks);
        }
      },
      []
    );

  /**
   * Saves and then applies a complete task array.
   *
   * State changes only after AsyncStorage succeeds.
   */
  const persistTaskCollection =
    useCallback(
      async (
        nextTasks: StudyTask[]
      ): Promise<void> => {
        if (isMountedRef.current) {
          setIsSaving(true);
          setError(null);
        }

        try {
          await saveTasks(nextTasks);

          updateLocalTasks(nextTasks);

          if (isMountedRef.current) {
            setStatus('success');
          }
        } finally {
          if (isMountedRef.current) {
            setIsSaving(false);
          }
        }
      },
      [updateLocalTasks]
    );

  /**
   * Loads tasks from AsyncStorage.
   */
  const refreshTasks =
    useCallback(async (): Promise<void> => {
      if (isMountedRef.current) {
        setStatus('loading');
        setError(null);
      }

      try {
        const storedTasks =
          await loadTasks();

        if (!isMountedRef.current) {
          return;
        }

        updateLocalTasks(storedTasks);
        setStatus('success');
      } catch (loadError) {
        if (!isMountedRef.current) {
          return;
        }

        updateLocalTasks([]);

        setError(
          createTaskError(
            loadError,
            'TASKS_LOAD_FAILED',
            'Tasks could not be loaded.'
          )
        );

        setStatus('error');
      }
    }, [updateLocalTasks]);

  /**
   * Loads tasks once when the Provider starts.
   */
  useEffect(() => {
    isMountedRef.current = true;

    void refreshTasks();

    return () => {
      isMountedRef.current = false;
    };
  }, [refreshTasks]);

  /**
   * Returns one task without waiting for a new render.
   */
  const getTaskById =
    useCallback(
      (
        taskId: string
      ): StudyTask | undefined => {
        return tasksRef.current.find(
          (task) =>
            task.id === taskId
        );
      },
      []
    );

  /**
   * Creates a new task.
   */
  const createTask =
    useCallback(
      async (
        values: TaskFormValues
      ): Promise<StudyTask> => {
        const sanitizedValues =
          sanitizeTaskFormValues(values);

        const validationMessage =
          getFirstValidationMessage(
            sanitizedValues
          );

        if (validationMessage) {
          const validationError =
            new Error(
              validationMessage
            );

          setError({
            code: 'TASK_VALIDATION_FAILED',
            message:
              validationMessage,
          });

          throw validationError;
        }

        const currentTime =
          new Date().toISOString();

        /**
         * Build the task without a notification ID first.
         */
        const initialTask: StudyTask = {
          id: generateTaskId(),

          title:
            sanitizedValues.title,

          description:
            sanitizedValues.description,

          courseName:
            sanitizedValues.courseName,

          category:
            sanitizedValues.category,

          priority:
            sanitizedValues.priority,

          dueDate:
            dateToIsoString(
              sanitizedValues.dueDate
            ),

          reminderAt:
            sanitizedValues.reminderAt
              ? dateToIsoString(
                  sanitizedValues.reminderAt
                )
              : null,

          estimatedMinutes:
            sanitizedValues.estimatedMinutes,

          isCompleted: false,
          completedAt: null,
          notificationId: null,
          createdAt: currentTime,
          updatedAt: currentTime,
        };

        let scheduledNotificationId:
          | string
          | null = null;

        try {
          /**
           * Schedule the reminder before saving the final task.
           */
          const reminderResult =
            await scheduleTaskReminder(
              initialTask,
              {
                notificationsEnabled:
                  settings.notificationsEnabled,

                requestPermissionIfNeeded:
                  true,
              }
            );

          scheduledNotificationId =
            reminderResult.notificationId;

          const finalTask: StudyTask = {
            ...initialTask,

            notificationId:
              scheduledNotificationId,
          };

          const nextTasks = [
            finalTask,
            ...tasksRef.current,
          ];

          await persistTaskCollection(
            nextTasks
          );

          return finalTask;
        } catch (createError) {
          /**
           * Avoid leaving an orphan notification when storage fails.
           */
          if (
            scheduledNotificationId
          ) {
            try {
              await cancelTaskReminder(
                scheduledNotificationId
              );
            } catch (
              cancellationError
            ) {
              console.warn(
                '[Tasks] A reminder could not be removed after task creation failed.',
                cancellationError
              );
            }
          }

          const appError =
            createTaskError(
              createError,
              'TASK_CREATE_FAILED',
              'The task could not be created.'
            );

          if (isMountedRef.current) {
            setError(appError);
          }

          throw createError;
        }
      },
      [
        persistTaskCollection,
        settings.notificationsEnabled,
      ]
    );

  /**
   * Updates an existing task.
   */
  const updateTask =
    useCallback(
      async (
        taskId: string,
        values: TaskFormValues
      ): Promise<StudyTask> => {
        const currentTasks =
          tasksRef.current;

        const existingTask =
          currentTasks.find(
            (task) =>
              task.id === taskId
          );

        if (!existingTask) {
          const notFoundError =
            new Error(
              'The selected task no longer exists.'
            );

          setError({
            code: 'TASK_NOT_FOUND',
            message:
              notFoundError.message,
          });

          throw notFoundError;
        }

        const sanitizedValues =
          sanitizeTaskFormValues(values);

        const validationMessage =
          getFirstValidationMessage(
            sanitizedValues,
            {
              originalDueDate:
                existingTask.dueDate,

              originalReminderAt:
                existingTask.reminderAt,
            }
          );

        if (validationMessage) {
          const validationError =
            new Error(
              validationMessage
            );

          setError({
            code: 'TASK_VALIDATION_FAILED',
            message:
              validationMessage,
          });

          throw validationError;
        }

        const updatedTaskWithoutNotification: StudyTask =
          {
            ...existingTask,

            title:
              sanitizedValues.title,

            description:
              sanitizedValues.description,

            courseName:
              sanitizedValues.courseName,

            category:
              sanitizedValues.category,

            priority:
              sanitizedValues.priority,

            dueDate:
              dateToIsoString(
                sanitizedValues.dueDate
              ),

            reminderAt:
              sanitizedValues.reminderAt
                ? dateToIsoString(
                    sanitizedValues.reminderAt
                  )
                : null,

            estimatedMinutes:
              sanitizedValues.estimatedMinutes,

            notificationId: null,

            updatedAt:
              new Date().toISOString(),
          };

        let newNotificationId:
          | string
          | null = null;

        try {
          /**
           * Remove the previous reminder before creating the updated
           * reminder.
           */
          await cancelTaskReminder(
            existingTask.notificationId
          );

          const reminderResult =
            await scheduleTaskReminder(
              updatedTaskWithoutNotification,
              {
                notificationsEnabled:
                  settings.notificationsEnabled,

                requestPermissionIfNeeded:
                  true,
              }
            );

          newNotificationId =
            reminderResult.notificationId;

          const finalUpdatedTask: StudyTask =
            {
              ...updatedTaskWithoutNotification,

              notificationId:
                newNotificationId,
            };

          const nextTasks =
            currentTasks.map(
              (task) =>
                task.id === taskId
                  ? finalUpdatedTask
                  : task
            );

          await persistTaskCollection(
            nextTasks
          );

          return finalUpdatedTask;
        } catch (updateError) {
          /**
           * Remove a new reminder when the updated task could not be
           * saved.
           */
          if (newNotificationId) {
            try {
              await cancelTaskReminder(
                newNotificationId
              );
            } catch (
              cancellationError
            ) {
              console.warn(
                '[Tasks] The replacement reminder could not be removed.',
                cancellationError
              );
            }
          }

          /**
           * Attempt to restore the old task reminder.
           */
          try {
            const restoredReminder =
              await scheduleTaskReminder(
                {
                  ...existingTask,
                  notificationId: null,
                },
                {
                  notificationsEnabled:
                    settings.notificationsEnabled,

                  requestPermissionIfNeeded:
                    false,
                }
              );

            if (
              restoredReminder.notificationId
            ) {
              const repairedTasks =
                currentTasks.map(
                  (task) =>
                    task.id ===
                    existingTask.id
                      ? {
                          ...existingTask,

                          notificationId:
                            restoredReminder.notificationId,
                        }
                      : task
                );

              /**
               * Repair storage silently when possible.
               */
              try {
                await saveTasks(
                  repairedTasks
                );

                updateLocalTasks(
                  repairedTasks
                );
              } catch (
                repairStorageError
              ) {
                console.warn(
                  '[Tasks] The previous reminder ID could not be repaired in storage.',
                  repairStorageError
                );
              }
            }
          } catch (
            restoreError
          ) {
            console.warn(
              '[Tasks] The previous reminder could not be restored.',
              restoreError
            );
          }

          const appError =
            createTaskError(
              updateError,
              'TASK_UPDATE_FAILED',
              'The task could not be updated.'
            );

          if (isMountedRef.current) {
            setError(appError);
          }

          throw updateError;
        }
      },
      [
        persistTaskCollection,
        settings.notificationsEnabled,
        updateLocalTasks,
      ]
    );

  /**
   * Changes a task between pending and completed.
   */
  const toggleTaskCompletion =
    useCallback(
      async (
        taskId: string
      ): Promise<StudyTask> => {
        const currentTasks =
          tasksRef.current;

        const existingTask =
          currentTasks.find(
            (task) =>
              task.id === taskId
          );

        if (!existingTask) {
          const notFoundError =
            new Error(
              'The selected task no longer exists.'
            );

          setError({
            code: 'TASK_NOT_FOUND',
            message:
              notFoundError.message,
          });

          throw notFoundError;
        }

        const willBeCompleted =
          !existingTask.isCompleted;

        const changedAt =
          new Date().toISOString();

        let nextNotificationId:
          | string
          | null = null;

        try {
          /**
           * The old reminder is no longer correct after completion
           * status changes.
           */
          await cancelTaskReminder(
            existingTask.notificationId
          );

          const changedTask: StudyTask = {
            ...existingTask,

            isCompleted:
              willBeCompleted,

            completedAt:
              willBeCompleted
                ? changedAt
                : null,

            notificationId: null,
            updatedAt: changedAt,
          };

          /**
           * Reopening a task may schedule its future reminder again.
           */
          if (!willBeCompleted) {
            const reminderResult =
              await scheduleTaskReminder(
                changedTask,
                {
                  notificationsEnabled:
                    settings.notificationsEnabled,

                  requestPermissionIfNeeded:
                    true,
                }
              );

            nextNotificationId =
              reminderResult.notificationId;
          }

          const finalChangedTask: StudyTask =
            {
              ...changedTask,

              notificationId:
                nextNotificationId,
            };

          const nextTasks =
            currentTasks.map(
              (task) =>
                task.id === taskId
                  ? finalChangedTask
                  : task
            );

          await persistTaskCollection(
            nextTasks
          );

          return finalChangedTask;
        } catch (toggleError) {
          if (nextNotificationId) {
            try {
              await cancelTaskReminder(
                nextNotificationId
              );
            } catch (
              cancellationError
            ) {
              console.warn(
                '[Tasks] The new reminder could not be cancelled.',
                cancellationError
              );
            }
          }

          const appError =
            createTaskError(
              toggleError,
              'TASK_COMPLETION_FAILED',
              'The task status could not be changed.'
            );

          if (isMountedRef.current) {
            setError(appError);
          }

          throw toggleError;
        }
      },
      [
        persistTaskCollection,
        settings.notificationsEnabled,
      ]
    );

  /**
   * Permanently deletes one task.
   */
  const deleteTask =
    useCallback(
      async (
        taskId: string
      ): Promise<void> => {
        const currentTasks =
          tasksRef.current;

        const taskToDelete =
          currentTasks.find(
            (task) =>
              task.id === taskId
          );

        if (!taskToDelete) {
          return;
        }

        try {
          await cancelTaskReminder(
            taskToDelete.notificationId
          );

          const nextTasks =
            currentTasks.filter(
              (task) =>
                task.id !== taskId
            );

          await persistTaskCollection(
            nextTasks
          );
        } catch (deleteError) {
          const appError =
            createTaskError(
              deleteError,
              'TASK_DELETE_FAILED',
              'The task could not be deleted.'
            );

          if (isMountedRef.current) {
            setError(appError);
          }

          throw deleteError;
        }
      },
      [persistTaskCollection]
    );

  /**
   * Deletes every completed task.
   */
  const deleteCompletedTasks =
    useCallback(async (): Promise<number> => {
      const currentTasks =
        tasksRef.current;

      const completed =
        currentTasks.filter(
          (task) =>
            task.isCompleted
        );

      if (completed.length === 0) {
        return 0;
      }

      try {
        /**
         * Completed tasks should normally have no reminder, but any
         * remaining notification IDs are removed safely.
         */
        await Promise.all(
          completed.map((task) =>
            cancelTaskReminder(
              task.notificationId
            )
          )
        );

        const remainingTasks =
          currentTasks.filter(
            (task) =>
              !task.isCompleted
          );

        await persistTaskCollection(
          remainingTasks
        );

        return completed.length;
      } catch (deleteError) {
        const appError =
          createTaskError(
            deleteError,
            'COMPLETED_TASKS_DELETE_FAILED',
            'Completed tasks could not be deleted.'
          );

        if (isMountedRef.current) {
          setError(appError);
        }

        throw deleteError;
      }
    }, [persistTaskCollection]);

  /**
   * Checks notification IDs against the operating system and repairs
   * missing or outdated reminders.
   */
  const syncTaskReminders =
    useCallback(
      async (
        options: SyncReminderOptions = {}
      ): Promise<void> => {
        const notificationsEnabled =
          options.notificationsEnabled ??
          settings.notificationsEnabled;

        const requestPermissionIfNeeded =
          options.requestPermissionIfNeeded ??
          true;

        const currentTasks =
          tasksRef.current;

        const synchronizedTasks: StudyTask[] =
          [];

        let taskDataChanged = false;

        if (isMountedRef.current) {
          setIsSaving(true);
          setError(null);
        }

        try {
          /**
           * A normal loop is intentionally used because notification
           * permission and native scheduling operations should happen
           * in a controlled order.
           */
          for (const task of currentTasks) {
            let nextNotificationId =
              task.notificationId;

            const reminderShouldBeRemoved =
              !notificationsEnabled ||
              task.isCompleted ||
              !task.reminderAt;

            if (
              reminderShouldBeRemoved
            ) {
              await cancelTaskReminder(
                task.notificationId
              );

              nextNotificationId =
                null;
            } else {
              const existingReminderIsScheduled =
                task.notificationId
                  ? await isNotificationScheduled(
                      task.notificationId
                    )
                  : false;

              if (
                !existingReminderIsScheduled
              ) {
                const reminderResult =
                  await scheduleTaskReminder(
                    {
                      ...task,
                      notificationId:
                        null,
                    },
                    {
                      notificationsEnabled,

                      requestPermissionIfNeeded,
                    }
                  );

                nextNotificationId =
                  reminderResult.notificationId;
              }
            }

            if (
              nextNotificationId !==
              task.notificationId
            ) {
              taskDataChanged = true;

              synchronizedTasks.push({
                ...task,

                notificationId:
                  nextNotificationId,

                updatedAt:
                  new Date().toISOString(),
              });
            } else {
              synchronizedTasks.push(
                task
              );
            }
          }

          /**
           * Avoid unnecessary AsyncStorage writes when nothing changed.
           */
          if (taskDataChanged) {
            await saveTasks(
              synchronizedTasks
            );

            updateLocalTasks(
              synchronizedTasks
            );
          }
        } catch (syncError) {
          const appError =
            createTaskError(
              syncError,
              'REMINDER_SYNC_FAILED',
              'Task reminders could not be synchronized.'
            );

          if (isMountedRef.current) {
            setError(appError);
          }

          throw syncError;
        } finally {
          if (isMountedRef.current) {
            setIsSaving(false);
          }
        }
      },
      [
        settings.notificationsEnabled,
        updateLocalTasks,
      ]
    );

  /**
   * Removes the current error.
   */
  const clearTaskError =
    useCallback((): void => {
      setError(null);
    }, []);

  /**
   * Derived arrays are calculated from the main task array.
   *
   * They are not stored separately because that could create
   * inconsistent state.
   */
  const pendingTasks =
    useMemo(
      () =>
        tasks.filter(
          (task) =>
            !task.isCompleted
        ),
      [tasks]
    );

  const completedTasks =
    useMemo(
      () =>
        tasks.filter(
          (task) =>
            task.isCompleted
        ),
      [tasks]
    );

  /**
   * Statistics are recalculated only when tasks change.
   */
  const statistics =
    useMemo(
      () =>
        calculateTaskStatistics(
          tasks
        ),
      [tasks]
    );

  /**
   * Complete memoized Context value.
   */
  const contextValue =
    useMemo<TaskContextValue>(
      () => ({
        tasks,
        pendingTasks,
        completedTasks,
        statistics,
        status,
        isReady:
          status === 'success',
        isSaving,
        error,
        refreshTasks,
        getTaskById,
        createTask,
        updateTask,
        toggleTaskCompletion,
        deleteTask,
        deleteCompletedTasks,
        syncTaskReminders,
        clearTaskError,
      }),
      [
        tasks,
        pendingTasks,
        completedTasks,
        statistics,
        status,
        isSaving,
        error,
        refreshTasks,
        getTaskById,
        createTask,
        updateTask,
        toggleTaskCompletion,
        deleteTask,
        deleteCompletedTasks,
        syncTaskReminders,
        clearTaskError,
      ]
    );

  return (
    <TaskContext.Provider
      value={contextValue}
    >
      {children}
    </TaskContext.Provider>
  );
}

/**
 * Custom Hook used by task-related screens and components.
 */
export function useTasks(): TaskContextValue {
  const context =
    useContext(TaskContext);

  if (!context) {
    throw new Error(
      'useTasks must be used inside TaskProvider.'
    );
  }

  return context;
}