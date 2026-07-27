/**
 * ================================================================
 * SMART STUDY PLANNER
 * Shared Application Constants
 * ================================================================
 *
 * File location:
 * src/constants/index.ts
 *
 * Purpose:
 * This file stores values that are reused throughout the application.
 *
 * Keeping shared constants in one file helps us:
 * 1. Avoid repeating the same values.
 * 2. Keep the app design consistent.
 * 3. Prevent spelling mistakes in storage keys.
 * 4. Make task categories and priorities reusable.
 * 5. Manage light and dark themes from one location.
 */

import type {
    AppSettings,
    TaskCategory,
    TaskFilters,
    TaskPriority,
    TaskSortOption,
} from '../types';

/**
 * Basic information about the application.
 *
 * These values can be displayed on the welcome screen,
 * settings screen and README documentation.
 */
export const APP_INFO = {
  name: 'Smart Study Planner',
  shortName: 'Study Planner',
  version: '1.0.0',
  author: 'Chetan Teji',
  description:
    'A mobile productivity application that helps students organize academic tasks, deadlines and study schedules.',
} as const;

/**
 * AsyncStorage keys used by the application.
 *
 * Prefixing every key with "@smart-study-planner" prevents our app's
 * data from conflicting with data saved by another application.
 *
 * These values should never be manually typed inside other files.
 * Other files will always import them from here.
 */
export const STORAGE_KEYS = {
  tasks: '@smart-study-planner/tasks',
  settings: '@smart-study-planner/settings',
  weatherCache: '@smart-study-planner/weather-cache',
  appVersion: '@smart-study-planner/app-version',
} as const;

/**
 * External weather API configuration.
 *
 * Open-Meteo will be used later to demonstrate:
 * - External REST API integration
 * - Properly typed API responses
 * - Loading states
 * - Error handling
 * - Device location usage
 */
export const WEATHER_API = {
  baseUrl: 'https://api.open-meteo.com/v1/forecast',

  /**
   * The weather information we want the API to return.
   */
  currentFields: [
    'temperature_2m',
    'apparent_temperature',
    'weather_code',
    'wind_speed_10m',
    'is_day',
  ].join(','),

  /**
   * Cached weather data remains valid for ten minutes.
   *
   * This prevents unnecessary API requests every time the user
   * returns to the dashboard.
   */
  cacheDurationMilliseconds: 10 * 60 * 1000,
} as const;

/**
 * General task restrictions used during form validation.
 */
export const TASK_LIMITS = {
  /**
   * Minimum number of characters required for a task title.
   */
  minimumTitleLength: 3,

  /**
   * Maximum task title length.
   */
  maximumTitleLength: 80,

  /**
   * Maximum description length.
   */
  maximumDescriptionLength: 500,

  /**
   * Maximum course name length.
   */
  maximumCourseNameLength: 60,

  /**
   * Minimum estimated study duration.
   */
  minimumEstimatedMinutes: 5,

  /**
   * Maximum estimated study duration.
   *
   * 720 minutes represents twelve hours.
   */
  maximumEstimatedMinutes: 720,
} as const;

/**
 * A reusable option used by task categories.
 */
export interface CategoryOption {
  /**
   * Internal category value saved in each task.
   */
  value: TaskCategory;

  /**
   * Human-readable label shown in the interface.
   */
  label: string;

  /**
   * Short explanation shown beneath or beside the category.
   */
  description: string;

  /**
   * Ionicons icon name used by the interface.
   */
  icon: string;

  /**
   * Main category colour.
   */
  color: string;

  /**
   * Background colour used in the light theme.
   */
  lightBackground: string;

  /**
   * Background colour used in the dark theme.
   */
  darkBackground: string;
}

/**
 * Permanent task categories available in the application.
 *
 * The "as const" keyword prevents accidental modification.
 */
export const TASK_CATEGORY_OPTIONS: readonly CategoryOption[] = [
  {
    value: 'assignment',
    label: 'Assignment',
    description: 'Coursework, reports and practical projects',
    icon: 'document-text-outline',
    color: '#6D5DFB',
    lightBackground: '#EEEAFE',
    darkBackground: '#302B59',
  },
  {
    value: 'exam',
    label: 'Exam',
    description: 'Examinations, tests and revision deadlines',
    icon: 'school-outline',
    color: '#E85D75',
    lightBackground: '#FDECEF',
    darkBackground: '#4A2730',
  },
  {
    value: 'lecture',
    label: 'Lecture',
    description: 'Lectures, seminars and classroom activities',
    icon: 'easel-outline',
    color: '#3185FC',
    lightBackground: '#E8F2FF',
    darkBackground: '#203B5F',
  },
  {
    value: 'study',
    label: 'Study',
    description: 'Independent study and revision sessions',
    icon: 'book-outline',
    color: '#18A999',
    lightBackground: '#E5F8F5',
    darkBackground: '#1D4945',
  },
  {
    value: 'personal',
    label: 'Personal',
    description: 'Personal activities connected to student life',
    icon: 'person-outline',
    color: '#F59E0B',
    lightBackground: '#FFF4D8',
    darkBackground: '#4C3A1B',
  },
] as const;

/**
 * A reusable option used by priority selectors.
 */
export interface PriorityOption {
  /**
   * Internal priority value saved in each task.
   */
  value: TaskPriority;

  /**
   * Human-readable priority label.
   */
  label: string;

  /**
   * Description explaining when the priority should be selected.
   */
  description: string;

  /**
   * Main priority colour.
   */
  color: string;

  /**
   * Background colour for the light theme.
   */
  lightBackground: string;

  /**
   * Background colour for the dark theme.
   */
  darkBackground: string;

  /**
   * Numeric rank used when sorting tasks by priority.
   */
  rank: number;
}

/**
 * Permanent priority options.
 *
 * The rank allows us to sort:
 * high priority first, followed by medium and then low.
 */
export const TASK_PRIORITY_OPTIONS: readonly PriorityOption[] = [
  {
    value: 'low',
    label: 'Low',
    description: 'Can be completed when more important work is finished',
    color: '#16A34A',
    lightBackground: '#EAF8EF',
    darkBackground: '#1D472B',
    rank: 1,
  },
  {
    value: 'medium',
    label: 'Medium',
    description: 'Important task that should be completed soon',
    color: '#F59E0B',
    lightBackground: '#FFF4D8',
    darkBackground: '#4C3A1B',
    rank: 2,
  },
  {
    value: 'high',
    label: 'High',
    description: 'Urgent task that requires immediate attention',
    color: '#DC2626',
    lightBackground: '#FDECEC',
    darkBackground: '#512525',
    rank: 3,
  },
] as const;

/**
 * A reusable task sorting option.
 */
export interface SortOption {
  /**
   * Internal sorting value.
   */
  value: TaskSortOption;

  /**
   * Label displayed to the user.
   */
  label: string;

  /**
   * Icon displayed beside the sorting option.
   */
  icon: string;
}

/**
 * Sorting methods available on the Task List screen.
 */
export const TASK_SORT_OPTIONS: readonly SortOption[] = [
  {
    value: 'dueDate',
    label: 'Due date',
    icon: 'calendar-outline',
  },
  {
    value: 'priority',
    label: 'Priority',
    icon: 'flag-outline',
  },
  {
    value: 'createdAt',
    label: 'Recently created',
    icon: 'time-outline',
  },
  {
    value: 'title',
    label: 'Task title',
    icon: 'text-outline',
  },
] as const;

/**
 * Reminder options displayed inside the Add/Edit Task screen.
 *
 * The value represents the number of minutes before the deadline.
 */
export const REMINDER_OPTIONS = [
  {
    label: 'At deadline time',
    minutesBefore: 0,
  },
  {
    label: '15 minutes before',
    minutesBefore: 15,
  },
  {
    label: '30 minutes before',
    minutesBefore: 30,
  },
  {
    label: '1 hour before',
    minutesBefore: 60,
  },
  {
    label: '3 hours before',
    minutesBefore: 180,
  },
  {
    label: '1 day before',
    minutesBefore: 1440,
  },
  {
    label: '2 days before',
    minutesBefore: 2880,
  },
] as const;

/**
 * Common study-duration options shown inside the task form.
 */
export const ESTIMATED_TIME_OPTIONS = [
  {
    label: '15 min',
    minutes: 15,
  },
  {
    label: '30 min',
    minutes: 30,
  },
  {
    label: '45 min',
    minutes: 45,
  },
  {
    label: '1 hour',
    minutes: 60,
  },
  {
    label: '1.5 hours',
    minutes: 90,
  },
  {
    label: '2 hours',
    minutes: 120,
  },
  {
    label: '3 hours',
    minutes: 180,
  },
] as const;

/**
 * Default application settings used when the app is opened for
 * the first time or when no saved settings are available.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  displayName: 'Student',
  themeMode: 'system',
  notificationsEnabled: true,
  locationWeatherEnabled: true,
  defaultReminderMinutes: 60,
  onboardingCompleted: false,

  /**
   * Monday is used as the first day because this planner is designed
   * primarily for university students in Germany and Europe.
   */
  weekStartsOn: 1,
};

/**
 * Default filters used when opening the Task List screen.
 */
export const DEFAULT_TASK_FILTERS: TaskFilters = {
  searchText: '',
  category: 'all',
  priority: 'all',
  completion: 'all',
  sortBy: 'dueDate',
};

/**
 * Text content displayed on the welcome/onboarding screen.
 *
 * Keeping onboarding text here makes the screen component smaller
 * and easier to read.
 */
export const ONBOARDING_SLIDES = [
  {
    id: 'organize',
    title: 'Organize your studies',
    description:
      'Keep assignments, exams, lectures and study sessions together in one simple planner.',
    icon: 'calendar-outline',
  },
  {
    id: 'progress',
    title: 'Track your progress',
    description:
      'Complete tasks, review your workload and follow your academic progress from the dashboard.',
    icon: 'stats-chart-outline',
  },
  {
    id: 'reminders',
    title: 'Never miss a deadline',
    description:
      'Schedule local reminders for important assignments, exams and study sessions.',
    icon: 'notifications-outline',
  },
] as const;

/**
 * Type describing every colour required by the application theme.
 *
 * Both the light and dark themes must contain the same colour names.
 * This allows screen components to switch themes without changing
 * their styling logic.
 */
export interface ThemeColors {
  /**
   * Main screen background.
   */
  background: string;

  /**
   * Background used for cards and panels.
   */
  surface: string;

  /**
   * Slightly different card or input background.
   */
  surfaceSecondary: string;

  /**
   * Elevated surface, such as modal content.
   */
  surfaceElevated: string;

  /**
   * Main brand colour.
   */
  primary: string;

  /**
   * Darker version of the primary colour.
   */
  primaryDark: string;

  /**
   * Soft background based on the primary colour.
   */
  primarySoft: string;

  /**
   * Secondary accent colour.
   */
  secondary: string;

  /**
   * Soft secondary background.
   */
  secondarySoft: string;

  /**
   * Main readable text colour.
   */
  text: string;

  /**
   * Less prominent body text.
   */
  textSecondary: string;

  /**
   * Placeholder and supporting text.
   */
  textMuted: string;

  /**
   * Text displayed on a primary-coloured button.
   */
  textOnPrimary: string;

  /**
   * Input and card border colour.
   */
  border: string;

  /**
   * Stronger border colour.
   */
  borderStrong: string;

  /**
   * Successful action colour.
   */
  success: string;

  /**
   * Soft success background.
   */
  successSoft: string;

  /**
   * Warning colour.
   */
  warning: string;

  /**
   * Soft warning background.
   */
  warningSoft: string;

  /**
   * Error and destructive action colour.
   */
  danger: string;

  /**
   * Soft error background.
   */
  dangerSoft: string;

  /**
   * Informational status colour.
   */
  info: string;

  /**
   * Soft informational background.
   */
  infoSoft: string;

  /**
   * Colour used for disabled controls.
   */
  disabled: string;

  /**
   * Colour used behind modal overlays.
   */
  overlay: string;

  /**
   * Bottom navigation background.
   */
  tabBar: string;

  /**
   * Inactive bottom navigation icon colour.
   */
  tabBarInactive: string;

  /**
   * Status-bar content style associated with the theme.
   */
  statusBarStyle: 'light' | 'dark';
}

/**
 * Light application colour palette.
 */
export const LIGHT_COLORS: ThemeColors = {
  background: '#F6F7FB',
  surface: '#FFFFFF',
  surfaceSecondary: '#F0F2F8',
  surfaceElevated: '#FFFFFF',

  primary: '#625BF6',
  primaryDark: '#4D46D7',
  primarySoft: '#ECEBFF',

  secondary: '#16A6A1',
  secondarySoft: '#E2F7F5',

  text: '#171923',
  textSecondary: '#4B5563',
  textMuted: '#8A93A3',
  textOnPrimary: '#FFFFFF',

  border: '#E4E7EE',
  borderStrong: '#CDD2DD',

  success: '#16A34A',
  successSoft: '#E9F8EE',

  warning: '#D97706',
  warningSoft: '#FFF3D6',

  danger: '#DC2626',
  dangerSoft: '#FDEBEC',

  info: '#2563EB',
  infoSoft: '#E8F0FF',

  disabled: '#C7CBD4',
  overlay: 'rgba(17, 24, 39, 0.48)',

  tabBar: '#FFFFFF',
  tabBarInactive: '#9299A8',

  statusBarStyle: 'dark',
};

/**
 * Dark application colour palette.
 */
export const DARK_COLORS: ThemeColors = {
  background: '#0E1017',
  surface: '#181B24',
  surfaceSecondary: '#20242F',
  surfaceElevated: '#252A36',

  primary: '#8D88FF',
  primaryDark: '#716BEA',
  primarySoft: '#302E5E',

  secondary: '#42C8C1',
  secondarySoft: '#1D4746',

  text: '#F5F7FB',
  textSecondary: '#C8CDD8',
  textMuted: '#8F97A8',
  textOnPrimary: '#FFFFFF',

  border: '#2D3240',
  borderStrong: '#424858',

  success: '#4ADE80',
  successSoft: '#1C472C',

  warning: '#FBBF24',
  warningSoft: '#4B3A18',

  danger: '#FB7185',
  dangerSoft: '#4D252D',

  info: '#60A5FA',
  infoSoft: '#203B60',

  disabled: '#555D6D',
  overlay: 'rgba(0, 0, 0, 0.68)',

  tabBar: '#171A22',
  tabBarInactive: '#7F8797',

  statusBarStyle: 'light',
};

/**
 * Contains both themes so the Theme Context can select one later.
 */
export const APP_THEMES = {
  light: LIGHT_COLORS,
  dark: DARK_COLORS,
} as const;

/**
 * Reusable spacing scale.
 *
 * Using the same spacing values throughout the app creates a cleaner,
 * more professional and consistent interface.
 */
export const SPACING = {
  zero: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  regular: 16,
  large: 20,
  extraLarge: 24,
  section: 32,
  screen: 40,
} as const;

/**
 * Reusable border-radius scale.
 */
export const BORDER_RADIUS = {
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 22,
  pill: 999,
} as const;

/**
 * Reusable font-size scale.
 */
export const FONT_SIZE = {
  caption: 11,
  small: 13,
  body: 15,
  medium: 17,
  large: 20,
  title: 24,
  heading: 30,
  display: 38,
} as const;

/**
 * Reusable font-weight values.
 *
 * React Native expects font weights as strings.
 */
export const FONT_WEIGHT = {
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
  extraBold: '800',
} as const;

/**
 * Reusable shadows for cards and floating controls.
 *
 * iOS uses:
 * - shadowColor
 * - shadowOffset
 * - shadowOpacity
 * - shadowRadius
 *
 * Android mainly uses:
 * - elevation
 */
export const SHADOWS = {
  small: {
    shadowColor: '#111827',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },

  medium: {
    shadowColor: '#111827',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },

  large: {
    shadowColor: '#111827',
    shadowOffset: {
      width: 0,
      height: 12,
    },
    shadowOpacity: 0.15,
    shadowRadius: 22,
    elevation: 9,
  },
} as const;

/**
 * Standard animation durations used by interactive elements.
 */
export const ANIMATION_DURATION = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

/**
 * Default screen measurements.
 */
export const LAYOUT = {
  screenHorizontalPadding: 20,
  maximumContentWidth: 720,
  bottomTabHeight: 70,
  minimumTouchSize: 44,
} as const;

/**
 * Finds a category configuration using its stored value.
 *
 * Example:
 * getCategoryOption('exam')
 *
 * This helper prevents repeated array-search logic in multiple screens.
 */
export const getCategoryOption = (
  category: TaskCategory
): CategoryOption => {
  const matchedCategory = TASK_CATEGORY_OPTIONS.find(
    (option) => option.value === category
  );

  /**
   * All valid TaskCategory values are included above.
   * The fallback protects the app from damaged or older stored data.
   */
  return matchedCategory ?? TASK_CATEGORY_OPTIONS[0];
};

/**
 * Finds a priority configuration using its stored value.
 */
export const getPriorityOption = (
  priority: TaskPriority
): PriorityOption => {
  const matchedPriority = TASK_PRIORITY_OPTIONS.find(
    (option) => option.value === priority
  );

  /**
   * The medium option is used as a safe fallback.
   */
  return matchedPriority ?? TASK_PRIORITY_OPTIONS[1];
};

/**
 * Converts a number of minutes into readable text.
 *
 * Examples:
 * 30 becomes "30 min"
 * 60 becomes "1 hour"
 * 90 becomes "1 hour 30 min"
 * 120 becomes "2 hours"
 */
export const formatStudyDuration = (totalMinutes: number): string => {
  /**
   * Ensure that negative or invalid values cannot produce
   * incorrect interface text.
   */
  const safeMinutes = Math.max(0, Math.floor(totalMinutes));

  /**
   * Display only minutes when the duration is below one hour.
   */
  if (safeMinutes < 60) {
    return `${safeMinutes} min`;
  }

  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;

  /**
   * Add the plural "s" only when there is more than one hour.
   */
  const hourLabel = hours === 1 ? 'hour' : 'hours';

  /**
   * Display only hours when there are no remaining minutes.
   */
  if (remainingMinutes === 0) {
    return `${hours} ${hourLabel}`;
  }

  return `${hours} ${hourLabel} ${remainingMinutes} min`;
};