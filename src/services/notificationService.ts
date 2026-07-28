/**
 * ================================================================
 * SMART STUDY PLANNER
 * Local Notification Service
 * ================================================================
 *
 * File location:
 * src/services/notificationService.ts
 *
 * Purpose:
 * This service manages all local task-reminder notifications.
 *
 * It is responsible for:
 *
 * 1. Configuring foreground notification behaviour.
 * 2. Creating the Android notification channel.
 * 3. Checking notification permissions.
 * 4. Requesting notification permissions.
 * 5. Scheduling one-time task reminders.
 * 6. Cancelling task reminders.
 * 7. Replacing reminders when tasks are edited.
 * 8. Sending a test notification.
 * 9. Reading task information from notification taps.
 *
 * The application uses local notifications rather than remote push
 * notifications. Therefore, no backend server or Expo push token is
 * required.
 */

import {
    LogBox,
    Platform,
} from 'react-native';

import type {
    DateTriggerInput,
    NotificationPermissionsStatus,
    NotificationRequest,
    NotificationResponse,
    TimeIntervalTriggerInput,
} from 'expo-notifications';

/**
 * Expo Go on Android SDK 53+ prints a development warning because
 * remote push notifications are unavailable. This application uses
 * local scheduled notifications only.
 */
const EXPO_GO_PUSH_WARNING =
  'expo-notifications: Android Push notifications';

LogBox.ignoreLogs([
  EXPO_GO_PUSH_WARNING,
  'Android Push notifications (remote notifications)',
]);

/**
 * Load expo-notifications after temporarily filtering only the known
 * Expo Go remote-push warning. Other errors are still displayed.
 */
const originalConsoleError = console.error;

console.error = (...argumentsToLog: unknown[]): void => {
  const message = argumentsToLog
    .map((value) =>
      typeof value === 'string'
        ? value
        : String(value)
    )
    .join(' ');

  if (
    message.includes(EXPO_GO_PUSH_WARNING) ||
    message.includes(
      'Android Push notifications (remote notifications)'
    )
  ) {
    return;
  }

  originalConsoleError(...argumentsToLog);
};

const Notifications: typeof import('expo-notifications') =
  require('expo-notifications');

console.error = originalConsoleError;

import type { StudyTask } from '../types';

import {
    formatTaskDateTime,
    parseTaskDate,
} from '../utils/taskUtils';

/**
 * Permanent Android notification-channel identifier.
 *
 * Android groups notifications into channels. Users can control
 * sound, vibration and visibility for each channel through their
 * device settings.
 */
export const TASK_REMINDER_CHANNEL_ID =
  'smart-study-planner-reminders';

/**
 * Human-readable Android notification-channel name.
 */
export const TASK_REMINDER_CHANNEL_NAME =
  'Study reminders';

/**
 * Identifier placed inside notification data.
 *
 * This allows the application to distinguish task reminders from
 * other notification types that may be added in the future.
 */
export const TASK_REMINDER_NOTIFICATION_TYPE =
  'task-reminder';

/**
 * Internal application route used when a task notification is tapped.
 *
 * Example:
 * /task/task-abc123
 *
 * Expo Router will later use this value to open the relevant task.
 */
const getTaskRoute = (taskId: string): string => {
  return `/task/${encodeURIComponent(taskId)}`;
};

/**
 * Describes the permission state shown to application screens.
 */
export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unsupported';

/**
 * Result returned when checking or requesting permission.
 */
export interface NotificationPermissionResult {
  /**
   * Simplified permission state used by the UI.
   */
  status: NotificationPermissionState;

  /**
   * True when notifications can currently be scheduled.
   */
  granted: boolean;

  /**
   * False when the operating system will no longer display another
   * permission prompt.
   *
   * In that situation, the user must enable notifications manually
   * through the device settings.
   */
  canAskAgain: boolean;
}

/**
 * Reasons why a task reminder may or may not have been scheduled.
 */
export type ReminderScheduleReason =
  | 'scheduled'
  | 'unsupported-platform'
  | 'notifications-disabled'
  | 'task-completed'
  | 'missing-reminder'
  | 'invalid-reminder'
  | 'reminder-in-past'
  | 'permission-denied';

/**
 * Result returned by a task-reminder scheduling operation.
 */
export interface ScheduleTaskReminderResult {
  /**
   * True when the operating system successfully scheduled a reminder.
   */
  scheduled: boolean;

  /**
   * Notification ID returned by Expo Notifications.
   *
   * This ID must be saved inside the StudyTask so that the reminder
   * can later be cancelled or replaced.
   */
  notificationId: string | null;

  /**
   * Explains why the notification was or was not scheduled.
   */
  reason: ReminderScheduleReason;
}

/**
 * Options used when scheduling a task reminder.
 */
export interface ScheduleTaskReminderOptions {
  /**
   * Determines whether notifications are enabled in app settings.
   *
   * The default is true.
   */
  notificationsEnabled?: boolean;

  /**
   * When true, the system permission prompt may be displayed when
   * permission has not yet been granted.
   *
   * The default is true.
   */
  requestPermissionIfNeeded?: boolean;
}

/**
 * Information extracted after a user taps a task reminder.
 */
export interface TaskNotificationData extends Record<string, unknown> {
  /**
   * Notification type stored in the notification payload.
   */
  type: typeof TASK_REMINDER_NOTIFICATION_TYPE;

  /**
   * ID of the task connected to the notification.
   */
  taskId: string;

  /**
   * Expo Router path that should be opened.
   */
  url: string;
}

/**
 * Error created when a notification operation fails unexpectedly.
 */
export class AppNotificationError extends Error {
  /**
   * Notification operation that failed.
   *
   * Examples:
   * - configure
   * - permission
   * - schedule
   * - cancel
   * - read
   */
  public readonly operation: string;

  /**
   * Original error returned by Expo Notifications.
   */
  public readonly originalError: unknown;

  constructor(
    message: string,
    operation: string,
    originalError: unknown
  ) {
    super(message);

    this.name = 'AppNotificationError';
    this.operation = operation;
    this.originalError = originalError;
  }
}

/**
 * Notifications are currently implemented only for Android and iOS.
 *
 * This guard prevents notification functions from being executed when
 * the application is opened through a web browser.
 */
export const notificationsAreSupported =
  (): boolean => {
    return (
      Platform.OS === 'android' ||
      Platform.OS === 'ios'
    );
  };

/**
 * Configures how a notification should behave when the application
 * is already open in the foreground.
 *
 * Without a foreground handler, a scheduled notification can arrive
 * while the application is open without displaying a visible banner.
 *
 * This handler:
 * - Shows a banner.
 * - Adds the notification to the notification list.
 * - Plays the default notification sound.
 * - Does not change the application badge.
 */
if (notificationsAreSupported()) {
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
}

/**
 * Creates or updates the Android study-reminder notification channel.
 *
 * Android 8 and newer require notification channels. Android 13 also
 * requires a channel to exist before the notification permission
 * prompt can appear correctly.
 *
 * On iOS this function safely performs no operation.
 */
export const configureNotificationChannel =
  async (): Promise<void> => {
    if (Platform.OS !== 'android') {
      return;
    }

    try {
      await Notifications.setNotificationChannelAsync(
        TASK_REMINDER_CHANNEL_ID,
        {
          /**
           * Name displayed in Android system settings.
           */
          name: TASK_REMINDER_CHANNEL_NAME,

          /**
           * Description displayed in Android system settings.
           */
          description:
            'Reminders for assignments, exams, lectures and study sessions.',

          /**
           * High importance allows visible reminder banners.
           */
          importance:
            Notifications.AndroidImportance.HIGH,

          /**
           * Use the device's default notification sound.
           */
          sound: 'default',

          /**
           * Enable vibration for important study reminders.
           */
          enableVibrate: true,

          /**
           * Vibration pattern:
           * wait, vibrate, pause, vibrate.
           */
          vibrationPattern: [0, 250, 200, 250],

          /**
           * Brand colour used by supported Android devices.
           */
          lightColor: '#625BF6',

          /**
           * Allow the notification to be visible on the lock screen.
           */
          lockscreenVisibility:
            Notifications.AndroidNotificationVisibility.PUBLIC,

          /**
           * Allow supported launchers to show notification badges.
           */
          showBadge: true,
        }
      );
    } catch (error) {
      throw new AppNotificationError(
        'The Android notification channel could not be configured.',
        'configure',
        error
      );
    }
  };

/**
 * Determines whether an Expo permission response allows notifications.
 *
 * iOS provides more detailed authorization states than Android:
 *
 * - AUTHORIZED: Full permission
 * - PROVISIONAL: Quiet notification permission
 * - EPHEMERAL: Temporary notification permission
 *
 * All three states allow the application to schedule notifications.
 */
const permissionResponseAllowsNotifications = (
  permission:
    NotificationPermissionsStatus
): boolean => {
  if (Platform.OS === 'ios') {
    const iosAuthorizationStatus =
      permission.ios?.status;

    return (
      iosAuthorizationStatus ===
        Notifications.IosAuthorizationStatus.AUTHORIZED ||
      iosAuthorizationStatus ===
        Notifications.IosAuthorizationStatus.PROVISIONAL ||
      iosAuthorizationStatus ===
        Notifications.IosAuthorizationStatus.EPHEMERAL
    );
  }

  return permission.granted;
};

/**
 * Converts the native Expo permission result into the simpler
 * permission structure used by this application.
 */
const normalizePermissionResult = (
  permission:
    NotificationPermissionsStatus
): NotificationPermissionResult => {
  const granted =
    permissionResponseAllowsNotifications(permission);

  let status: NotificationPermissionState;

  if (granted) {
    status = 'granted';
  } else if (
    permission.status ===
    Notifications.PermissionStatus.DENIED
  ) {
    status = 'denied';
  } else {
    status = 'undetermined';
  }

  return {
    status,
    granted,
    canAskAgain: permission.canAskAgain,
  };
};

/**
 * Checks current notification permission without showing a prompt.
 */
export const getNotificationPermission =
  async (): Promise<NotificationPermissionResult> => {
    if (!notificationsAreSupported()) {
      return {
        status: 'unsupported',
        granted: false,
        canAskAgain: false,
      };
    }

    try {
      const permission =
        await Notifications.getPermissionsAsync();

      return normalizePermissionResult(permission);
    } catch (error) {
      throw new AppNotificationError(
        'Notification permission could not be checked.',
        'permission',
        error
      );
    }
  };

/**
 * Requests notification permission when required.
 *
 * Android:
 * The notification channel is created before requesting permission.
 *
 * iOS:
 * Permission is requested for alerts, sounds and badge access.
 */
export const requestNotificationPermission =
  async (): Promise<NotificationPermissionResult> => {
    if (!notificationsAreSupported()) {
      return {
        status: 'unsupported',
        granted: false,
        canAskAgain: false,
      };
    }

    /**
     * Android 13 requires a notification channel before its permission
     * prompt can be displayed.
     */
    await configureNotificationChannel();

    try {
      /**
       * Avoid showing another prompt when permission is already
       * available.
       */
      const currentPermission =
        await Notifications.getPermissionsAsync();

      if (
        permissionResponseAllowsNotifications(
          currentPermission
        )
      ) {
        return normalizePermissionResult(
          currentPermission
        );
      }

      /**
       * The operating system may prevent the app from asking again.
       */
      if (!currentPermission.canAskAgain) {
        return normalizePermissionResult(
          currentPermission
        );
      }

      const requestedPermission =
        await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });

      return normalizePermissionResult(
        requestedPermission
      );
    } catch (error) {
      throw new AppNotificationError(
        'Notification permission could not be requested.',
        'permission',
        error
      );
    }
  };

/**
 * Returns the permission that should be used during scheduling.
 *
 * When requestPermissionIfNeeded is false, the application only checks
 * the existing permission and does not display a system prompt.
 */
const resolveSchedulingPermission = async (
  requestPermissionIfNeeded: boolean
): Promise<NotificationPermissionResult> => {
  if (requestPermissionIfNeeded) {
    return requestNotificationPermission();
  }

  return getNotificationPermission();
};

/**
 * Creates a notification title for a study task.
 */
const createTaskNotificationTitle = (
  task: StudyTask
): string => {
  switch (task.category) {
    case 'exam':
      return `Exam reminder: ${task.title}`;

    case 'assignment':
      return `Assignment reminder: ${task.title}`;

    case 'lecture':
      return `Lecture reminder: ${task.title}`;

    case 'study':
      return `Study reminder: ${task.title}`;

    case 'personal':
    default:
      return `Task reminder: ${task.title}`;
  }
};

/**
 * Creates a notification body containing course and deadline details.
 */
const createTaskNotificationBody = (
  task: StudyTask
): string => {
  const courseLabel =
    task.courseName.trim() || 'Study Planner';

  return `${courseLabel} • Due ${formatTaskDateTime(
    task.dueDate
  )}`;
};

/**
 * Creates the data stored inside a task notification.
 *
 * Notification data is not directly shown to the user. It allows the
 * application to determine which task should open after a notification
 * is tapped.
 */
const createTaskNotificationData = (
  task: StudyTask
): TaskNotificationData => {
  return {
    type: TASK_REMINDER_NOTIFICATION_TYPE,
    taskId: task.id,
    url: getTaskRoute(task.id),
  };
};

/**
 * Schedules one local task reminder.
 *
 * The function returns a detailed result instead of throwing errors
 * for normal situations such as:
 *
 * - Notifications being disabled
 * - No reminder being selected
 * - A completed task
 * - A past reminder date
 * - Permission being denied
 *
 * Unexpected native failures still throw AppNotificationError.
 */
export const scheduleTaskReminder = async (
  task: StudyTask,
  options: ScheduleTaskReminderOptions = {}
): Promise<ScheduleTaskReminderResult> => {
  const {
    notificationsEnabled = true,
    requestPermissionIfNeeded = true,
  } = options;

  /**
   * Notifications cannot run in the web version.
   */
  if (!notificationsAreSupported()) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'unsupported-platform',
    };
  }

  /**
   * Respect the user's notification preference.
   */
  if (!notificationsEnabled) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'notifications-disabled',
    };
  }

  /**
   * Completed tasks should never create new reminders.
   */
  if (task.isCompleted) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'task-completed',
    };
  }

  /**
   * A null reminder means the user selected no reminder.
   */
  if (!task.reminderAt) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'missing-reminder',
    };
  }

  const reminderDate = parseTaskDate(
    task.reminderAt
  );

  /**
   * Protect the application from invalid stored date strings.
   */
  if (!reminderDate) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'invalid-reminder',
    };
  }

  /**
   * The operating system cannot schedule a useful one-time reminder
   * for a time that has already passed.
   */
  if (reminderDate.getTime() <= Date.now()) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'reminder-in-past',
    };
  }

  const permission =
    await resolveSchedulingPermission(
      requestPermissionIfNeeded
    );

  if (!permission.granted) {
    return {
      scheduled: false,
      notificationId: null,
      reason: 'permission-denied',
    };
  }

  /**
   * Ensure the Android channel exists before scheduling.
   */
  await configureNotificationChannel();

  try {
    /**
     * A DATE trigger creates a one-time notification for the exact
     * reminder date selected by the user.
     */
    const trigger: DateTriggerInput =
      {
        type:
          Notifications
            .SchedulableTriggerInputTypes.DATE,

        date: reminderDate,

        /**
         * channelId is used only by Android.
         */
        ...(Platform.OS === 'android'
          ? {
              channelId:
                TASK_REMINDER_CHANNEL_ID,
            }
          : {}),
      };

    const notificationId =
      await Notifications.scheduleNotificationAsync(
        {
          content: {
            title:
              createTaskNotificationTitle(task),

            body:
              createTaskNotificationBody(task),

            /**
             * Default notification sound.
             */
            sound: 'default',

            /**
             * Purple notification accent on Android.
             */
            color: '#625BF6',

            /**
             * High Android priority supports visible reminders.
             */
            priority:
              Notifications
                .AndroidNotificationPriority.HIGH,

            /**
             * Data is used to navigate to the correct task after the
             * user taps the notification.
             */
            data:
              createTaskNotificationData(task),
          },

          trigger,
        }
      );

    return {
      scheduled: true,
      notificationId,
      reason: 'scheduled',
    };
  } catch (error) {
    throw new AppNotificationError(
      `The reminder for "${task.title}" could not be scheduled.`,
      'schedule',
      error
    );
  }
};

/**
 * Cancels one scheduled notification using its Expo notification ID.
 *
 * Null and empty IDs are ignored safely.
 */
export const cancelTaskReminder = async (
  notificationId: string | null | undefined
): Promise<void> => {
  const cleanedNotificationId =
    notificationId?.trim();

  if (
    !cleanedNotificationId ||
    !notificationsAreSupported()
  ) {
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(
      cleanedNotificationId
    );
  } catch (error) {
    throw new AppNotificationError(
      'The scheduled task reminder could not be cancelled.',
      'cancel',
      error
    );
  }
};

/**
 * Replaces the reminder attached to an existing task.
 *
 * This function is used when:
 *
 * - A task is edited
 * - A deadline changes
 * - A reminder time changes
 * - A task is completed
 * - Notifications are disabled
 *
 * The old notification is cancelled first, and then the current task
 * configuration is evaluated.
 */
export const replaceTaskReminder = async (
  task: StudyTask,
  previousNotificationId:
    | string
    | null
    | undefined,
  options: ScheduleTaskReminderOptions = {}
): Promise<ScheduleTaskReminderResult> => {
  /**
   * Remove the old reminder to prevent duplicate notifications.
   */
  await cancelTaskReminder(
    previousNotificationId
  );

  /**
   * scheduleTaskReminder automatically handles completed tasks,
   * disabled settings and missing reminder values.
   */
  return scheduleTaskReminder(task, options);
};

/**
 * Returns all notifications currently scheduled by the application.
 */
export const getAllScheduledNotifications =
  async (): Promise<
    NotificationRequest[]
  > => {
    if (!notificationsAreSupported()) {
      return [];
    }

    try {
      return await Notifications.getAllScheduledNotificationsAsync();
    } catch (error) {
      throw new AppNotificationError(
        'Scheduled notifications could not be loaded.',
        'read',
        error
      );
    }
  };

/**
 * Checks whether a specific notification ID is still scheduled.
 *
 * This is useful because operating-system data and AsyncStorage data
 * can occasionally become different after reinstalling or resetting
 * an application.
 */
export const isNotificationScheduled = async (
  notificationId: string | null | undefined
): Promise<boolean> => {
  const cleanedNotificationId =
    notificationId?.trim();

  if (!cleanedNotificationId) {
    return false;
  }

  const scheduledNotifications =
    await getAllScheduledNotifications();

  return scheduledNotifications.some(
    (notification) =>
      notification.identifier ===
      cleanedNotificationId
  );
};

/**
 * Determines whether a scheduled notification belongs to one of our
 * task reminders.
 */
const isTaskReminderNotification = (
  notification:
    NotificationRequest
): boolean => {
  const data =
    notification.content.data;

  return (
    data?.type ===
      TASK_REMINDER_NOTIFICATION_TYPE &&
    typeof data.taskId === 'string'
  );
};

/**
 * Returns only the task reminders scheduled by Smart Study Planner.
 */
export const getScheduledTaskReminders =
  async (): Promise<
    NotificationRequest[]
  > => {
    const scheduledNotifications =
      await getAllScheduledNotifications();

    return scheduledNotifications.filter(
      isTaskReminderNotification
    );
  };

/**
 * Cancels every task reminder created by this application.
 *
 * We do not call cancelAllScheduledNotificationsAsync because future
 * app features could introduce other notification types. Filtering by
 * notification data prevents unrelated notifications from being
 * cancelled.
 */
export const cancelAllTaskReminders =
  async (): Promise<void> => {
    const taskReminders =
      await getScheduledTaskReminders();

    try {
      await Promise.all(
        taskReminders.map((notification) =>
          Notifications.cancelScheduledNotificationAsync(
            notification.identifier
          )
        )
      );
    } catch (error) {
      throw new AppNotificationError(
        'One or more task reminders could not be cancelled.',
        'cancel',
        error
      );
    }
  };

/**
 * Sends a notification after two seconds.
 *
 * This will be connected to a "Test notification" button on the
 * Settings screen. It provides an easy way to demonstrate device
 * notifications during the project presentation.
 */
export const scheduleTestNotification =
  async (): Promise<ScheduleTaskReminderResult> => {
    if (!notificationsAreSupported()) {
      return {
        scheduled: false,
        notificationId: null,
        reason: 'unsupported-platform',
      };
    }

    const permission =
      await requestNotificationPermission();

    if (!permission.granted) {
      return {
        scheduled: false,
        notificationId: null,
        reason: 'permission-denied',
      };
    }

    await configureNotificationChannel();

    try {
      const trigger: TimeIntervalTriggerInput =
        {
          type:
            Notifications
              .SchedulableTriggerInputTypes
              .TIME_INTERVAL,

          seconds: 2,

          repeats: false,

          ...(Platform.OS === 'android'
            ? {
                channelId:
                  TASK_REMINDER_CHANNEL_ID,
              }
            : {}),
        };

      const notificationId =
        await Notifications.scheduleNotificationAsync(
          {
            content: {
              title:
                'Smart Study Planner is ready',

              body:
                'Your study reminders are working correctly.',

              sound: 'default',

              color: '#625BF6',

              priority:
                Notifications
                  .AndroidNotificationPriority.HIGH,

              data: {
                type: 'test-notification',
                url: '/settings',
              },
            },

            trigger,
          }
        );

      return {
        scheduled: true,
        notificationId,
        reason: 'scheduled',
      };
    } catch (error) {
      throw new AppNotificationError(
        'The test notification could not be scheduled.',
        'schedule',
        error
      );
    }
  };

/**
 * Clears the application icon badge where badge functionality is
 * supported by the operating system and launcher.
 */
export const clearNotificationBadge =
  async (): Promise<void> => {
    if (!notificationsAreSupported()) {
      return;
    }

    try {
      await Notifications.setBadgeCountAsync(0);
    } catch (error) {
      /**
       * Badge support differs across Android launchers. A badge
       * failure should not prevent the application from running.
       */
      console.warn(
        '[Notifications] The app badge could not be cleared.',
        error
      );
    }
  };

/**
 * Runtime validation for data read from a notification response.
 *
 * Notification data has an unknown structure at runtime, so we must
 * validate it before using its task ID for navigation.
 */
const isTaskNotificationData = (
  value: unknown
): value is TaskNotificationData => {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return false;
  }

  const data =
    value as Record<string, unknown>;

  return (
    data.type ===
      TASK_REMINDER_NOTIFICATION_TYPE &&
    typeof data.taskId === 'string' &&
    data.taskId.trim().length > 0 &&
    typeof data.url === 'string' &&
    data.url.trim().length > 0
  );
};

/**
 * Extracts validated task information after the user taps a
 * notification.
 *
 * Null is returned when:
 * - The notification is not a task reminder
 * - The notification data is incomplete
 * - The task ID is invalid
 */
export const getTaskDataFromNotificationResponse = (
  response:
    NotificationResponse
): TaskNotificationData | null => {
  const notificationData =
    response.notification.request.content.data;

  if (
    !isTaskNotificationData(
      notificationData
    )
  ) {
    return null;
  }

  return notificationData;
};

/**
 * Adds a listener that runs whenever the user taps a notification.
 *
 * The listener returns only validated task-notification information.
 * Other notifications return null.
 *
 * The returned subscription must be removed when the React component
 * or custom Hook is unmounted.
 */
export const addTaskNotificationResponseListener = (
  listener: (
    data: TaskNotificationData | null,
    response:
      NotificationResponse
  ) => void
): ReturnType<
  typeof Notifications.addNotificationResponseReceivedListener
> | null => {
  if (!notificationsAreSupported()) {
    return null;
  }

  return Notifications.addNotificationResponseReceivedListener(
    (response) => {
      const taskData =
        getTaskDataFromNotificationResponse(
          response
        );

      listener(taskData, response);
    }
  );
};

/**
 * Exporting one service object provides a convenient option for files
 * that prefer one grouped import.
 */
export const notificationService = {
  notificationsAreSupported,
  configureNotificationChannel,
  getNotificationPermission,
  requestNotificationPermission,
  scheduleTaskReminder,
  cancelTaskReminder,
  replaceTaskReminder,
  getAllScheduledNotifications,
  isNotificationScheduled,
  getScheduledTaskReminders,
  cancelAllTaskReminders,
  scheduleTestNotification,
  clearNotificationBadge,
  getTaskDataFromNotificationResponse,
  addTaskNotificationResponseListener,
} as const;