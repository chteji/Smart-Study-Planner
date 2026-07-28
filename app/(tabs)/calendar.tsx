/**
 * ================================================================
 * SMART STUDY PLANNER
 * Calendar Screen
 * ================================================================
 *
 * File location:
 * app/(tabs)/calendar.tsx
 *
 * Purpose:
 * Displays task deadlines on a monthly calendar and shows the tasks
 * scheduled for the selected date.
 *
 * Features:
 * - Monthly calendar navigation
 * - Task markers for every date
 * - Selected-day task summary
 * - Open task details
 * - Mark tasks completed or pending
 * - Pull-to-refresh
 * - Loading and error states
 * - Responsive light and dark themes
 */

import {
  useCallback,
  useMemo,
  useState,
  type ComponentProps,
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
} from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import {
  useRouter,
  type Href,
} from 'expo-router';

import {
  Calendar,
  type CalendarProps,
  type DateData,
} from 'react-native-calendars';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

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
  useTasks,
} from '../../src/context/TaskContext';

import {
  useAppTheme,
} from '../../src/hooks/useAppTheme';

import {
  buildCalendarDaySummaries,
  formatTaskDate,
  formatTaskTime,
  getCalendarDateKey,
  getTaskDueStatus,
  getTasksForDate,
  getTaskStatusLabel,
} from '../../src/utils/taskUtils';

import type {
  StudyTask,
} from '../../src/types';

type IoniconName =
  ComponentProps<typeof Ionicons>['name'];

type MarkedDates =
  NonNullable<CalendarProps['markedDates']>;

/**
 * Safely converts a calendar YYYY-MM-DD key into a local Date.
 *
 * Creating the Date using year, month and day avoids UTC timezone
 * changes that can move the selected date backwards or forwards.
 */
const calendarKeyToDate = (
  dateKey: string
): Date => {
  const [yearText, monthText, dayText] =
    dateKey.split('-');

  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return new Date();
  }

  const parsedDate = new Date(
    year,
    month - 1,
    day,
    12,
    0,
    0,
    0
  );

  if (Number.isNaN(parsedDate.getTime())) {
    return new Date();
  }

  return parsedDate;
};

/**
 * Formats the heading displayed above the selected-day task list.
 */
const formatSelectedDateHeading = (
  date: Date
): string => {
  const todayKey = getCalendarDateKey(new Date());
  const selectedKey = getCalendarDateKey(date);

  if (selectedKey === todayKey) {
    return 'Today';
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (
    selectedKey ===
    getCalendarDateKey(tomorrow)
  ) {
    return 'Tomorrow';
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
};

/**
 * Returns a colour pair for the task's current deadline status.
 */
const getStatusColors = (
  task: StudyTask,
  colors: ThemeColors
): {
  foreground: string;
  background: string;
} => {
  const status = getTaskDueStatus(task);

  switch (status) {
    case 'completed':
      return {
        foreground: colors.success,
        background: colors.successSoft,
      };

    case 'overdue':
      return {
        foreground: colors.danger,
        background: colors.dangerSoft,
      };

    case 'today':
      return {
        foreground: colors.warning,
        background: colors.warningSoft,
      };

    case 'tomorrow':
      return {
        foreground: colors.info,
        background: colors.infoSoft,
      };

    case 'upcoming':
    default:
      return {
        foreground: colors.primary,
        background: colors.primarySoft,
      };
  }
};

export default function CalendarScreen() {
  const router = useRouter();

  const {
    width: screenWidth,
  } = useWindowDimensions();

  const {
    colors,
    isDark,
  } = useAppTheme();

  const {
    tasks,
    status,
    isSaving,
    error,
    refreshTasks,
    toggleTaskCompletion,
    clearTaskError,
  } = useTasks();

  const todayKey = useMemo(
    () => getCalendarDateKey(new Date()),
    []
  );

  const [selectedDateKey, setSelectedDateKey] =
    useState(todayKey);

  const [visibleMonthKey, setVisibleMonthKey] =
    useState(todayKey);

  const [isRefreshing, setIsRefreshing] =
    useState(false);

  const [updatingTaskId, setUpdatingTaskId] =
    useState<string | null>(null);

  const styles = useMemo(
    () => createStyles(colors, screenWidth),
    [colors, screenWidth]
  );

  const selectedDate = useMemo(
    () => calendarKeyToDate(selectedDateKey),
    [selectedDateKey]
  );

  const selectedDateTasks = useMemo(
    () => getTasksForDate(tasks, selectedDate),
    [selectedDate, tasks]
  );

  const selectedDateSummary = useMemo(() => {
    const total = selectedDateTasks.length;

    const completed = selectedDateTasks.filter(
      (task) => task.isCompleted
    ).length;

    const pending = total - completed;

    const studyMinutes = selectedDateTasks.reduce(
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

    return {
      total,
      completed,
      pending,
      studyMinutes,
    };
  }, [selectedDateTasks]);

  const calendarSummaries = useMemo(
    () => buildCalendarDaySummaries(tasks),
    [tasks]
  );
  const heatmapDays = useMemo(() => {
    const completedCounts = new Map<string, number>();

    tasks.forEach((task) => {
      if (!task.isCompleted || !task.completedAt) {
        return;
      }

      const completedDate = new Date(task.completedAt);

      if (Number.isNaN(completedDate.getTime())) {
        return;
      }

      const key = getCalendarDateKey(completedDate);
      completedCounts.set(key, (completedCounts.get(key) ?? 0) + 1);
    });

    return Array.from({ length: 35 }, (_, index) => {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - (34 - index));

      const key = getCalendarDateKey(date);

      return {
        key,
        count: completedCounts.get(key) ?? 0,
        label: new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
        }).format(date),
      };
    });
  }, [tasks]);

  const heatmapSummary = useMemo(() => {
    const activeDays = heatmapDays.filter((day) => day.count > 0).length;
    const completedInPeriod = heatmapDays.reduce(
      (total, day) => total + day.count,
      0
    );

    return {
      activeDays,
      completedInPeriod,
    };
  }, [heatmapDays]);


  const markedDates = useMemo<MarkedDates>(() => {
    const marks: MarkedDates = {};

    Object.entries(calendarSummaries).forEach(
      ([dateKey, summary]) => {
        const dots: {
          key: string;
          color: string;
          selectedDotColor: string;
        }[] = [];

        if (summary.pending > 0) {
          dots.push({
            key: 'pending',
            color: summary.hasOverdueTask
              ? colors.danger
              : colors.primary,
            selectedDotColor: colors.textOnPrimary,
          });
        }

        if (summary.completed > 0) {
          dots.push({
            key: 'completed',
            color: colors.success,
            selectedDotColor: colors.textOnPrimary,
          });
        }

        if (summary.highPriority > 0) {
          dots.push({
            key: 'high-priority',
            color: colors.warning,
            selectedDotColor: colors.textOnPrimary,
          });
        }

        marks[dateKey] = {
          marked: dots.length > 0,
          dots,
        };
      }
    );

    const existingSelectedMark =
      marks[selectedDateKey] ?? {};

    marks[selectedDateKey] = {
      ...existingSelectedMark,
      selected: true,
      selectedColor: colors.primary,
      selectedTextColor: colors.textOnPrimary,
    };

    return marks;
  }, [
    calendarSummaries,
    colors.danger,
    colors.primary,
    colors.success,
    colors.textOnPrimary,
    colors.warning,
    selectedDateKey,
  ]);

  const calendarTheme = useMemo<
    NonNullable<CalendarProps['theme']>
  >(
    () => ({
      calendarBackground: colors.surface,
      backgroundColor: colors.surface,
      monthTextColor: colors.text,
      dayTextColor: colors.text,
      textSectionTitleColor: colors.textSecondary,
      textDisabledColor: colors.textMuted,
      selectedDayBackgroundColor: colors.primary,
      selectedDayTextColor: colors.textOnPrimary,
      todayTextColor: colors.primary,
      todayBackgroundColor: colors.primarySoft,
      arrowColor: colors.primary,
      dotColor: colors.primary,
      selectedDotColor: colors.textOnPrimary,
      textDayFontSize: FONT_SIZE.body,
      textMonthFontSize: FONT_SIZE.medium,
      textDayHeaderFontSize: FONT_SIZE.small,
      textDayFontWeight: FONT_WEIGHT.medium,
      textMonthFontWeight: FONT_WEIGHT.bold,
      textDayHeaderFontWeight: FONT_WEIGHT.semiBold,
    }),
    [colors]
  );

  const handleDayPress = useCallback(
    (dateData: DateData): void => {
      setSelectedDateKey(dateData.dateString);
    },
    []
  );

  const handleMonthChange = useCallback(
    (dateData: DateData): void => {
      setVisibleMonthKey(dateData.dateString);
    },
    []
  );

  const selectToday = useCallback((): void => {
    const currentTodayKey =
      getCalendarDateKey(new Date());

    setSelectedDateKey(currentTodayKey);
    setVisibleMonthKey(currentTodayKey);
  }, []);

  const openAddTask = useCallback((): void => {
    router.push('/task/new' as Href);
  }, [router]);

  const openTask = useCallback(
    (taskId: string): void => {
      router.push(`/task/${taskId}` as Href);
    },
    [router]
  );

  const handleRefresh = useCallback(
    async (): Promise<void> => {
      setIsRefreshing(true);

      try {
        await refreshTasks();
      } finally {
        setIsRefreshing(false);
      }
    },
    [refreshTasks]
  );

  const handleToggleTask = useCallback(
    async (task: StudyTask): Promise<void> => {
      if (isSaving || updatingTaskId) {
        return;
      }

      setUpdatingTaskId(task.id);

      try {
        await toggleTaskCompletion(task.id);
      } catch (toggleError) {
        Alert.alert(
          'Task not updated',
          toggleError instanceof Error
            ? toggleError.message
            : 'The task status could not be changed.'
        );
      } finally {
        setUpdatingTaskId(null);
      }
    },
    [
      isSaving,
      toggleTaskCompletion,
      updatingTaskId,
    ]
  );

  const renderTaskCard = useCallback(
    (task: StudyTask) => {
      const categoryOption =
        getCategoryOption(task.category);

      const priorityOption =
        getPriorityOption(task.priority);

      const statusColors =
        getStatusColors(task, colors);

      const categoryBackground = isDark
        ? categoryOption.darkBackground
        : categoryOption.lightBackground;

      const priorityBackground = isDark
        ? priorityOption.darkBackground
        : priorityOption.lightBackground;

      const isUpdating =
        updatingTaskId === task.id;

      return (
        <Pressable
          key={task.id}
          accessibilityRole="button"
          accessibilityLabel={`Open ${task.title}`}
          onPress={() => openTask(task.id)}
          style={({ pressed }) => [
            styles.taskCard,
            task.isCompleted &&
              styles.completedTaskCard,
            pressed && styles.taskCardPressed,
          ]}
        >
          <View style={styles.taskTopRow}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: task.isCompleted,
                disabled: isSaving || isUpdating,
              }}
              accessibilityLabel={
                task.isCompleted
                  ? `Mark ${task.title} as pending`
                  : `Mark ${task.title} as completed`
              }
              disabled={isSaving || isUpdating}
              hitSlop={8}
              onPress={(event) => {
                event.stopPropagation();
                void handleToggleTask(task);
              }}
              style={({ pressed }) => [
                styles.completeButton,
                pressed && styles.iconButtonPressed,
              ]}
            >
              {isUpdating ? (
                <ActivityIndicator
                  size="small"
                  color={colors.primary}
                />
              ) : (
                <Ionicons
                  name={
                    task.isCompleted
                      ? 'checkmark-circle'
                      : 'ellipse-outline'
                  }
                  size={29}
                  color={
                    task.isCompleted
                      ? colors.success
                      : colors.primary
                  }
                />
              )}
            </Pressable>

            <View style={styles.taskMainContent}>
              <Text
                numberOfLines={2}
                style={[
                  styles.taskTitle,
                  task.isCompleted &&
                    styles.completedTaskTitle,
                ]}
              >
                {task.title}
              </Text>

              <Text
                numberOfLines={1}
                style={styles.courseName}
              >
                {task.courseName.trim() ||
                  'No course selected'}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textMuted}
            />
          </View>

          {task.description.trim().length > 0 ? (
            <Text
              numberOfLines={2}
              style={[
                styles.description,
                task.isCompleted &&
                  styles.completedText,
              ]}
            >
              {task.description}
            </Text>
          ) : null}

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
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
                size={14}
                color={categoryOption.color}
              />

              <Text
                style={[
                  styles.badgeText,
                  {
                    color: categoryOption.color,
                  },
                ]}
              >
                {categoryOption.label}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    priorityBackground,
                },
              ]}
            >
              <Ionicons
                name="flag-outline"
                size={14}
                color={priorityOption.color}
              />

              <Text
                style={[
                  styles.badgeText,
                  {
                    color: priorityOption.color,
                  },
                ]}
              >
                {priorityOption.label}
              </Text>
            </View>
          </View>

          <View style={styles.taskFooter}>
            <View style={styles.footerItem}>
              <Ionicons
                name="time-outline"
                size={17}
                color={statusColors.foreground}
              />

              <Text
                style={[
                  styles.footerStatusText,
                  {
                    color: statusColors.foreground,
                  },
                ]}
              >
                {getTaskStatusLabel(task)}
              </Text>
            </View>

            <View
              style={[
                styles.durationBadge,
                {
                  backgroundColor:
                    statusColors.background,
                },
              ]}
            >
              <Ionicons
                name="hourglass-outline"
                size={14}
                color={statusColors.foreground}
              />

              <Text
                style={[
                  styles.durationText,
                  {
                    color: statusColors.foreground,
                  },
                ]}
              >
                {formatStudyDuration(
                  task.estimatedMinutes
                )}
              </Text>
            </View>
          </View>

          <View style={styles.exactDateRow}>
            <Text style={styles.exactDateText}>
              {formatTaskDate(task.dueDate)}
            </Text>

            <Text style={styles.exactTimeText}>
              {formatTaskTime(task.dueDate)}
            </Text>
          </View>
        </Pressable>
      );
    },
    [
      colors,
      handleToggleTask,
      isDark,
      isSaving,
      openTask,
      styles,
      updatingTaskId,
    ]
  );

  if (status === 'loading' && tasks.length === 0) {
    return (
      <SafeAreaView
        edges={['top']}
        style={styles.safeArea}
      >
        <View style={styles.fullScreenState}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text style={styles.stateTitle}>
            Loading calendar
          </Text>

          <Text style={styles.stateDescription}>
            Your study deadlines are being prepared.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={styles.safeArea}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            onRefresh={() => {
              void handleRefresh();
            }}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.contentContainer}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextContainer}>
              <Text style={styles.eyebrow}>
                STUDY SCHEDULE
              </Text>

              <Text style={styles.heading}>
                Calendar
              </Text>

              <Text style={styles.headerDescription}>
                View deadlines and plan each study day.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add a new task"
              onPress={openAddTask}
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.primaryButtonPressed,
              ]}
            >
              <Ionicons
                name="add"
                size={25}
                color={colors.textOnPrimary}
              />
            </Pressable>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <View style={styles.errorBannerIcon}>
                <Ionicons
                  name="alert-circle-outline"
                  size={22}
                  color={colors.danger}
                />
              </View>

              <View style={styles.errorBannerTextContainer}>
                <Text style={styles.errorBannerTitle}>
                  Calendar could not be refreshed
                </Text>

                <Text style={styles.errorBannerMessage}>
                  {error.message}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss error"
                hitSlop={8}
                onPress={clearTaskError}
                style={({ pressed }) => [
                  styles.dismissButton,
                  pressed && styles.iconButtonPressed,
                ]}
              >
                <Ionicons
                  name="close"
                  size={21}
                  color={colors.danger}
                />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.heatmapCard}>
            <View style={styles.heatmapHeader}>
              <View>
                <Text style={styles.heatmapTitle}>
                  Study consistency
                </Text>
                <Text style={styles.heatmapSubtitle}>
                  Your completed tasks during the last 35 days.
                </Text>
              </View>

              <View style={styles.heatmapBadge}>
                <Ionicons
                  name="flame-outline"
                  size={17}
                  color={colors.success}
                />
                <Text style={styles.heatmapBadgeText}>
                  {heatmapSummary.activeDays} active days
                </Text>
              </View>
            </View>

            <View style={styles.heatmapGrid}>
              {heatmapDays.map((day) => {
                const intensity = Math.min(day.count, 4);
                const backgroundColor =
                  intensity === 0
                    ? colors.surfaceSecondary
                    : intensity === 1
                      ? colors.successSoft
                      : intensity === 2
                        ? `${colors.success}66`
                        : intensity === 3
                          ? `${colors.success}99`
                          : colors.success;

                return (
                  <Pressable
                    key={day.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${day.label}: ${day.count} completed task${day.count === 1 ? '' : 's'}`}
                    onPress={() => {
                      setSelectedDateKey(day.key);
                      setVisibleMonthKey(day.key);
                    }}
                    style={({ pressed }) => [
                      styles.heatmapCell,
                      { backgroundColor },
                      pressed && styles.heatmapCellPressed,
                    ]}
                  />
                );
              })}
            </View>

            <View style={styles.heatmapFooter}>
              <Text style={styles.heatmapFooterText}>
                {heatmapSummary.completedInPeriod} tasks completed
              </Text>

              <View style={styles.heatmapLegend}>
                <Text style={styles.heatmapLegendText}>Less</Text>
                {[0, 1, 2, 3, 4].map((level) => (
                  <View
                    key={level}
                    style={[
                      styles.heatmapLegendCell,
                      {
                        backgroundColor:
                          level === 0
                            ? colors.surfaceSecondary
                            : level === 1
                              ? colors.successSoft
                              : level === 2
                                ? `${colors.success}66`
                                : level === 3
                                  ? `${colors.success}99`
                                  : colors.success,
                      },
                    ]}
                  />
                ))}
                <Text style={styles.heatmapLegendText}>More</Text>
              </View>
            </View>
          </View>

          <View style={styles.calendarCard}>
            <View style={styles.calendarTopRow}>
              <View>
                <Text style={styles.calendarLabel}>
                  Monthly overview
                </Text>

                <Text style={styles.calendarHint}>
                  Tap any date to view its tasks.
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Select today"
                onPress={selectToday}
                style={({ pressed }) => [
                  styles.todayButton,
                  pressed && styles.secondaryButtonPressed,
                ]}
              >
                <Ionicons
                  name="locate-outline"
                  size={17}
                  color={colors.primary}
                />

                <Text style={styles.todayButtonText}>
                  Today
                </Text>
              </Pressable>
            </View>

            <Calendar
              key={visibleMonthKey}
              current={visibleMonthKey}
              enableSwipeMonths
              firstDay={1}
              hideExtraDays={false}
              markingType="multi-dot"
              markedDates={markedDates}
              onDayPress={handleDayPress}
              onMonthChange={handleMonthChange}
              theme={calendarTheme}
              style={styles.calendar}
            />

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor:
                        colors.primary,
                    },
                  ]}
                />
                <Text style={styles.legendText}>
                  Pending
                </Text>
              </View>

              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor:
                        colors.success,
                    },
                  ]}
                />
                <Text style={styles.legendText}>
                  Completed
                </Text>
              </View>

              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor:
                        colors.warning,
                    },
                  ]}
                />
                <Text style={styles.legendText}>
                  High priority
                </Text>
              </View>

              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor:
                        colors.danger,
                    },
                  ]}
                />
                <Text style={styles.legendText}>
                  Overdue
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.selectedDateHeader}>
            <View style={styles.selectedDateHeadingContainer}>
              <Text style={styles.sectionEyebrow}>
                SELECTED DATE
              </Text>

              <Text style={styles.sectionHeading}>
                {formatSelectedDateHeading(
                  selectedDate
                )}
              </Text>

              <Text style={styles.selectedDateText}>
                {formatTaskDate(selectedDate)}
              </Text>
            </View>

            <View style={styles.selectedDateCountBadge}>
              <Text style={styles.selectedDateCount}>
                {selectedDateSummary.total}
              </Text>

              <Text style={styles.selectedDateCountLabel}>
                {selectedDateSummary.total === 1
                  ? 'task'
                  : 'tasks'}
              </Text>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <View
                style={[
                  styles.summaryIcon,
                  {
                    backgroundColor:
                      colors.primarySoft,
                  },
                ]}
              >
                <Ionicons
                  name="list-outline"
                  size={20}
                  color={colors.primary}
                />
              </View>

              <Text style={styles.summaryValue}>
                {selectedDateSummary.pending}
              </Text>

              <Text style={styles.summaryLabel}>
                Pending
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View
                style={[
                  styles.summaryIcon,
                  {
                    backgroundColor:
                      colors.successSoft,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={20}
                  color={colors.success}
                />
              </View>

              <Text style={styles.summaryValue}>
                {selectedDateSummary.completed}
              </Text>

              <Text style={styles.summaryLabel}>
                Completed
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View
                style={[
                  styles.summaryIcon,
                  {
                    backgroundColor:
                      colors.secondarySoft,
                  },
                ]}
              >
                <Ionicons
                  name="hourglass-outline"
                  size={20}
                  color={colors.secondary}
                />
              </View>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.summaryValue}
              >
                {formatStudyDuration(
                  selectedDateSummary.studyMinutes
                )}
              </Text>

              <Text style={styles.summaryLabel}>
                Study time
              </Text>
            </View>
          </View>

          {selectedDateTasks.length > 0 ? (
            <View style={styles.taskList}>
              {selectedDateTasks.map(renderTaskCard)}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconContainer}>
                <Ionicons
                  name="calendar-clear-outline"
                  size={38}
                  color={colors.primary}
                />
              </View>

              <Text style={styles.emptyTitle}>
                No tasks scheduled
              </Text>

              <Text style={styles.emptyDescription}>
                This date is free. Add a task when you are ready to
                plan your study work.
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={openAddTask}
                style={({ pressed }) => [
                  styles.emptyActionButton,
                  pressed && styles.primaryButtonPressed,
                ]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={20}
                  color={colors.textOnPrimary}
                />

                <Text style={styles.emptyActionText}>
                  Add task
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (
  colors: ThemeColors,
  screenWidth: number
) => {
  const availableWidth =
    screenWidth -
    LAYOUT.screenHorizontalPadding * 2;

  const summaryGap = SPACING.small;

  const summaryCardWidth = Math.max(
    94,
    (Math.min(
      availableWidth,
      LAYOUT.maximumContentWidth
    ) -
      summaryGap * 2) /
      3
  );

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },

    scrollContent: {
      flexGrow: 1,
      paddingBottom:
        LAYOUT.bottomTabHeight + SPACING.screen,
    },

    contentContainer: {
      width: '100%',
      maxWidth: LAYOUT.maximumContentWidth,
      alignSelf: 'center',
      paddingHorizontal:
        LAYOUT.screenHorizontalPadding,
      paddingTop: SPACING.regular,
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: SPACING.regular,
      marginBottom: SPACING.large,
    },

    headerTextContainer: {
      flex: 1,
    },

    eyebrow: {
      color: colors.primary,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.extraBold,
      letterSpacing: 1.2,
    },

    heading: {
      color: colors.text,
      fontSize: FONT_SIZE.heading,
      fontWeight: FONT_WEIGHT.extraBold,
      lineHeight: 37,
      marginTop: SPACING.extraSmall,
    },

    headerDescription: {
      maxWidth: 440,
      color: colors.textSecondary,
      fontSize: FONT_SIZE.body,
      lineHeight: 22,
      marginTop: SPACING.extraSmall,
    },

    addButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.medium,
      backgroundColor: colors.primary,
      ...SHADOWS.medium,
    },

    primaryButtonPressed: {
      opacity: 0.82,
      transform: [{ scale: 0.97 }],
    },

    secondaryButtonPressed: {
      opacity: 0.65,
    },

    errorBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: SPACING.medium,
      padding: SPACING.regular,
      marginBottom: SPACING.large,
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.dangerSoft,
    },

    errorBannerIcon: {
      paddingTop: 1,
    },

    errorBannerTextContainer: {
      flex: 1,
    },

    errorBannerTitle: {
      color: colors.danger,
      fontSize: FONT_SIZE.body,
      fontWeight: FONT_WEIGHT.bold,
    },

    errorBannerMessage: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      lineHeight: 19,
      marginTop: 3,
    },

    dismissButton: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.small,
    },

    heatmapCard: {
      padding: SPACING.regular,
      marginBottom: SPACING.large,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.extraLarge,
      backgroundColor: colors.surface,
      ...SHADOWS.small,
    },

    heatmapHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: SPACING.medium,
      marginBottom: SPACING.regular,
    },

    heatmapTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.medium,
      fontWeight: FONT_WEIGHT.bold,
    },

    heatmapSubtitle: {
      maxWidth: 330,
      color: colors.textMuted,
      fontSize: FONT_SIZE.small,
      lineHeight: 18,
      marginTop: 2,
    },

    heatmapBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: SPACING.small,
      paddingVertical: 7,
      borderRadius: BORDER_RADIUS.pill,
      backgroundColor: colors.successSoft,
    },

    heatmapBadgeText: {
      color: colors.success,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.bold,
    },

    heatmapGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },

    heatmapCell: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },

    heatmapCellPressed: {
      opacity: 0.65,
      transform: [{ scale: 0.92 }],
    },

    heatmapFooter: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.small,
      marginTop: SPACING.regular,
    },

    heatmapFooterText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    heatmapLegend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },

    heatmapLegendText: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.caption,
    },

    heatmapLegendCell: {
      width: 12,
      height: 12,
      borderRadius: 3,
      borderWidth: 1,
      borderColor: colors.border,
    },

    calendarCard: {
      overflow: 'hidden',
      padding: SPACING.regular,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.extraLarge,
      backgroundColor: colors.surface,
      ...SHADOWS.small,
    },

    calendarTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.medium,
      marginBottom: SPACING.small,
    },

    calendarLabel: {
      color: colors.text,
      fontSize: FONT_SIZE.medium,
      fontWeight: FONT_WEIGHT.bold,
    },

    calendarHint: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.small,
      marginTop: 2,
    },

    todayButton: {
      minHeight: 38,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: SPACING.medium,
      borderRadius: BORDER_RADIUS.pill,
      backgroundColor: colors.primarySoft,
    },

    todayButtonText: {
      color: colors.primary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.bold,
    },

    calendar: {
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.surface,
    },

    legendRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: SPACING.medium,
      paddingTop: SPACING.regular,
      marginTop: SPACING.small,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },

    legendDot: {
      width: 8,
      height: 8,
      borderRadius: BORDER_RADIUS.pill,
    },

    legendText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.medium,
    },

    selectedDateHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.regular,
      marginTop: SPACING.section,
      marginBottom: SPACING.regular,
    },

    selectedDateHeadingContainer: {
      flex: 1,
    },

    sectionEyebrow: {
      color: colors.primary,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.extraBold,
      letterSpacing: 1.1,
    },

    sectionHeading: {
      color: colors.text,
      fontSize: FONT_SIZE.title,
      fontWeight: FONT_WEIGHT.extraBold,
      lineHeight: 30,
      marginTop: 2,
    },

    selectedDateText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      marginTop: 2,
    },

    selectedDateCountBadge: {
      minWidth: 64,
      minHeight: 64,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.small,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.primarySoft,
    },

    selectedDateCount: {
      color: colors.primary,
      fontSize: FONT_SIZE.large,
      fontWeight: FONT_WEIGHT.extraBold,
    },

    selectedDateCountLabel: {
      color: colors.primary,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    summaryGrid: {
      flexDirection: 'row',
      gap: summaryGap,
      marginBottom: SPACING.large,
    },

    summaryCard: {
      width: summaryCardWidth,
      minHeight: 118,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.small,
      paddingVertical: SPACING.medium,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.surface,
      ...SHADOWS.small,
    },

    summaryIcon: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.medium,
      marginBottom: SPACING.small,
    },

    summaryValue: {
      maxWidth: '100%',
      color: colors.text,
      fontSize: FONT_SIZE.medium,
      fontWeight: FONT_WEIGHT.extraBold,
      textAlign: 'center',
    },

    summaryLabel: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.medium,
      textAlign: 'center',
      marginTop: 3,
    },

    taskList: {
      paddingBottom: SPACING.medium,
    },

    taskCard: {
      padding: SPACING.regular,
      marginBottom: SPACING.medium,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.surface,
      ...SHADOWS.small,
    },

    taskCardPressed: {
      opacity: 0.9,
      transform: [{ scale: 0.995 }],
    },

    completedTaskCard: {
      opacity: 0.78,
    },

    taskTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },

    completeButton: {
      width: 38,
      height: 38,
      alignItems: 'flex-start',
      justifyContent: 'center',
    },

    taskMainContent: {
      flex: 1,
      paddingRight: SPACING.small,
    },

    taskTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.medium,
      fontWeight: FONT_WEIGHT.bold,
      lineHeight: 23,
    },

    completedTaskTitle: {
      color: colors.textMuted,
      textDecorationLine: 'line-through',
    },

    courseName: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      marginTop: 3,
    },

    iconButtonPressed: {
      opacity: 0.65,
    },

    description: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      lineHeight: 19,
      marginTop: SPACING.medium,
      marginLeft: 38,
    },

    completedText: {
      color: colors.textMuted,
    },

    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.small,
      marginTop: SPACING.medium,
      marginLeft: 38,
    },

    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: SPACING.small,
      paddingVertical: 5,
      borderRadius: BORDER_RADIUS.pill,
    },

    badgeText: {
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.bold,
    },

    taskFooter: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.small,
      marginTop: SPACING.regular,
      marginLeft: 38,
    },

    footerItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },

    footerStatusText: {
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    durationBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: SPACING.small,
      paddingVertical: 5,
      borderRadius: BORDER_RADIUS.pill,
    },

    durationText: {
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.bold,
    },

    exactDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.medium,
      paddingTop: SPACING.medium,
      marginTop: SPACING.medium,
      marginLeft: 38,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    exactDateText: {
      flex: 1,
      color: colors.textMuted,
      fontSize: FONT_SIZE.caption,
    },

    exactTimeText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.bold,
    },

    fullScreenState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.extraLarge,
    },

    stateTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.large,
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
      marginTop: SPACING.large,
    },

    stateDescription: {
      maxWidth: 320,
      color: colors.textSecondary,
      fontSize: FONT_SIZE.body,
      lineHeight: 22,
      textAlign: 'center',
      marginTop: SPACING.small,
    },

    emptyState: {
      minHeight: 300,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.extraLarge,
      paddingBottom: SPACING.section,
    },

    emptyIconContainer: {
      width: 78,
      height: 78,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.extraLarge,
      backgroundColor: colors.primarySoft,
      marginBottom: SPACING.large,
    },

    emptyTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.large,
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
    },

    emptyDescription: {
      maxWidth: 360,
      color: colors.textSecondary,
      fontSize: FONT_SIZE.body,
      lineHeight: 22,
      textAlign: 'center',
      marginTop: SPACING.small,
    },

    emptyActionButton: {
      minHeight: 46,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.small,
      paddingHorizontal: SPACING.large,
      marginTop: SPACING.large,
      borderRadius: BORDER_RADIUS.medium,
      backgroundColor: colors.primary,
    },

    emptyActionText: {
      color: colors.textOnPrimary,
      fontSize: FONT_SIZE.body,
      fontWeight: FONT_WEIGHT.bold,
    },
  });
};