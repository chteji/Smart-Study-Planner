/**
 * ================================================================
 * SMART STUDY PLANNER
 * Dashboard / Home Screen
 * ================================================================
 *
 * File location:
 * app/(tabs)/index.tsx
 *
 * Purpose:
 * This is the main dashboard displayed after onboarding.
 *
 * The dashboard demonstrates:
 *
 * 1. React Hooks
 * 2. Context API state management
 * 3. Expo Router navigation
 * 4. External weather API data
 * 5. Device location integration
 * 6. Pull-to-refresh
 * 7. Loading and error states
 * 8. Responsive design
 * 9. Derived task statistics
 * 10. Reusable local components
 */

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ComponentProps
} from 'react';

import {
    ActivityIndicator,
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    useRouter,
    type Href,
} from 'expo-router';

import Ionicons from '@expo/vector-icons/Ionicons';

import {
    BORDER_RADIUS,
    FONT_SIZE,
    FONT_WEIGHT,
    formatStudyDuration,
    getCategoryOption,
    getPriorityOption,
    LAYOUT,
    SHADOWS,
    SPACING,
    type ThemeColors,
} from '../../src/constants';

import {
    useSettings,
} from '../../src/context/SettingsContext';

import {
    useTasks,
} from '../../src/context/TaskContext';

import {
    useAppTheme,
} from '../../src/hooks/useAppTheme';

import {
    getCurrentWeather,
    getWeatherDescription,
    getWeatherIconName,
    getWeatherStudyTip,
    type CurrentWeatherResult,
} from '../../src/services/weatherService';

import {
    formatCompactTaskDate,
    formatTaskTime,
    getOverdueTasks,
    getTaskStatusLabel,
    getTodayTasks,
    getUpcomingTasks,
} from '../../src/utils/taskUtils';

import type {
    AsyncStatus,
    StudyTask,
} from '../../src/types';

/**
 * Type containing valid Ionicons names.
 *
 * Using the icon component's own name type prevents invalid icon
 * names from being used accidentally.
 */
type IoniconName =
  ComponentProps<typeof Ionicons>['name'];

/**
 * Result returned by the local weather Hook.
 */
interface DashboardWeatherState {
  /**
   * Current weather result from the service.
   */
  result: CurrentWeatherResult | null;

  /**
   * Current request status.
   */
  status: AsyncStatus;

  /**
   * Friendly weather error.
   */
  errorMessage: string | null;

  /**
   * Loads or refreshes weather information.
   */
  refreshWeather: (
    forceRefresh?: boolean
  ) => Promise<void>;
}

/**
 * Props accepted by the reusable section heading.
 */
interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

/**
 * Props accepted by one statistics card.
 */
interface StatisticCardProps {
  icon: IoniconName;
  label: string;
  value: string | number;
  color: string;
  backgroundColor: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Props accepted by a dashboard task card.
 */
interface DashboardTaskCardProps {
  task: StudyTask;
  onPress: () => void;
  onToggleComplete: () => void;
  isUpdating: boolean;
}

/**
 * Props accepted by the reusable empty-state panel.
 */
interface EmptyStateProps {
  icon: IoniconName;
  title: string;
  description: string;
  buttonLabel?: string;
  onButtonPress?: () => void;
}

/**
 * Returns a greeting according to the current local time.
 */
const getGreeting = (
  referenceDate: Date = new Date()
): string => {
  const currentHour =
    referenceDate.getHours();

  if (currentHour < 12) {
    return 'Good morning';
  }

  if (currentHour < 18) {
    return 'Good afternoon';
  }

  return 'Good evening';
};

/**
 * Formats the current date for the dashboard header.
 *
 * Example:
 * Monday, 27 July
 */
const formatDashboardDate = (
  referenceDate: Date = new Date()
): string => {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(referenceDate);
};

/**
 * Returns only the first part of the student's display name.
 *
 * Example:
 * "Chetan Teji" becomes "Chetan".
 */
const getFirstName = (
  displayName: string
): string => {
  const cleanedName =
    displayName.trim();

  if (!cleanedName) {
    return 'Student';
  }

  return (
    cleanedName.split(/\s+/)[0] ??
    'Student'
  );
};

/**
 * Custom local Hook responsible for loading dashboard weather.
 *
 * The weather logic is kept inside a Hook so the visual component
 * does not directly manage network workflow.
 */
function useDashboardWeather(
  weatherEnabled: boolean
): DashboardWeatherState {
  const [result, setResult] =
    useState<CurrentWeatherResult | null>(
      null
    );

  const [status, setStatus] =
    useState<AsyncStatus>('idle');

  const [
    errorMessage,
    setErrorMessage,
  ] = useState<string | null>(null);

  /**
   * Prevents state updates after the screen has unmounted.
   */
  const isMountedRef =
    useRef(true);

  /**
   * Loads current or cached weather information.
   */
  const refreshWeather =
    useCallback(
      async (
        forceRefresh: boolean = false
      ): Promise<void> => {
        if (!weatherEnabled) {
          if (isMountedRef.current) {
            setResult(null);
            setErrorMessage(null);
            setStatus('success');
          }

          return;
        }

        if (isMountedRef.current) {
          setStatus('loading');
          setErrorMessage(null);
        }

        try {
          const weatherResult =
            await getCurrentWeather({
              weatherEnabled,
              requestPermissionIfNeeded:
                true,
              forceRefresh,
              allowCachedFallback: true,
            });

          if (!isMountedRef.current) {
            return;
          }

          setResult(weatherResult);

          /**
           * The weather service may return a useful message even when
           * cached weather is available.
           */
          setErrorMessage(
            weatherResult.weather
              ? null
              : weatherResult.message
          );

          setStatus(
            weatherResult.weather
              ? 'success'
              : 'error'
          );
        } catch (error) {
          if (!isMountedRef.current) {
            return;
          }

          setResult(null);

          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Weather could not be loaded.'
          );

          setStatus('error');
        }
      },
      [weatherEnabled]
    );

  /**
   * Loads weather when the dashboard opens or the weather setting
   * changes.
   */
  useEffect(() => {
    isMountedRef.current = true;

    void refreshWeather(false);

    return () => {
      isMountedRef.current = false;
    };
  }, [refreshWeather]);

  return {
    result,
    status,
    errorMessage,
    refreshWeather,
  };
}

/**
 * Main dashboard screen.
 */
export default function DashboardScreen() {
  const router = useRouter();

  const {
    width: screenWidth,
  } = useWindowDimensions();

  const {
    colors,
    isDark,
  } = useAppTheme();

  const {
    settings,
  } = useSettings();

  const {
    tasks,
    statistics,
    status: taskStatus,
    error: taskError,
    refreshTasks,
    toggleTaskCompletion,
  } = useTasks();

  const {
    result: weatherResult,
    status: weatherStatus,
    errorMessage: weatherError,
    refreshWeather,
  } = useDashboardWeather(
    settings.locationWeatherEnabled
  );

  /**
   * Tracks the task currently being marked as complete or pending.
   */
  const [
    updatingTaskId,
    setUpdatingTaskId,
  ] = useState<string | null>(null);

  /**
   * Tracks pull-to-refresh separately from the initial loading state.
   */
  const [
    isRefreshing,
    setIsRefreshing,
  ] = useState(false);

  /**
   * Create theme-aware styles only when the active colours change.
   */
  const styles = useMemo(
    () =>
      createStyles(
        colors,
        screenWidth
      ),
    [colors, screenWidth]
  );

  /**
   * Calculate dashboard task groups only when tasks change.
   */
  const todayTasks =
    useMemo(
      () =>
        getTodayTasks(tasks).filter(
          (task) =>
            !task.isCompleted
        ),
      [tasks]
    );

  const overdueTasks =
    useMemo(
      () =>
        getOverdueTasks(tasks),
      [tasks]
    );

  const upcomingTasks =
    useMemo(
      () =>
        getUpcomingTasks(
          tasks,
          14,
          4
        ),
      [tasks]
    );

  /**
   * Calculate the user's first name once per display-name change.
   */
  const firstName =
    useMemo(
      () =>
        getFirstName(
          settings.displayName
        ),
      [settings.displayName]
    );

  /**
   * Navigate to the Add Task screen.
   */
  const openAddTask =
    useCallback((): void => {
      router.push(
        '/task/new' as Href
      );
    }, [router]);

  /**
   * Navigate to the complete Task List tab.
   */
  const openTaskList =
    useCallback((): void => {
      router.push(
        '/tasks' as Href
      );
    }, [router]);

  /**
   * Navigate to the Calendar tab.
   */
  const openCalendar =
    useCallback((): void => {
      router.push(
        '/calendar' as Href
      );
    }, [router]);

  /**
   * Navigate to Settings.
   */
  const openSettings =
    useCallback((): void => {
      router.push(
        '/settings' as Href
      );
    }, [router]);

  /**
   * Navigate to one task-detail screen.
   */
  const openTask = useCallback(
    (
      taskId: string
    ): void => {
      router.push(
        `/task/${taskId}` as Href
      );
    },
    [router]
  );

  /**
   * Pull-to-refresh reloads local tasks and forces a live weather
   * request at the same time.
   */
  const handleRefresh =
    useCallback(async (): Promise<void> => {
      setIsRefreshing(true);

      try {
        await Promise.all([
          refreshTasks(),

          settings.locationWeatherEnabled
            ? refreshWeather(true)
            : Promise.resolve(),
        ]);
      } finally {
        setIsRefreshing(false);
      }
    }, [
      refreshTasks,
      refreshWeather,
      settings.locationWeatherEnabled,
    ]);

  /**
   * Marks a task completed or pending.
   */
  const handleToggleTask =
    useCallback(
      async (
        task: StudyTask
      ): Promise<void> => {
        if (updatingTaskId) {
          return;
        }

        setUpdatingTaskId(task.id);

        try {
          await toggleTaskCompletion(
            task.id
          );
        } catch (error) {
          Alert.alert(
            'Task not updated',
            error instanceof Error
              ? error.message
              : 'The task status could not be changed.'
          );
        } finally {
          setUpdatingTaskId(null);
        }
      },
      [
        toggleTaskCompletion,
        updatingTaskId,
      ]
    );

  /**
   * Show the main startup loader before task data becomes available.
   */
  if (
    taskStatus === 'loading' &&
    tasks.length === 0
  ) {
    return (
      <SafeAreaView
        style={styles.safeArea}
        edges={[
          'top',
          'left',
          'right',
        ]}
      >
        <View
          style={
            styles.fullScreenLoader
          }
        >
          <View
            style={
              styles.loaderIconContainer
            }
          >
            <Ionicons
              name="school-outline"
              size={34}
              color={colors.primary}
            />
          </View>

          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text
            style={styles.loaderTitle}
          >
            Preparing your planner
          </Text>

          <Text
            style={
              styles.loaderDescription
            }
          >
            Loading your tasks and
            study progress...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={[
        'top',
        'left',
        'right',
      ]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={
          false
        }
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void handleRefresh();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={
              colors.surface
            }
          />
        }
      >
        <View
          style={
            styles.maximumWidthContainer
          }
        >
          {/* ======================================================
              DASHBOARD HEADER
          ====================================================== */}
          <View style={styles.header}>
            <View
              style={styles.headerTextArea}
            >
              <Text
                style={styles.dateText}
              >
                {formatDashboardDate()}
              </Text>

              <Text
                style={styles.greetingText}
              >
                {getGreeting()},{' '}
                {firstName}
              </Text>

              <Text
                style={
                  styles.headerDescription
                }
              >
                Let&apos;s make today
                productive.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              onPress={openSettings}
              style={({
                pressed,
              }) => [
                styles.profileButton,

                pressed &&
                  styles.pressedControl,
              ]}
            >
              <LinearGradient
                colors={
                  isDark
                    ? [
                        '#8D88FF',
                        '#625BF6',
                      ]
                    : [
                        '#756EF7',
                        '#5149DE',
                      ]
                }
                style={
                  styles.profileGradient
                }
              >
                <Text
                  style={
                    styles.profileInitial
                  }
                >
                  {firstName
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>

          {/* ======================================================
              TASK ERROR
          ====================================================== */}
          {taskError ? (
            <View
              style={styles.errorBanner}
            >
              <View
                style={
                  styles.errorIconContainer
                }
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={22}
                  color={colors.danger}
                />
              </View>

              <View
                style={
                  styles.errorTextArea
                }
              >
                <Text
                  style={
                    styles.errorBannerTitle
                  }
                >
                  Tasks could not be
                  synchronized
                </Text>

                <Text
                  style={
                    styles.errorBannerMessage
                  }
                >
                  {taskError.message}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retry loading tasks"
                onPress={() => {
                  void refreshTasks();
                }}
                style={({
                  pressed,
                }) => [
                  styles.retryButton,

                  pressed &&
                    styles.pressedControl,
                ]}
              >
                <Text
                  style={
                    styles.retryButtonText
                  }
                >
                  Retry
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* ======================================================
              HERO / PROGRESS CARD
          ====================================================== */}
          <LinearGradient
            colors={
              isDark
                ? [
                    '#302E68',
                    '#1B3D59',
                  ]
                : [
                    '#655DF4',
                    '#397FD7',
                  ]
            }
            start={{
              x: 0,
              y: 0,
            }}
            end={{
              x: 1,
              y: 1,
            }}
            style={styles.progressCard}
          >
            <View
              style={
                styles.progressDecorationOne
              }
            />

            <View
              style={
                styles.progressDecorationTwo
              }
            />

            <View
              style={
                styles.progressCardHeader
              }
            >
              <View>
                <Text
                  style={
                    styles.progressEyebrow
                  }
                >
                  OVERALL PROGRESS
                </Text>

                <Text
                  style={
                    styles.progressPercentage
                  }
                >
                  {
                    statistics.completionPercentage
                  }
                  %
                </Text>
              </View>

              <View
                style={
                  styles.progressIconCircle
                }
              >
                <Ionicons
                  name="trending-up-outline"
                  size={27}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View
              style={
                styles.progressBarBackground
              }
            >
              <View
                style={[
                  styles.progressBarValue,

                  {
                    width: `${statistics.completionPercentage}%`,
                  },
                ]}
              />
            </View>

            <View
              style={
                styles.progressCardFooter
              }
            >
              <Text
                style={
                  styles.progressDescription
                }
              >
                {statistics.total === 0
                  ? 'Create your first task to begin tracking progress.'
                  : `${statistics.completed} of ${statistics.total} tasks completed`}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add a new task"
                onPress={openAddTask}
                style={({
                  pressed,
                }) => [
                  styles.heroAddButton,

                  pressed &&
                    styles.heroAddButtonPressed,
                ]}
              >
                <Ionicons
                  name="add"
                  size={20}
                  color="#FFFFFF"
                />

                <Text
                  style={
                    styles.heroAddButtonText
                  }
                >
                  Add task
                </Text>
              </Pressable>
            </View>
          </LinearGradient>

          {/* ======================================================
              STATISTICS GRID
          ====================================================== */}
          <View
            style={styles.statisticsGrid}
          >
            <StatisticCard
              icon="list-outline"
              label="Pending"
              value={statistics.pending}
              color={colors.primary}
              backgroundColor={
                colors.primarySoft
              }
              style={styles.statisticCard}
            />

            <StatisticCard
              icon="calendar-outline"
              label="Due today"
              value={statistics.dueToday}
              color={colors.info}
              backgroundColor={
                colors.infoSoft
              }
              style={styles.statisticCard}
            />

            <StatisticCard
              icon="alert-outline"
              label="Overdue"
              value={statistics.overdue}
              color={colors.danger}
              backgroundColor={
                colors.dangerSoft
              }
              style={styles.statisticCard}
            />

            <StatisticCard
              icon="time-outline"
              label="Study left"
              value={formatStudyDuration(
                statistics.remainingStudyMinutes
              )}
              color={colors.secondary}
              backgroundColor={
                colors.secondarySoft
              }
              style={styles.statisticCard}
            />
          </View>

          {/* ======================================================
              WEATHER CARD
          ====================================================== */}
          <SectionHeader
            title="Study conditions"
          />

          <WeatherCard
            weatherEnabled={
              settings.locationWeatherEnabled
            }
            weatherResult={
              weatherResult
            }
            weatherStatus={
              weatherStatus
            }
            weatherError={
              weatherError
            }
            colors={colors}
            isDark={isDark}
            onRefresh={() => {
              void refreshWeather(true);
            }}
            onOpenSettings={
              openSettings
            }
          />

          {/* ======================================================
              OVERDUE TASK WARNING
          ====================================================== */}
          {overdueTasks.length > 0 ? (
            <>
              <SectionHeader
                title="Needs attention"
                actionLabel="View all"
                onActionPress={
                  openTaskList
                }
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${overdueTasks.length} overdue tasks`}
                onPress={openTaskList}
                style={({
                  pressed,
                }) => [
                  styles.overduePanel,

                  pressed &&
                    styles.pressedCard,
                ]}
              >
                <View
                  style={
                    styles.overdueIconContainer
                  }
                >
                  <Ionicons
                    name="warning-outline"
                    size={26}
                    color={colors.danger}
                  />
                </View>

                <View
                  style={
                    styles.overdueTextContainer
                  }
                >
                  <Text
                    style={
                      styles.overdueTitle
                    }
                  >
                    {overdueTasks.length ===
                    1
                      ? '1 task is overdue'
                      : `${overdueTasks.length} tasks are overdue`}
                  </Text>

                  <Text
                    style={
                      styles.overdueDescription
                    }
                  >
                    Review these deadlines
                    and update your study
                    plan.
                  </Text>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={22}
                  color={colors.danger}
                />
              </Pressable>
            </>
          ) : null}

          {/* ======================================================
              TODAY'S TASKS
          ====================================================== */}
          <SectionHeader
            title="Today’s focus"
            actionLabel={
              todayTasks.length > 0
                ? 'View all'
                : undefined
            }
            onActionPress={
              todayTasks.length > 0
                ? openTaskList
                : undefined
            }
          />

          {todayTasks.length > 0 ? (
            <View
              style={
                styles.taskListContainer
              }
            >
              {todayTasks
                .slice(0, 3)
                .map((task) => (
                  <DashboardTaskCard
                    key={task.id}
                    task={task}
                    onPress={() =>
                      openTask(task.id)
                    }
                    onToggleComplete={() => {
                      void handleToggleTask(
                        task
                      );
                    }}
                    isUpdating={
                      updatingTaskId ===
                      task.id
                    }
                  />
                ))}
            </View>
          ) : (
            <EmptyState
              icon="sunny-outline"
              title="Your day is clear"
              description="You have no pending tasks due today. Add a study task or review your upcoming deadlines."
              buttonLabel="Add task"
              onButtonPress={openAddTask}
            />
          )}

          {/* ======================================================
              UPCOMING DEADLINES
          ====================================================== */}
          <SectionHeader
            title="Upcoming deadlines"
            actionLabel={
              upcomingTasks.length > 0
                ? 'Calendar'
                : undefined
            }
            onActionPress={
              upcomingTasks.length > 0
                ? openCalendar
                : undefined
            }
          />

          {upcomingTasks.length > 0 ? (
            <View
              style={
                styles.taskListContainer
              }
            >
              {upcomingTasks.map(
                (task) => (
                  <DashboardTaskCard
                    key={task.id}
                    task={task}
                    onPress={() =>
                      openTask(task.id)
                    }
                    onToggleComplete={() => {
                      void handleToggleTask(
                        task
                      );
                    }}
                    isUpdating={
                      updatingTaskId ===
                      task.id
                    }
                  />
                )
              )}
            </View>
          ) : (
            <EmptyState
              icon="calendar-clear-outline"
              title="No upcoming deadlines"
              description="Tasks due during the next two weeks will appear here."
              buttonLabel="Open calendar"
              onButtonPress={
                openCalendar
              }
            />
          )}

          {/* ======================================================
              QUICK ACTIONS
          ====================================================== */}
          <SectionHeader
            title="Quick actions"
          />

          <View
            style={
              styles.quickActionsGrid
            }
          >
            <QuickActionButton
              icon="add-circle-outline"
              title="New task"
              description="Create a study task"
              color={colors.primary}
              backgroundColor={
                colors.primarySoft
              }
              onPress={openAddTask}
            />

            <QuickActionButton
              icon="calendar-outline"
              title="Calendar"
              description="Review all deadlines"
              color={colors.info}
              backgroundColor={
                colors.infoSoft
              }
              onPress={openCalendar}
            />

            <QuickActionButton
              icon="list-outline"
              title="All tasks"
              description="Search and filter tasks"
              color={colors.secondary}
              backgroundColor={
                colors.secondarySoft
              }
              onPress={openTaskList}
            />

            <QuickActionButton
              icon="settings-outline"
              title="Settings"
              description="Theme and reminders"
              color={colors.warning}
              backgroundColor={
                colors.warningSoft
              }
              onPress={openSettings}
            />
          </View>

          <View
            style={
              styles.bottomSpacing
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Displays a reusable section title and optional action.
 */
function SectionHeader({
  title,
  actionLabel,
  onActionPress,
}: SectionHeaderProps) {
  const {
    colors,
  } = useAppTheme();

  return (
    <View
      style={localStyles.sectionHeader}
    >
      <Text
        style={[
          localStyles.sectionTitle,

          {
            color: colors.text,
          },
        ]}
      >
        {title}
      </Text>

      {actionLabel &&
      onActionPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            actionLabel
          }
          onPress={onActionPress}
          hitSlop={8}
          style={({
            pressed,
          }) => [
            localStyles.sectionAction,

            pressed && {
              opacity: 0.55,
            },
          ]}
        >
          <Text
            style={[
              localStyles.sectionActionText,

              {
                color:
                  colors.primary,
              },
            ]}
          >
            {actionLabel}
          </Text>

          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.primary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Displays one dashboard statistic.
 */
function StatisticCard({
  icon,
  label,
  value,
  color,
  backgroundColor,
  style,
}: StatisticCardProps) {
  const {
    colors,
  } = useAppTheme();

  return (
    <View
      style={[
        localStyles.statisticCardBase,

        {
          backgroundColor:
            colors.surface,

          borderColor:
            colors.border,
        },

        style,
      ]}
    >
      <View
        style={[
          localStyles.statisticIcon,

          {
            backgroundColor,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={21}
          color={color}
        />
      </View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          localStyles.statisticValue,

          {
            color: colors.text,
          },
        ]}
      >
        {value}
      </Text>

      <Text
        style={[
          localStyles.statisticLabel,

          {
            color:
              colors.textSecondary,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * Displays one task inside the dashboard.
 */
function DashboardTaskCard({
  task,
  onPress,
  onToggleComplete,
  isUpdating,
}: DashboardTaskCardProps) {
  const {
    colors,
    isDark,
  } = useAppTheme();

  const categoryOption =
    getCategoryOption(
      task.category
    );

  const priorityOption =
    getPriorityOption(
      task.priority
    );

  const categoryBackground =
    isDark
      ? categoryOption.darkBackground
      : categoryOption.lightBackground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open task ${task.title}`}
      onPress={onPress}
      style={({
        pressed,
      }) => [
        localStyles.taskCard,

        {
          backgroundColor:
            colors.surface,

          borderColor:
            colors.border,
        },

        pressed && {
          opacity: 0.82,
          transform: [
            {
              scale: 0.99,
            },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{
          checked:
            task.isCompleted,
          busy: isUpdating,
        }}
        accessibilityLabel={
          task.isCompleted
            ? `Mark ${task.title} as pending`
            : `Mark ${task.title} as complete`
        }
        disabled={isUpdating}
        onPress={(event) => {
          /**
           * Prevent the parent task card from also opening.
           */
          event.stopPropagation();

          onToggleComplete();
        }}
        style={({
          pressed,
        }) => [
          localStyles.completionButton,

          {
            borderColor:
              task.isCompleted
                ? colors.success
                : colors.borderStrong,

            backgroundColor:
              task.isCompleted
                ? colors.success
                : 'transparent',
          },

          pressed && {
            opacity: 0.65,
          },
        ]}
      >
        {isUpdating ? (
          <ActivityIndicator
            size="small"
            color={
              task.isCompleted
                ? '#FFFFFF'
                : colors.primary
            }
          />
        ) : task.isCompleted ? (
          <Ionicons
            name="checkmark"
            size={18}
            color="#FFFFFF"
          />
        ) : null}
      </Pressable>

      <View
        style={
          localStyles.taskMainContent
        }
      >
        <View
          style={
            localStyles.taskTitleRow
          }
        >
          <Text
            numberOfLines={1}
            style={[
              localStyles.taskTitle,

              {
                color: colors.text,
              },

              task.isCompleted &&
                localStyles.completedTaskText,
            ]}
          >
            {task.title}
          </Text>

          <View
            style={[
              localStyles.priorityDot,

              {
                backgroundColor:
                  priorityOption.color,
              },
            ]}
          />
        </View>

        <Text
          numberOfLines={1}
          style={[
            localStyles.courseName,

            {
              color:
                colors.textSecondary,
            },
          ]}
        >
          {task.courseName}
        </Text>

        <View
          style={
            localStyles.taskMetadataRow
          }
        >
          <View
            style={[
              localStyles.categoryBadge,

              {
                backgroundColor:
                  categoryBackground,
              },
            ]}
          >
            <Ionicons
              name={
                categoryOption.icon as IoniconName
              }
              size={13}
              color={
                categoryOption.color
              }
            />

            <Text
              style={[
                localStyles.categoryBadgeText,

                {
                  color:
                    categoryOption.color,
                },
              ]}
            >
              {categoryOption.label}
            </Text>
          </View>

          <View
            style={
              localStyles.taskTimeGroup
            }
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={colors.textMuted}
            />

            <Text
              style={[
                localStyles.taskTimeText,

                {
                  color:
                    colors.textMuted,
                },
              ]}
            >
              {formatCompactTaskDate(
                task.dueDate
              )}
              {' • '}
              {formatTaskTime(
                task.dueDate
              )}
            </Text>
          </View>
        </View>

        <Text
          numberOfLines={1}
          style={[
            localStyles.taskStatusText,

            {
              color:
                colors.textMuted,
            },
          ]}
        >
          {getTaskStatusLabel(task)}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color={colors.textMuted}
      />
    </Pressable>
  );
}

/**
 * Props accepted by the weather card.
 */
interface WeatherCardProps {
  weatherEnabled: boolean;
  weatherResult:
    | CurrentWeatherResult
    | null;
  weatherStatus: AsyncStatus;
  weatherError: string | null;
  colors: ThemeColors;
  isDark: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

/**
 * Displays location-based weather or the appropriate loading/error
 * state.
 */
function WeatherCard({
  weatherEnabled,
  weatherResult,
  weatherStatus,
  weatherError,
  colors,
  isDark,
  onRefresh,
  onOpenSettings,
}: WeatherCardProps) {
  /**
   * Weather disabled through Settings.
   */
  if (!weatherEnabled) {
    return (
      <View
        style={[
          localStyles.weatherFallbackCard,

          {
            backgroundColor:
              colors.surface,

            borderColor:
              colors.border,
          },
        ]}
      >
        <View
          style={[
            localStyles.weatherFallbackIcon,

            {
              backgroundColor:
                colors.infoSoft,
            },
          ]}
        >
          <Ionicons
            name="location-outline"
            size={25}
            color={colors.info}
          />
        </View>

        <View
          style={
            localStyles.weatherFallbackText
          }
        >
          <Text
            style={[
              localStyles.weatherFallbackTitle,

              {
                color: colors.text,
              },
            ]}
          >
            Local weather is disabled
          </Text>

          <Text
            style={[
              localStyles.weatherFallbackDescription,

              {
                color:
                  colors.textSecondary,
              },
            ]}
          >
            Enable it in Settings to
            view local study
            conditions.
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open weather settings"
          onPress={onOpenSettings}
          style={({
            pressed,
          }) => [
            localStyles.weatherTextButton,

            pressed && {
              opacity: 0.55,
            },
          ]}
        >
          <Text
            style={[
              localStyles.weatherTextButtonLabel,

              {
                color:
                  colors.primary,
              },
            ]}
          >
            Settings
          </Text>
        </Pressable>
      </View>
    );
  }

  /**
   * Initial weather loading state.
   */
  if (
    weatherStatus === 'loading' &&
    !weatherResult?.weather
  ) {
    return (
      <View
        style={[
          localStyles.weatherLoadingCard,

          {
            backgroundColor:
              colors.surface,

            borderColor:
              colors.border,
          },
        ]}
      >
        <ActivityIndicator
          size="small"
          color={colors.primary}
        />

        <View
          style={
            localStyles.weatherLoadingText
          }
        >
          <Text
            style={[
              localStyles.weatherFallbackTitle,

              {
                color: colors.text,
              },
            ]}
          >
            Loading local weather
          </Text>

          <Text
            style={[
              localStyles.weatherFallbackDescription,

              {
                color:
                  colors.textSecondary,
              },
            ]}
          >
            Checking your location and
            current conditions...
          </Text>
        </View>
      </View>
    );
  }

  const weather =
    weatherResult?.weather;

  /**
   * Weather error or unavailable state.
   */
  if (!weather) {
    return (
      <View
        style={[
          localStyles.weatherFallbackCard,

          {
            backgroundColor:
              colors.surface,

            borderColor:
              colors.border,
          },
        ]}
      >
        <View
          style={[
            localStyles.weatherFallbackIcon,

            {
              backgroundColor:
                colors.warningSoft,
            },
          ]}
        >
          <Ionicons
            name="cloud-offline-outline"
            size={25}
            color={colors.warning}
          />
        </View>

        <View
          style={
            localStyles.weatherFallbackText
          }
        >
          <Text
            style={[
              localStyles.weatherFallbackTitle,

              {
                color: colors.text,
              },
            ]}
          >
            Weather unavailable
          </Text>

          <Text
            style={[
              localStyles.weatherFallbackDescription,

              {
                color:
                  colors.textSecondary,
              },
            ]}
          >
            {weatherError ??
              weatherResult?.message ??
              'Check your location permission and internet connection.'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry weather"
          onPress={onRefresh}
          style={({
            pressed,
          }) => [
            localStyles.weatherRetryButton,

            {
              backgroundColor:
                colors.primarySoft,
            },

            pressed && {
              opacity: 0.6,
            },
          ]}
        >
          <Ionicons
            name="refresh"
            size={19}
            color={colors.primary}
          />
        </Pressable>
      </View>
    );
  }

  const weatherDescription =
    getWeatherDescription(
      weather.weatherCode
    );

  const weatherIcon =
    getWeatherIconName(
      weather.weatherCode,
      weather.isDay
    ) as IoniconName;

  const studyTip =
    getWeatherStudyTip(
      weather.weatherCode
    );

  return (
    <LinearGradient
      colors={
        isDark
          ? [
              '#173D54',
              '#252957',
            ]
          : [
              '#DDF4FF',
              '#ECE9FF',
            ]
      }
      start={{
        x: 0,
        y: 0,
      }}
      end={{
        x: 1,
        y: 1,
      }}
      style={[
        localStyles.weatherCard,

        {
          borderColor:
            colors.border,
        },
      ]}
    >
      <View
        style={
          localStyles.weatherTopRow
        }
      >
        <View>
          <View
            style={
              localStyles.weatherLocationRow
            }
          >
            <Ionicons
              name="location-outline"
              size={15}
              color={
                isDark
                  ? '#BFDDF2'
                  : '#46647B'
              }
            />

            <Text
              numberOfLines={1}
              style={[
                localStyles.weatherLocation,

                {
                  color:
                    isDark
                      ? '#DCECF7'
                      : '#3E566A',
                },
              ]}
            >
              {weather.locationLabel}
            </Text>
          </View>

          <View
            style={
              localStyles.temperatureRow
            }
          >
            <Text
              style={[
                localStyles.temperatureText,

                {
                  color:
                    colors.text,
                },
              ]}
            >
              {weather.temperature}°
            </Text>

            <View>
              <Text
                style={[
                  localStyles.weatherDescription,

                  {
                    color:
                      colors.text,
                  },
                ]}
              >
                {weatherDescription}
              </Text>

              <Text
                style={[
                  localStyles.feelsLikeText,

                  {
                    color:
                      colors.textSecondary,
                  },
                ]}
              >
                Feels like{' '}
                {
                  weather.apparentTemperature
                }
                °
              </Text>
            </View>
          </View>
        </View>

        <View
          style={
            localStyles.weatherIconCircle
          }
        >
          <Ionicons
            name={weatherIcon}
            size={42}
            color={
              weather.isDay
                ? '#F59E0B'
                : '#8D88FF'
            }
          />
        </View>
      </View>

      <View
        style={
          localStyles.weatherDivider
        }
      />

      <View
        style={
          localStyles.weatherBottomRow
        }
      >
        <View
          style={
            localStyles.weatherTipArea
          }
        >
          <Ionicons
            name="bulb-outline"
            size={18}
            color={colors.primary}
          />

          <Text
            style={[
              localStyles.weatherTipText,

              {
                color:
                  colors.textSecondary,
              },
            ]}
          >
            {studyTip}
          </Text>
        </View>

        <View
          style={
            localStyles.windArea
          }
        >
          <Ionicons
            name="leaf-outline"
            size={16}
            color={colors.textMuted}
          />

          <Text
            style={[
              localStyles.windText,

              {
                color:
                  colors.textMuted,
              },
            ]}
          >
            {weather.windSpeed} km/h
          </Text>
        </View>
      </View>

      {weatherResult?.source ===
      'cache' ? (
        <Text
          style={[
            localStyles.cachedWeatherText,

            {
              color:
                colors.textMuted,
            },
          ]}
        >
          Showing saved weather
        </Text>
      ) : null}
    </LinearGradient>
  );
}

/**
 * Props accepted by one quick-action button.
 */
interface QuickActionButtonProps {
  icon: IoniconName;
  title: string;
  description: string;
  color: string;
  backgroundColor: string;
  onPress: () => void;
}

/**
 * Reusable dashboard quick-action button.
 */
function QuickActionButton({
  icon,
  title,
  description,
  color,
  backgroundColor,
  onPress,
}: QuickActionButtonProps) {
  const {
    colors,
  } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({
        pressed,
      }) => [
        localStyles.quickActionButton,

        {
          backgroundColor:
            colors.surface,

          borderColor:
            colors.border,
        },

        pressed && {
          opacity: 0.8,
          transform: [
            {
              scale: 0.98,
            },
          ],
        },
      ]}
    >
      <View
        style={[
          localStyles.quickActionIcon,

          {
            backgroundColor,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={23}
          color={color}
        />
      </View>

      <Text
        style={[
          localStyles.quickActionTitle,

          {
            color: colors.text,
          },
        ]}
      >
        {title}
      </Text>

      <Text
        numberOfLines={2}
        style={[
          localStyles.quickActionDescription,

          {
            color:
              colors.textSecondary,
          },
        ]}
      >
        {description}
      </Text>
    </Pressable>
  );
}

/**
 * Reusable dashboard empty state.
 */
function EmptyState({
  icon,
  title,
  description,
  buttonLabel,
  onButtonPress,
}: EmptyStateProps) {
  const {
    colors,
  } = useAppTheme();

  return (
    <View
      style={[
        localStyles.emptyState,

        {
          backgroundColor:
            colors.surface,

          borderColor:
            colors.border,
        },
      ]}
    >
      <View
        style={[
          localStyles.emptyStateIcon,

          {
            backgroundColor:
              colors.primarySoft,
          },
        ]}
      >
        <Ionicons
          name={icon}
          size={28}
          color={colors.primary}
        />
      </View>

      <View
        style={
          localStyles.emptyStateTextArea
        }
      >
        <Text
          style={[
            localStyles.emptyStateTitle,

            {
              color: colors.text,
            },
          ]}
        >
          {title}
        </Text>

        <Text
          style={[
            localStyles.emptyStateDescription,

            {
              color:
                colors.textSecondary,
            },
          ]}
        >
          {description}
        </Text>
      </View>

      {buttonLabel &&
      onButtonPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            buttonLabel
          }
          onPress={onButtonPress}
          style={({
            pressed,
          }) => [
            localStyles.emptyStateButton,

            {
              backgroundColor:
                colors.primary,
            },

            pressed && {
              opacity: 0.72,
            },
          ]}
        >
          <Text
            style={
              localStyles.emptyStateButtonText
            }
          >
            {buttonLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Styles that do not require screen-width calculations.
 */
const localStyles =
  StyleSheet.create({
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      marginTop: 30,
      marginBottom: 12,
    },

    sectionTitle: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.3,
    },

    sectionAction: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },

    sectionActionText: {
      fontSize: 14,
      fontWeight: '600',
    },

    statisticCardBase: {
      minHeight: 130,
      borderWidth: 1,
      borderRadius: 18,
      padding: 14,
      justifyContent:
        'space-between',
      ...SHADOWS.small,
    },

    statisticIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },

    statisticValue: {
      marginTop: 13,
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.5,
    },

    statisticLabel: {
      marginTop: 3,
      fontSize: 13,
      fontWeight: '500',
    },

    taskCard: {
      minHeight: 126,
      flexDirection: 'row',
      alignItems: 'flex-start',
      borderWidth: 1,
      borderRadius: 18,
      padding: 15,
      ...SHADOWS.small,
    },

    completionButton: {
      width: 28,
      height: 28,
      borderWidth: 2,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },

    taskMainContent: {
      flex: 1,
      marginLeft: 12,
      marginRight: 8,
    },

    taskTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    taskTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: '700',
    },

    completedTaskText: {
      textDecorationLine:
        'line-through',
      opacity: 0.65,
    },

    priorityDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginLeft: 8,
    },

    courseName: {
      marginTop: 4,
      fontSize: 13,
      fontWeight: '500',
    },

    taskMetadataRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      marginTop: 10,
      gap: 8,
    },

    categoryBadge: {
      minHeight: 25,
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 999,
      paddingHorizontal: 9,
      gap: 4,
    },

    categoryBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },

    taskTimeGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    taskTimeText: {
      fontSize: 11,
      fontWeight: '500',
    },

    taskStatusText: {
      marginTop: 7,
      fontSize: 11,
      fontWeight: '500',
    },

    weatherFallbackCard: {
      minHeight: 108,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
      ...SHADOWS.small,
    },

    weatherLoadingCard: {
      minHeight: 108,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: 20,
      padding: 20,
      gap: 16,
      ...SHADOWS.small,
    },

    weatherFallbackIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },

    weatherFallbackText: {
      flex: 1,
      marginHorizontal: 13,
    },

    weatherLoadingText: {
      flex: 1,
    },

    weatherFallbackTitle: {
      fontSize: 15,
      fontWeight: '700',
    },

    weatherFallbackDescription: {
      marginTop: 4,
      fontSize: 12,
      lineHeight: 18,
    },

    weatherTextButton: {
      minHeight: 40,
      justifyContent: 'center',
    },

    weatherTextButtonLabel: {
      fontSize: 13,
      fontWeight: '700',
    },

    weatherRetryButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },

    weatherCard: {
      overflow: 'hidden',
      borderWidth: 1,
      borderRadius: 22,
      padding: 18,
      ...SHADOWS.medium,
    },

    weatherTopRow: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      alignItems: 'center',
    },

    weatherLocationRow: {
      maxWidth: 220,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    weatherLocation: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: '600',
    },

    temperatureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 10,
      gap: 12,
    },

    temperatureText: {
      fontSize: 42,
      fontWeight: '800',
      letterSpacing: -1,
    },

    weatherDescription: {
      fontSize: 15,
      fontWeight: '700',
    },

    feelsLikeText: {
      marginTop: 2,
      fontSize: 11,
      fontWeight: '500',
    },

    weatherIconCircle: {
      width: 70,
      height: 70,
      borderRadius: 35,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        'rgba(255, 255, 255, 0.36)',
    },

    weatherDivider: {
      height: 1,
      marginVertical: 15,
      backgroundColor:
        'rgba(128, 138, 160, 0.2)',
    },

    weatherBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      gap: 12,
    },

    weatherTipArea: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },

    weatherTipText: {
      flex: 1,
      fontSize: 11,
      lineHeight: 16,
      fontWeight: '500',
    },

    windArea: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    windText: {
      fontSize: 10,
      fontWeight: '600',
    },

    cachedWeatherText: {
      marginTop: 9,
      fontSize: 10,
      fontWeight: '500',
      textAlign: 'right',
    },

    quickActionButton: {
      minHeight: 140,
      borderWidth: 1,
      borderRadius: 18,
      padding: 15,
      ...SHADOWS.small,
    },

    quickActionIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },

    quickActionTitle: {
      marginTop: 14,
      fontSize: 15,
      fontWeight: '700',
    },

    quickActionDescription: {
      marginTop: 5,
      fontSize: 11,
      lineHeight: 16,
    },

    emptyState: {
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: 20,
      padding: 22,
      ...SHADOWS.small,
    },

    emptyStateIcon: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },

    emptyStateTextArea: {
      alignItems: 'center',
      marginTop: 14,
    },

    emptyStateTitle: {
      fontSize: 16,
      fontWeight: '700',
    },

    emptyStateDescription: {
      maxWidth: 330,
      marginTop: 6,
      fontSize: 12,
      lineHeight: 18,
      textAlign: 'center',
    },

    emptyStateButton: {
      minHeight: 42,
      minWidth: 110,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 13,
      marginTop: 16,
      paddingHorizontal: 18,
    },

    emptyStateButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
  });

/**
 * Creates theme-aware and responsive dashboard styles.
 */
const createStyles = (
  colors: ThemeColors,
  screenWidth: number
) => {
  /**
   * On very narrow screens, cards receive slightly smaller spacing.
   */
  const isCompactScreen =
    screenWidth < 370;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor:
        colors.background,
    },

    scrollView: {
      flex: 1,
    },

    scrollContent: {
      flexGrow: 1,
      paddingHorizontal:
        isCompactScreen
          ? 14
          : LAYOUT.screenHorizontalPadding,
    },

    maximumWidthContainer: {
      width: '100%',
      maxWidth:
        LAYOUT.maximumContentWidth,
      alignSelf: 'center',
    },

    fullScreenLoader: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 30,
    },

    loaderIconContainer: {
      width: 70,
      height: 70,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 24,
      marginBottom: 20,
      backgroundColor:
        colors.primarySoft,
    },

    loaderTitle: {
      marginTop: 18,
      color: colors.text,
      fontSize: FONT_SIZE.large,
      fontWeight:
        FONT_WEIGHT.bold,
    },

    loaderDescription: {
      marginTop: 7,
      color:
        colors.textSecondary,
      fontSize: FONT_SIZE.small,
      lineHeight: 19,
      textAlign: 'center',
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
      paddingTop: SPACING.medium,
      paddingBottom:
        SPACING.large,
    },

    headerTextArea: {
      flex: 1,
      marginRight: 14,
    },

    dateText: {
      color: colors.primary,
      fontSize: FONT_SIZE.small,
      fontWeight:
        FONT_WEIGHT.semiBold,
    },

    greetingText: {
      marginTop: 4,
      color: colors.text,
      fontSize:
        isCompactScreen
          ? 25
          : FONT_SIZE.heading,
      fontWeight:
        FONT_WEIGHT.extraBold,
      letterSpacing: -0.8,
    },

    headerDescription: {
      marginTop: 5,
      color:
        colors.textSecondary,
      fontSize: FONT_SIZE.body,
    },

    profileButton: {
      width: 52,
      height: 52,
      borderRadius: 18,
      ...SHADOWS.medium,
    },

    profileGradient: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 18,
    },

    profileInitial: {
      color: '#FFFFFF',
      fontSize: 21,
      fontWeight: '800',
    },

    pressedControl: {
      opacity: 0.7,
      transform: [
        {
          scale: 0.95,
        },
      ],
    },

    pressedCard: {
      opacity: 0.84,
      transform: [
        {
          scale: 0.99,
        },
      ],
    },

    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor:
        colors.danger,
      borderRadius:
        BORDER_RADIUS.large,
      marginBottom: 16,
      padding: 13,
      backgroundColor:
        colors.dangerSoft,
    },

    errorIconContainer: {
      marginRight: 10,
    },

    errorTextArea: {
      flex: 1,
    },

    errorBannerTitle: {
      color: colors.danger,
      fontSize: 13,
      fontWeight: '700',
    },

    errorBannerMessage: {
      marginTop: 2,
      color:
        colors.textSecondary,
      fontSize: 11,
      lineHeight: 16,
    },

    retryButton: {
      minHeight: 38,
      justifyContent: 'center',
      marginLeft: 8,
      paddingHorizontal: 9,
    },

    retryButtonText: {
      color: colors.danger,
      fontSize: 12,
      fontWeight: '700',
    },

    progressCard: {
      overflow: 'hidden',
      minHeight: 226,
      borderRadius: 26,
      padding: isCompactScreen
        ? 18
        : 22,
      ...SHADOWS.large,
    },

    progressDecorationOne: {
      position: 'absolute',
      width: 180,
      height: 180,
      borderRadius: 90,
      top: -90,
      right: -60,
      backgroundColor:
        'rgba(255,255,255,0.08)',
    },

    progressDecorationTwo: {
      position: 'absolute',
      width: 110,
      height: 110,
      borderRadius: 55,
      bottom: -55,
      left: -20,
      backgroundColor:
        'rgba(255,255,255,0.07)',
    },

    progressCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
    },

    progressEyebrow: {
      color:
        'rgba(255,255,255,0.75)',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.2,
    },

    progressPercentage: {
      marginTop: 5,
      color: '#FFFFFF',
      fontSize: 42,
      fontWeight: '800',
      letterSpacing: -1.2,
    },

    progressIconCircle: {
      width: 54,
      height: 54,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        'rgba(255,255,255,0.17)',
    },

    progressBarBackground: {
      height: 9,
      overflow: 'hidden',
      borderRadius: 999,
      marginTop: 18,
      backgroundColor:
        'rgba(255,255,255,0.22)',
    },

    progressBarValue: {
      height: '100%',
      borderRadius: 999,
      backgroundColor:
        '#FFFFFF',
    },

    progressCardFooter: {
      flexDirection:
        isCompactScreen
          ? 'column'
          : 'row',
      alignItems:
        isCompactScreen
          ? 'flex-start'
          : 'center',
      justifyContent:
        'space-between',
      marginTop: 21,
      gap: 13,
    },

    progressDescription: {
      flex: isCompactScreen
        ? undefined
        : 1,
      color:
        'rgba(255,255,255,0.82)',
      fontSize: 12,
      lineHeight: 18,
      fontWeight: '500',
      marginRight:
        isCompactScreen ? 0 : 14,
    },

    heroAddButton: {
      minHeight: 43,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor:
        'rgba(255,255,255,0.28)',
      borderRadius: 14,
      paddingHorizontal: 15,
      gap: 5,
      backgroundColor:
        'rgba(255,255,255,0.16)',
    },

    heroAddButtonPressed: {
      opacity: 0.65,
      transform: [
        {
          scale: 0.97,
        },
      ],
    },

    heroAddButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },

    statisticsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent:
        'space-between',
      marginTop: 16,
      rowGap: 12,
    },

    statisticCard: {
      width: isCompactScreen
        ? '48.2%'
        : '48.5%',
    },

    overduePanel: {
      minHeight: 104,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor:
        colors.danger,
      borderRadius: 20,
      padding: 15,
      backgroundColor:
        colors.dangerSoft,
    },

    overdueIconContainer: {
      width: 50,
      height: 50,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor:
        colors.surface,
    },

    overdueTextContainer: {
      flex: 1,
      marginHorizontal: 13,
    },

    overdueTitle: {
      color: colors.danger,
      fontSize: 15,
      fontWeight: '700',
    },

    overdueDescription: {
      marginTop: 4,
      color:
        colors.textSecondary,
      fontSize: 11,
      lineHeight: 16,
    },

    taskListContainer: {
      gap: 11,
    },

    quickActionsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent:
        'space-between',
      rowGap: 12,
    },

    bottomSpacing: {
      height: 115,
    },
  });
};