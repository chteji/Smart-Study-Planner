/**
 * ================================================================
 * SMART STUDY PLANNER
 * Shared TypeScript Types
 * ================================================================
 *
 * File location:
 * src/types/index.ts
 *
 * Purpose:
 * This file contains the shared data types used throughout the app.
 *
 * Keeping the types in one location gives us:
 * 1. Consistent data across all screens.
 * 2. Better TypeScript error checking.
 * 3. Safer AsyncStorage data.
 * 4. Properly typed API responses.
 * 5. Easier maintenance and cleaner architecture.
 */

/**
 * Determines the importance of a study task.
 *
 * A union type is used instead of a normal string so that TypeScript
 * prevents unsupported values such as "very high" or "urgent".
 */
export type TaskPriority = 'low' | 'medium' | 'high';

/**
 * Represents the academic category assigned to a task.
 *
 * Categories make it possible to filter tasks and show different
 * category icons on the task cards.
 */
export type TaskCategory =
  | 'assignment'
  | 'exam'
  | 'lecture'
  | 'study'
  | 'personal';

/**
 * Represents the theme selected by the user.
 *
 * system:
 * The application follows the light or dark setting of the device.
 *
 * light:
 * The application always uses the light theme.
 *
 * dark:
 * The application always uses the dark theme.
 */
export type ThemeMode = 'system' | 'light' | 'dark';

/**
 * Represents the completion filter on the task-list screen.
 */
export type CompletionFilter = 'all' | 'pending' | 'completed';

/**
 * Represents the available methods for sorting tasks.
 */
export type TaskSortOption =
  | 'dueDate'
  | 'priority'
  | 'createdAt'
  | 'title';

/**
 * Main task model used by the entire application.
 *
 * Dates are stored as ISO strings instead of Date objects because
 * AsyncStorage stores information as JSON text. ISO strings can be
 * converted back into JavaScript Date objects when needed.
 */
export interface StudyTask {
  /**
   * Unique ID used to identify, edit and delete the task.
   */
  id: string;

  /**
   * Main task title displayed on task cards.
   */
  title: string;

  /**
   * Optional longer explanation of the task.
   */
  description: string;

  /**
   * Course or module connected to the task.
   *
   * Example:
   * "Advanced Mobile Development"
   */
  courseName: string;

  /**
   * Academic category selected by the user.
   */
  category: TaskCategory;

  /**
   * Importance level selected by the user.
   */
  priority: TaskPriority;

  /**
   * Deadline saved as an ISO date string.
   *
   * Example:
   * "2026-07-28T09:00:00.000Z"
   */
  dueDate: string;

  /**
   * Optional reminder date and time.
   *
   * A null value means the user did not request a reminder.
   */
  reminderAt: string | null;

  /**
   * Approximate number of minutes required to complete the task.
   *
   * This will also be used to calculate study workload statistics.
   */
  estimatedMinutes: number;

  /**
   * Stores whether the task has been completed.
   */
  isCompleted: boolean;

  /**
   * Stores when the task was completed.
   *
   * A null value means the task is still pending.
   */
  completedAt: string | null;

  /**
   * ID returned by Expo Notifications after scheduling a reminder.
   *
   * We save this ID so the reminder can be cancelled when the user
   * edits, completes or deletes the task.
   */
  notificationId: string | null;

  /**
   * Date and time when the task was originally created.
   */
  createdAt: string;

  /**
   * Date and time when the task was last changed.
   */
  updatedAt: string;
}

/**
 * Represents the values entered inside the Add/Edit Task form.
 *
 * This is intentionally separate from StudyTask because a new task
 * does not yet have:
 * - an ID
 * - createdAt
 * - updatedAt
 * - completion information
 * - a notification ID
 *
 * Those values will be generated automatically by the application.
 */
export interface TaskFormValues {
  /**
   * Required title entered by the user.
   */
  title: string;

  /**
   * Optional detailed task description.
   */
  description: string;

  /**
   * Course or module name.
   */
  courseName: string;

  /**
   * Selected academic task category.
   */
  category: TaskCategory;

  /**
   * Selected priority level.
   */
  priority: TaskPriority;

  /**
   * JavaScript Date object selected through the date/time picker.
   */
  dueDate: Date;

  /**
   * Optional notification reminder date.
   */
  reminderAt: Date | null;

  /**
   * Estimated study duration in minutes.
   */
  estimatedMinutes: number;
}

/**
 * Represents all filters selected on the Tasks screen.
 */
export interface TaskFilters {
  /**
   * Search text used to match titles, descriptions and course names.
   */
  searchText: string;

  /**
   * Category selected by the user.
   *
   * "all" means tasks from every category are shown.
   */
  category: TaskCategory | 'all';

  /**
   * Priority selected by the user.
   *
   * "all" means tasks from every priority are shown.
   */
  priority: TaskPriority | 'all';

  /**
   * Controls whether all, pending or completed tasks are shown.
   */
  completion: CompletionFilter;

  /**
   * Controls how the filtered tasks are ordered.
   */
  sortBy: TaskSortOption;
}

/**
 * Application settings saved inside AsyncStorage.
 */
export interface AppSettings {
  /**
   * Student name displayed on the dashboard.
   */
  displayName: string;

  /**
   * Selected application theme.
   */
  themeMode: ThemeMode;

  /**
   * Enables or disables reminder notifications.
   */
  notificationsEnabled: boolean;

  /**
   * Enables or disables location-based weather information.
   */
  locationWeatherEnabled: boolean;

  /**
   * Default reminder time before a deadline, measured in minutes.
   *
   * Example:
   * 60 means one hour before the deadline.
   */
  defaultReminderMinutes: number;

  /**
   * Determines whether the welcome/onboarding screen was completed.
   */
  onboardingCompleted: boolean;

  /**
   * Determines which day is considered the beginning of the week.
   *
   * 0 represents Sunday.
   * 1 represents Monday.
   */
  weekStartsOn: 0 | 1;
}

/**
 * Calculated statistics displayed on the dashboard.
 *
 * These values are calculated from the task array and are not stored
 * separately in AsyncStorage.
 */
export interface TaskStatistics {
  /**
   * Total number of tasks.
   */
  total: number;

  /**
   * Number of completed tasks.
   */
  completed: number;

  /**
   * Number of incomplete tasks.
   */
  pending: number;

  /**
   * Number of tasks whose deadline has already passed.
   */
  overdue: number;

  /**
   * Number of tasks due on the current day.
   */
  dueToday: number;

  /**
   * Number of high-priority pending tasks.
   */
  highPriority: number;

  /**
   * Total estimated minutes for all pending tasks.
   */
  remainingStudyMinutes: number;

  /**
   * Completion percentage between 0 and 100.
   */
  completionPercentage: number;
}

/**
 * Simplified weather model used by our application's UI.
 *
 * The external API response will be converted into this model before
 * being displayed on the dashboard.
 */
export interface WeatherData {
  /**
   * Current temperature in degrees Celsius.
   */
  temperature: number;

  /**
   * Temperature as it feels to the user.
   */
  apparentTemperature: number;

  /**
   * Weather interpretation code returned by the API.
   */
  weatherCode: number;

  /**
   * Current wind speed in kilometres per hour.
   */
  windSpeed: number;

  /**
   * True when it is currently daytime.
   */
  isDay: boolean;

  /**
   * Human-readable city or area name.
   */
  locationLabel: string;

  /**
   * Date and time when the weather information was downloaded.
   */
  fetchedAt: string;
}

/**
 * Represents the JSON structure returned by the Open-Meteo current
 * weather endpoint.
 *
 * Typing an external API response demonstrates correct TypeScript
 * usage and protects the application from incorrectly accessing
 * properties that do not exist.
 */
export interface OpenMeteoCurrentResponse {
  /**
   * Latitude used by the weather service.
   */
  latitude: number;

  /**
   * Longitude used by the weather service.
   */
  longitude: number;

  /**
   * Timezone name returned by the service.
   */
  timezone: string;

  /**
   * Current weather information returned by Open-Meteo.
   */
  current: {
    /**
     * Time of the current weather measurement.
     */
    time: string;

    /**
     * Current temperature.
     */
    temperature_2m: number;

    /**
     * Current apparent temperature.
     */
    apparent_temperature: number;

    /**
     * Numeric weather condition code.
     */
    weather_code: number;

    /**
     * Current wind speed.
     */
    wind_speed_10m: number;

    /**
     * 1 means daytime and 0 means nighttime.
     */
    is_day: number;
  };

  /**
   * Units connected to the current weather values.
   */
  current_units?: {
    temperature_2m?: string;
    apparent_temperature?: string;
    wind_speed_10m?: string;
  };
}

/**
 * Represents the result returned by Expo Location after reverse
 * geocoding the student's coordinates.
 */
export interface LocationLabel {
  /**
   * City name, when available.
   */
  city: string | null;

  /**
   * Region or state name, when available.
   */
  region: string | null;

  /**
   * Country name, when available.
   */
  country: string | null;
}

/**
 * Reusable status for asynchronous operations such as:
 * - reading AsyncStorage
 * - requesting location
 * - downloading weather information
 */
export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Reusable structure for API and storage errors.
 */
export interface AppError {
  /**
   * Short error identifier useful during debugging.
   */
  code: string;

  /**
   * Friendly error message that can be displayed to the user.
   */
  message: string;
}