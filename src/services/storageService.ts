/**
 * ================================================================
 * SMART STUDY PLANNER
 * AsyncStorage Service
 * ================================================================
 *
 * File location:
 * src/services/storageService.ts
 *
 * Purpose:
 * This service is responsible for saving and reading application
 * information from AsyncStorage.
 *
 * The service stores:
 * 1. Study tasks
 * 2. Application settings
 * 3. Cached weather information
 * 4. Application version information
 *
 * Keeping storage logic in one service prevents screen components
 * and Context providers from directly accessing AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
    DEFAULT_SETTINGS,
    STORAGE_KEYS,
} from '../constants';

import type {
    AppSettings,
    StudyTask,
    TaskCategory,
    TaskPriority,
    ThemeMode,
    WeatherData,
} from '../types';

/**
 * Stores the coordinates that were used when weather information
 * was downloaded.
 */
export interface WeatherCoordinates {
  latitude: number;
  longitude: number;
}

/**
 * Complete structure saved in the weather-cache storage key.
 *
 * The timestamp allows the application to decide whether the cached
 * information is still recent enough to display.
 */
export interface WeatherCacheRecord {
  data: WeatherData;
  coordinates: WeatherCoordinates;
  cachedAt: string;
}

/**
 * Custom error generated when an AsyncStorage operation fails.
 *
 * A custom error gives us more useful debugging information than
 * a generic JavaScript error.
 */
export class AppStorageError extends Error {
  /**
   * Storage operation that failed.
   *
   * Examples:
   * - read
   * - write
   * - remove
   */
  public readonly operation: string;

  /**
   * AsyncStorage key involved in the failed operation.
   */
  public readonly storageKey: string;

  /**
   * Original error returned by AsyncStorage.
   */
  public readonly originalError: unknown;

  constructor(
    message: string,
    operation: string,
    storageKey: string,
    originalError: unknown
  ) {
    super(message);

    this.name = 'AppStorageError';
    this.operation = operation;
    this.storageKey = storageKey;
    this.originalError = originalError;
  }
}

/**
 * Valid values accepted by stored tasks and settings.
 *
 * Sets are used because checking membership with Set.has() is clear
 * and efficient.
 */
const VALID_TASK_CATEGORIES = new Set<TaskCategory>([
  'assignment',
  'exam',
  'lecture',
  'study',
  'personal',
]);

const VALID_TASK_PRIORITIES = new Set<TaskPriority>([
  'low',
  'medium',
  'high',
]);

const VALID_THEME_MODES = new Set<ThemeMode>([
  'system',
  'light',
  'dark',
]);

/**
 * Checks whether an unknown value is a normal JavaScript object.
 *
 * AsyncStorage returns JSON, which initially has an unknown shape.
 * This function allows us to inspect that shape safely.
 */
const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
};

/**
 * Checks whether an unknown value is a valid date string.
 */
const isValidDateString = (
  value: unknown
): value is string => {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !Number.isNaN(Date.parse(value))
  );
};

/**
 * Checks whether a value is either a string or null.
 */
const isNullableString = (
  value: unknown
): value is string | null => {
  return value === null || typeof value === 'string';
};

/**
 * Checks whether a value is either a valid date string or null.
 */
const isNullableDateString = (
  value: unknown
): value is string | null => {
  return value === null || isValidDateString(value);
};

/**
 * Checks whether a number is finite.
 *
 * Number.isFinite rejects:
 * - NaN
 * - Infinity
 * - numeric strings such as "60"
 */
const isFiniteNumber = (
  value: unknown
): value is number => {
  return (
    typeof value === 'number' &&
    Number.isFinite(value)
  );
};

/**
 * Validates one stored task.
 *
 * AsyncStorage does not automatically guarantee that saved JSON
 * still follows our StudyTask interface. Runtime validation protects
 * the application from damaged, incomplete or manually modified data.
 */
const isValidStudyTask = (
  value: unknown
): value is StudyTask => {
  if (!isRecord(value)) {
    return false;
  }

  const categoryIsValid =
    typeof value.category === 'string' &&
    VALID_TASK_CATEGORIES.has(
      value.category as TaskCategory
    );

  const priorityIsValid =
    typeof value.priority === 'string' &&
    VALID_TASK_PRIORITIES.has(
      value.priority as TaskPriority
    );

  return (
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&

    typeof value.title === 'string' &&
    value.title.trim().length > 0 &&

    typeof value.description === 'string' &&

    typeof value.courseName === 'string' &&

    categoryIsValid &&
    priorityIsValid &&

    isValidDateString(value.dueDate) &&
    isNullableDateString(value.reminderAt) &&

    isFiniteNumber(value.estimatedMinutes) &&
    value.estimatedMinutes >= 0 &&

    typeof value.isCompleted === 'boolean' &&
    isNullableDateString(value.completedAt) &&
    isNullableString(value.notificationId) &&

    isValidDateString(value.createdAt) &&
    isValidDateString(value.updatedAt)
  );
};

/**
 * Validates weather information before using cached API data.
 */
const isValidWeatherData = (
  value: unknown
): value is WeatherData => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isFiniteNumber(value.temperature) &&
    isFiniteNumber(value.apparentTemperature) &&
    isFiniteNumber(value.weatherCode) &&
    isFiniteNumber(value.windSpeed) &&
    typeof value.isDay === 'boolean' &&
    typeof value.locationLabel === 'string' &&
    isValidDateString(value.fetchedAt)
  );
};

/**
 * Validates cached latitude and longitude values.
 */
const isValidCoordinates = (
  value: unknown
): value is WeatherCoordinates => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isFiniteNumber(value.latitude) &&
    isFiniteNumber(value.longitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
};

/**
 * Validates the complete weather-cache record.
 */
const isValidWeatherCacheRecord = (
  value: unknown
): value is WeatherCacheRecord => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isValidWeatherData(value.data) &&
    isValidCoordinates(value.coordinates) &&
    isValidDateString(value.cachedAt)
  );
};

/**
 * Reads and parses JSON from one AsyncStorage key.
 *
 * When JSON is damaged:
 * 1. The corrupted value is removed.
 * 2. A warning is written to the development console.
 * 3. Null is returned so the application can use safe defaults.
 */
const readJsonValue = async (
  storageKey: string
): Promise<unknown | null> => {
  let storedText: string | null;

  try {
    storedText =
      await AsyncStorage.getItem(storageKey);
  } catch (error) {
    throw new AppStorageError(
      `Could not read data from ${storageKey}.`,
      'read',
      storageKey,
      error
    );
  }

  /**
   * Null means the application has not saved this information yet.
   */
  if (storedText === null) {
    return null;
  }

  try {
    return JSON.parse(storedText) as unknown;
  } catch (error) {
    console.warn(
      `[Storage] Invalid JSON was found in ${storageKey}. The damaged value will be removed.`,
      error
    );

    try {
      await AsyncStorage.removeItem(storageKey);
    } catch (removeError) {
      console.warn(
        `[Storage] The damaged value in ${storageKey} could not be removed.`,
        removeError
      );
    }

    return null;
  }
};

/**
 * Converts a value into JSON and saves it to AsyncStorage.
 */
const writeJsonValue = async (
  storageKey: string,
  value: unknown
): Promise<void> => {
  try {
    const serializedValue = JSON.stringify(value);

    await AsyncStorage.setItem(
      storageKey,
      serializedValue
    );
  } catch (error) {
    throw new AppStorageError(
      `Could not save data to ${storageKey}.`,
      'write',
      storageKey,
      error
    );
  }
};

/**
 * Removes one item from AsyncStorage.
 */
const removeStoredValue = async (
  storageKey: string
): Promise<void> => {
  try {
    await AsyncStorage.removeItem(storageKey);
  } catch (error) {
    throw new AppStorageError(
      `Could not remove data from ${storageKey}.`,
      'remove',
      storageKey,
      error
    );
  }
};

/**
 * Reads all tasks from AsyncStorage.
 *
 * Invalid task entries are ignored instead of crashing the complete
 * application.
 */
export const loadTasks = async (): Promise<
  StudyTask[]
> => {
  const storedValue = await readJsonValue(
    STORAGE_KEYS.tasks
  );

  /**
   * A new user has no stored tasks.
   */
  if (storedValue === null) {
    return [];
  }

  /**
   * The task storage value must always be an array.
   */
  if (!Array.isArray(storedValue)) {
    console.warn(
      '[Storage] Stored task data was not an array. An empty task list will be used.'
    );

    return [];
  }

  /**
   * Keep only entries that match the complete StudyTask structure.
   */
  const validTasks = storedValue.filter(
    isValidStudyTask
  );

  /**
   * Warn developers when one or more invalid entries were removed.
   */
  if (validTasks.length !== storedValue.length) {
    console.warn(
      `[Storage] ${
        storedValue.length - validTasks.length
      } invalid stored task(s) were ignored.`
    );
  }

  return validTasks;
};

/**
 * Saves the complete task array.
 *
 * The entire list is saved after every create, update, completion
 * or delete operation.
 */
export const saveTasks = async (
  tasks: StudyTask[]
): Promise<void> => {
  /**
   * Prevent invalid data from being written by our own code.
   */
  const everyTaskIsValid = tasks.every(
    isValidStudyTask
  );

  if (!everyTaskIsValid) {
    throw new AppStorageError(
      'The task list contains invalid data and cannot be saved.',
      'write',
      STORAGE_KEYS.tasks,
      null
    );
  }

  await writeJsonValue(
    STORAGE_KEYS.tasks,
    tasks
  );
};

/**
 * Normalizes saved application settings.
 *
 * New default properties can be added in future versions without
 * breaking settings saved by an older version of the application.
 */
const normalizeSettings = (
  value: unknown
): AppSettings => {
  if (!isRecord(value)) {
    return {
      ...DEFAULT_SETTINGS,
    };
  }

  const displayName =
    typeof value.displayName === 'string' &&
    value.displayName.trim().length > 0
      ? value.displayName.trim()
      : DEFAULT_SETTINGS.displayName;

  const themeMode =
    typeof value.themeMode === 'string' &&
    VALID_THEME_MODES.has(
      value.themeMode as ThemeMode
    )
      ? (value.themeMode as ThemeMode)
      : DEFAULT_SETTINGS.themeMode;

  const notificationsEnabled =
    typeof value.notificationsEnabled ===
    'boolean'
      ? value.notificationsEnabled
      : DEFAULT_SETTINGS.notificationsEnabled;

  const locationWeatherEnabled =
    typeof value.locationWeatherEnabled ===
    'boolean'
      ? value.locationWeatherEnabled
      : DEFAULT_SETTINGS.locationWeatherEnabled;

  const defaultReminderMinutes =
    isFiniteNumber(
      value.defaultReminderMinutes
    ) &&
    value.defaultReminderMinutes >= 0
      ? Math.round(
          value.defaultReminderMinutes
        )
      : DEFAULT_SETTINGS.defaultReminderMinutes;

  const onboardingCompleted =
    typeof value.onboardingCompleted ===
    'boolean'
      ? value.onboardingCompleted
      : DEFAULT_SETTINGS.onboardingCompleted;

  const weekStartsOn =
    value.weekStartsOn === 0 ||
    value.weekStartsOn === 1
      ? value.weekStartsOn
      : DEFAULT_SETTINGS.weekStartsOn;

  return {
    displayName,
    themeMode,
    notificationsEnabled,
    locationWeatherEnabled,
    defaultReminderMinutes,
    onboardingCompleted,
    weekStartsOn,
  };
};

/**
 * Loads application settings.
 *
 * Safe default settings are returned on the first app launch.
 */
export const loadSettings =
  async (): Promise<AppSettings> => {
    const storedValue = await readJsonValue(
      STORAGE_KEYS.settings
    );

    return normalizeSettings(storedValue);
  };

/**
 * Saves complete application settings.
 */
export const saveSettings = async (
  settings: AppSettings
): Promise<void> => {
  /**
   * Normalize settings before writing them so invalid values cannot
   * be stored.
   */
  const normalizedSettings =
    normalizeSettings(settings);

  await writeJsonValue(
    STORAGE_KEYS.settings,
    normalizedSettings
  );
};

/**
 * Loads cached weather information.
 *
 * Null is returned when:
 * - No cache exists
 * - The stored cache has an invalid structure
 */
export const loadWeatherCache =
  async (): Promise<WeatherCacheRecord | null> => {
    const storedValue = await readJsonValue(
      STORAGE_KEYS.weatherCache
    );

    if (
      !isValidWeatherCacheRecord(storedValue)
    ) {
      return null;
    }

    return storedValue;
  };

/**
 * Saves current weather information with its coordinates and cache
 * timestamp.
 */
export const saveWeatherCache = async (
  data: WeatherData,
  coordinates: WeatherCoordinates
): Promise<void> => {
  const weatherCacheRecord: WeatherCacheRecord =
    {
      data,
      coordinates,
      cachedAt: new Date().toISOString(),
    };

  if (
    !isValidWeatherCacheRecord(
      weatherCacheRecord
    )
  ) {
    throw new AppStorageError(
      'The weather cache contains invalid data and cannot be saved.',
      'write',
      STORAGE_KEYS.weatherCache,
      null
    );
  }

  await writeJsonValue(
    STORAGE_KEYS.weatherCache,
    weatherCacheRecord
  );
};

/**
 * Removes only cached weather information.
 *
 * This is useful when the user disables the weather feature or moves
 * to another location.
 */
export const clearWeatherCache =
  async (): Promise<void> => {
    await removeStoredValue(
      STORAGE_KEYS.weatherCache
    );
  };

/**
 * Reads the version number saved by an earlier application launch.
 */
export const loadStoredAppVersion =
  async (): Promise<string | null> => {
    let storedVersion: string | null;

    try {
      storedVersion = await AsyncStorage.getItem(
        STORAGE_KEYS.appVersion
      );
    } catch (error) {
      throw new AppStorageError(
        'Could not read the stored application version.',
        'read',
        STORAGE_KEYS.appVersion,
        error
      );
    }

    return storedVersion;
  };

/**
 * Saves the currently installed application version.
 */
export const saveStoredAppVersion = async (
  version: string
): Promise<void> => {
  const cleanedVersion = version.trim();

  if (!cleanedVersion) {
    throw new AppStorageError(
      'A valid application version is required.',
      'write',
      STORAGE_KEYS.appVersion,
      null
    );
  }

  try {
    await AsyncStorage.setItem(
      STORAGE_KEYS.appVersion,
      cleanedVersion
    );
  } catch (error) {
    throw new AppStorageError(
      'Could not save the application version.',
      'write',
      STORAGE_KEYS.appVersion,
      error
    );
  }
};

/**
 * Removes all data created by Smart Study Planner.
 *
 * AsyncStorage may contain data belonging to other libraries.
 * Therefore, we remove only our own known keys instead of clearing
 * the complete AsyncStorage database.
 */
export const clearAllPlannerData =
  async (): Promise<void> => {
    const plannerStorageKeys = [
      STORAGE_KEYS.tasks,
      STORAGE_KEYS.settings,
      STORAGE_KEYS.weatherCache,
      STORAGE_KEYS.appVersion,
    ];

    try {
      await AsyncStorage.multiRemove(
        plannerStorageKeys
      );
    } catch (error) {
      throw new AppStorageError(
        'Could not reset the application data.',
        'remove',
        'multiple planner storage keys',
        error
      );
    }
  };

/**
 * Exporting a service object provides a convenient alternative to
 * importing each function separately.
 *
 * Both approaches remain available:
 *
 * import { loadTasks } from '../services/storageService';
 *
 * or:
 *
 * import { storageService } from '../services/storageService';
 */
export const storageService = {
  loadTasks,
  saveTasks,
  loadSettings,
  saveSettings,
  loadWeatherCache,
  saveWeatherCache,
  clearWeatherCache,
  loadStoredAppVersion,
  saveStoredAppVersion,
  clearAllPlannerData,
} as const;