/**
 * ================================================================
 * SMART STUDY PLANNER
 * Tasks Screen
 * ================================================================
 *
 * File location:
 * app/(tabs)/tasks.tsx
 *
 * Purpose:
 * Displays every study task and provides searching, filtering,
 * sorting, completion toggling, deletion, pull-to-refresh and
 * navigation to the Add Task and Task Detail screens.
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
    FlatList,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
} from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import {
    useRouter,
    type Href,
} from 'expo-router';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    BORDER_RADIUS,
    DEFAULT_TASK_FILTERS,
    FONT_SIZE,
    FONT_WEIGHT,
    formatStudyDuration,
    getCategoryOption,
    getPriorityOption,
    LAYOUT,
    SHADOWS,
    SPACING,
    TASK_CATEGORY_OPTIONS,
    TASK_PRIORITY_OPTIONS,
    TASK_SORT_OPTIONS,
    type ThemeColors,
} from '../../src/constants';

import {
    useTasks,
} from '../../src/context/TaskContext';

import {
    useAppTheme,
} from '../../src/hooks/useAppTheme';

import {
    filterAndSortTasks,
    formatTaskDate,
    formatTaskTime,
    getTaskDueStatus,
    getTaskStatusLabel,
} from '../../src/utils/taskUtils';

import type {
    CompletionFilter,
    StudyTask,
    TaskFilters,
} from '../../src/types';

type IoniconName =
  ComponentProps<typeof Ionicons>['name'];

const COMPLETION_OPTIONS: readonly {
  value: CompletionFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
] as const;

export default function TasksScreen() {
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
    completedTasks,
    status,
    isSaving,
    error,
    refreshTasks,
    toggleTaskCompletion,
    deleteTask,
    deleteCompletedTasks,
    clearTaskError,
  } = useTasks();

  const [filters, setFilters] =
    useState<TaskFilters>({
      ...DEFAULT_TASK_FILTERS,
    });

  const [showMoreFilters, setShowMoreFilters] =
    useState(false);

  const [isRefreshing, setIsRefreshing] =
    useState(false);

  const [updatingTaskId, setUpdatingTaskId] =
    useState<string | null>(null);

  const [deletingTaskId, setDeletingTaskId] =
    useState<string | null>(null);

  const [isDeletingCompleted, setIsDeletingCompleted] =
    useState(false);

  const styles = useMemo(
    () => createStyles(colors, screenWidth),
    [colors, screenWidth]
  );

  const visibleTasks = useMemo(
    () => filterAndSortTasks(tasks, filters),
    [filters, tasks]
  );

  const activeExtraFilterCount = useMemo(() => {
    let count = 0;

    if (filters.category !== 'all') {
      count += 1;
    }

    if (filters.priority !== 'all') {
      count += 1;
    }

    return count;
  }, [filters.category, filters.priority]);

  const updateFilters = useCallback(
    (nextFilters: Partial<TaskFilters>): void => {
      setFilters((currentFilters) => ({
        ...currentFilters,
        ...nextFilters,
      }));
    },
    []
  );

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
      if (updatingTaskId || deletingTaskId || isSaving) {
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
      deletingTaskId,
      isSaving,
      toggleTaskCompletion,
      updatingTaskId,
    ]
  );

  const confirmDeleteTask = useCallback(
    (task: StudyTask): void => {
      Alert.alert(
        'Delete task?',
        `“${task.title}” will be permanently removed.`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              const removeTask = async (): Promise<void> => {
                setDeletingTaskId(task.id);

                try {
                  await deleteTask(task.id);
                } catch (deleteError) {
                  Alert.alert(
                    'Task not deleted',
                    deleteError instanceof Error
                      ? deleteError.message
                      : 'The task could not be deleted.'
                  );
                } finally {
                  setDeletingTaskId(null);
                }
              };

              void removeTask();
            },
          },
        ]
      );
    },
    [deleteTask]
  );

  const confirmDeleteCompleted = useCallback((): void => {
    if (completedTasks.length === 0) {
      return;
    }

    Alert.alert(
      'Delete completed tasks?',
      `${completedTasks.length} completed ${
        completedTasks.length === 1 ? 'task' : 'tasks'
      } will be permanently removed.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: () => {
            const removeCompletedTasks =
              async (): Promise<void> => {
                setIsDeletingCompleted(true);

                try {
                  await deleteCompletedTasks();
                } catch (deleteError) {
                  Alert.alert(
                    'Tasks not deleted',
                    deleteError instanceof Error
                      ? deleteError.message
                      : 'Completed tasks could not be deleted.'
                  );
                } finally {
                  setIsDeletingCompleted(false);
                }
              };

            void removeCompletedTasks();
          },
        },
      ]
    );
  }, [completedTasks.length, deleteCompletedTasks]);

  const resetFilters = useCallback((): void => {
    setFilters({
      ...DEFAULT_TASK_FILTERS,
    });
  }, []);

  const renderTask = useCallback(
    ({ item }: { item: StudyTask }) => {
      const category = getCategoryOption(item.category);
      const priority = getPriorityOption(item.priority);
      const dueStatus = getTaskDueStatus(item);

      const isUpdating = updatingTaskId === item.id;
      const isDeleting = deletingTaskId === item.id;
      const isBusy = isUpdating || isDeleting;

      const dueStatusColor =
        dueStatus === 'overdue'
          ? colors.danger
          : dueStatus === 'today'
            ? colors.warning
            : dueStatus === 'completed'
              ? colors.success
              : colors.textSecondary;

      const categoryBackground = isDark
        ? category.darkBackground
        : category.lightBackground;

      const priorityBackground = isDark
        ? priority.darkBackground
        : priority.lightBackground;

      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open task ${item.title}`}
          disabled={isDeleting}
          onPress={() => openTask(item.id)}
          style={({ pressed }) => [
            styles.taskCard,
            pressed && styles.taskCardPressed,
            item.isCompleted && styles.completedTaskCard,
          ]}
        >
          <View style={styles.taskTopRow}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: item.isCompleted,
                disabled: isBusy || isSaving,
              }}
              accessibilityLabel={
                item.isCompleted
                  ? `Mark ${item.title} as pending`
                  : `Mark ${item.title} as completed`
              }
              disabled={isBusy || isSaving}
              hitSlop={8}
              onPress={(event) => {
                event.stopPropagation();
                void handleToggleTask(item);
              }}
              style={styles.completeButton}
            >
              {isUpdating ? (
                <ActivityIndicator
                  size="small"
                  color={colors.primary}
                />
              ) : (
                <Ionicons
                  name={
                    item.isCompleted
                      ? 'checkmark-circle'
                      : 'ellipse-outline'
                  }
                  size={28}
                  color={
                    item.isCompleted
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
                  item.isCompleted && styles.completedTaskTitle,
                ]}
              >
                {item.title}
              </Text>

              <Text
                numberOfLines={1}
                style={styles.courseName}
              >
                {item.courseName || 'No course added'}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Delete task ${item.title}`}
              disabled={isBusy || isSaving}
              hitSlop={8}
              onPress={(event) => {
                event.stopPropagation();
                confirmDeleteTask(item);
              }}
              style={({ pressed }) => [
                styles.deleteButton,
                pressed && styles.iconButtonPressed,
              ]}
            >
              {isDeleting ? (
                <ActivityIndicator
                  size="small"
                  color={colors.danger}
                />
              ) : (
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={colors.danger}
                />
              )}
            </Pressable>
          </View>

          {item.description.trim().length > 0 ? (
            <Text
              numberOfLines={2}
              style={[
                styles.description,
                item.isCompleted && styles.completedText,
              ]}
            >
              {item.description}
            </Text>
          ) : null}

          <View style={styles.badgeRow}>
            <View
              style={[
                styles.badge,
                { backgroundColor: categoryBackground },
              ]}
            >
              <Ionicons
                name={category.icon as IoniconName}
                size={14}
                color={category.color}
              />

              <Text
                style={[
                  styles.badgeText,
                  { color: category.color },
                ]}
              >
                {category.label}
              </Text>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: priorityBackground },
              ]}
            >
              <Ionicons
                name="flag-outline"
                size={14}
                color={priority.color}
              />

              <Text
                style={[
                  styles.badgeText,
                  { color: priority.color },
                ]}
              >
                {priority.label}
              </Text>
            </View>
          </View>

          <View style={styles.taskFooter}>
            <View style={styles.footerItem}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color={dueStatusColor}
              />

              <Text
                style={[
                  styles.footerText,
                  { color: dueStatusColor },
                ]}
              >
                {getTaskStatusLabel(item)}
              </Text>
            </View>

            <View style={styles.footerItem}>
              <Ionicons
                name="time-outline"
                size={16}
                color={colors.textMuted}
              />

              <Text style={styles.footerTextMuted}>
                {formatStudyDuration(item.estimatedMinutes)}
              </Text>
            </View>
          </View>

          <View style={styles.exactDateRow}>
            <Text style={styles.exactDateText}>
              {formatTaskDate(item.dueDate)} · {formatTaskTime(item.dueDate)}
            </Text>

            <Ionicons
              name="chevron-forward"
              size={17}
              color={colors.textMuted}
            />
          </View>
        </Pressable>
      );
    },
    [
      colors,
      confirmDeleteTask,
      deletingTaskId,
      handleToggleTask,
      isDark,
      isSaving,
      openTask,
      styles,
      updatingTaskId,
    ]
  );

  const listHeader = useMemo(
    () => (
      <View>
        <View style={styles.headerRow}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.screenTitle}>Tasks</Text>
            <Text style={styles.screenSubtitle}>
              {tasks.length} total · {completedTasks.length} completed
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
              size={24}
              color={colors.textOnPrimary}
            />
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color={colors.danger}
            />

            <Text style={styles.errorText}>
              {error.message}
            </Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss task error"
              hitSlop={8}
              onPress={clearTaskError}
            >
              <Ionicons
                name="close"
                size={21}
                color={colors.danger}
              />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={21}
            color={colors.textMuted}
          />

          <TextInput
            accessibilityLabel="Search tasks"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            onChangeText={(searchText) =>
              updateFilters({ searchText })
            }
            placeholder="Search title, course or description"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={styles.searchInput}
            value={filters.searchText}
          />

          {filters.searchText.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => updateFilters({ searchText: '' })}
            >
              <Ionicons
                name="close-circle"
                size={20}
                color={colors.textMuted}
              />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          contentContainerStyle={styles.chipRow}
          showsHorizontalScrollIndicator={false}
        >
          {COMPLETION_OPTIONS.map((option) => {
            const isSelected = filters.completion === option.value;

            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                key={option.value}
                onPress={() =>
                  updateFilters({ completion: option.value })
                }
                style={[
                  styles.selectionChip,
                  isSelected && styles.selectedChip,
                ]}
              >
                <Text
                  style={[
                    styles.selectionChipText,
                    isSelected && styles.selectedChipText,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showMoreFilters }}
            onPress={() => setShowMoreFilters((current) => !current)}
            style={[
              styles.selectionChip,
              (showMoreFilters || activeExtraFilterCount > 0) &&
                styles.filterChipActive,
            ]}
          >
            <Ionicons
              name="options-outline"
              size={16}
              color={
                showMoreFilters || activeExtraFilterCount > 0
                  ? colors.primary
                  : colors.textSecondary
              }
            />

            <Text
              style={[
                styles.selectionChipText,
                (showMoreFilters || activeExtraFilterCount > 0) &&
                  styles.filterChipActiveText,
              ]}
            >
              Filters
              {activeExtraFilterCount > 0
                ? ` (${activeExtraFilterCount})`
                : ''}
            </Text>
          </Pressable>
        </ScrollView>

        {showMoreFilters ? (
          <View style={styles.filterPanel}>
            <Text style={styles.filterLabel}>Category</Text>

            <ScrollView
              horizontal
              contentContainerStyle={styles.compactChipRow}
              showsHorizontalScrollIndicator={false}
            >
              <Pressable
                onPress={() => updateFilters({ category: 'all' })}
                style={[
                  styles.smallChip,
                  filters.category === 'all' && styles.selectedSmallChip,
                ]}
              >
                <Text
                  style={[
                    styles.smallChipText,
                    filters.category === 'all' &&
                      styles.selectedSmallChipText,
                  ]}
                >
                  All
                </Text>
              </Pressable>

              {TASK_CATEGORY_OPTIONS.map((option) => {
                const isSelected = filters.category === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() =>
                      updateFilters({ category: option.value })
                    }
                    style={[
                      styles.smallChip,
                      isSelected && styles.selectedSmallChip,
                    ]}
                  >
                    <Ionicons
                      name={option.icon as IoniconName}
                      size={15}
                      color={isSelected ? colors.primary : option.color}
                    />

                    <Text
                      style={[
                        styles.smallChipText,
                        isSelected && styles.selectedSmallChipText,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.filterLabel}>Priority</Text>

            <ScrollView
              horizontal
              contentContainerStyle={styles.compactChipRow}
              showsHorizontalScrollIndicator={false}
            >
              <Pressable
                onPress={() => updateFilters({ priority: 'all' })}
                style={[
                  styles.smallChip,
                  filters.priority === 'all' && styles.selectedSmallChip,
                ]}
              >
                <Text
                  style={[
                    styles.smallChipText,
                    filters.priority === 'all' &&
                      styles.selectedSmallChipText,
                  ]}
                >
                  All
                </Text>
              </Pressable>

              {TASK_PRIORITY_OPTIONS.map((option) => {
                const isSelected = filters.priority === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() =>
                      updateFilters({ priority: option.value })
                    }
                    style={[
                      styles.smallChip,
                      isSelected && styles.selectedSmallChip,
                    ]}
                  >
                    <View
                      style={[
                        styles.priorityDot,
                        { backgroundColor: option.color },
                      ]}
                    />

                    <Text
                      style={[
                        styles.smallChipText,
                        isSelected && styles.selectedSmallChipText,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.filterPanelFooter}>
              <Pressable onPress={resetFilters}>
                <Text style={styles.resetText}>Reset filters</Text>
              </Pressable>

              <Pressable
                onPress={() => setShowMoreFilters(false)}
                style={styles.doneFilterButton}
              >
                <Text style={styles.doneFilterText}>Done</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.sortSection}>
          <Text style={styles.sortLabel}>Sort:</Text>

          <ScrollView
            horizontal
            contentContainerStyle={styles.sortRow}
            showsHorizontalScrollIndicator={false}
          >
            {TASK_SORT_OPTIONS.map((option) => {
              const isSelected = filters.sortBy === option.value;

              return (
                <Pressable
                  key={option.value}
                  onPress={() => updateFilters({ sortBy: option.value })}
                  style={[
                    styles.sortButton,
                    isSelected && styles.selectedSortButton,
                  ]}
                >
                  <Ionicons
                    name={option.icon as IoniconName}
                    size={15}
                    color={
                      isSelected ? colors.primary : colors.textMuted
                    }
                  />

                  <Text
                    style={[
                      styles.sortButtonText,
                      isSelected && styles.selectedSortButtonText,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.resultsRow}>
          <Text style={styles.resultsText}>
            {visibleTasks.length}{' '}
            {visibleTasks.length === 1 ? 'task' : 'tasks'} shown
          </Text>

          {completedTasks.length > 0 ? (
            <Pressable
              disabled={isDeletingCompleted || isSaving}
              onPress={confirmDeleteCompleted}
              style={styles.clearCompletedButton}
            >
              {isDeletingCompleted ? (
                <ActivityIndicator
                  size="small"
                  color={colors.danger}
                />
              ) : (
                <Ionicons
                  name="trash-bin-outline"
                  size={15}
                  color={colors.danger}
                />
              )}

              <Text style={styles.clearCompletedText}>
                Clear completed
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    ),
    [
      activeExtraFilterCount,
      clearTaskError,
      colors,
      completedTasks.length,
      confirmDeleteCompleted,
      error,
      filters,
      isDeletingCompleted,
      isSaving,
      openAddTask,
      resetFilters,
      showMoreFilters,
      styles,
      tasks.length,
      updateFilters,
      visibleTasks.length,
    ]
  );

  if (status === 'loading' && tasks.length === 0) {
    return (
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={styles.safeArea}
      >
        <View style={styles.fullScreenState}>
          <View style={styles.stateIconContainer}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
          </View>

          <Text style={styles.stateTitle}>Loading your tasks</Text>
          <Text style={styles.stateDescription}>
            Your saved study plan is being prepared.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={styles.safeArea}
    >
      <FlatList
        contentContainerStyle={[
          styles.listContent,
          visibleTasks.length === 0 && styles.emptyListContent,
        ]}
        data={visibleTasks}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons
                name={tasks.length === 0 ? 'clipboard-outline' : 'search-outline'}
                size={40}
                color={colors.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              {tasks.length === 0 ? 'No tasks yet' : 'No matching tasks'}
            </Text>

            <Text style={styles.emptyDescription}>
              {tasks.length === 0
                ? 'Create your first study task and start organizing your deadlines.'
                : 'Change the search text or reset the selected filters.'}
            </Text>

            <Pressable
              onPress={tasks.length === 0 ? openAddTask : resetFilters}
              style={({ pressed }) => [
                styles.emptyActionButton,
                pressed && styles.primaryButtonPressed,
              ]}
            >
              <Ionicons
                name={tasks.length === 0 ? 'add' : 'refresh-outline'}
                size={19}
                color={colors.textOnPrimary}
              />

              <Text style={styles.emptyActionText}>
                {tasks.length === 0 ? 'Add first task' : 'Reset filters'}
              </Text>
            </Pressable>
          </View>
        }
        ListHeaderComponent={listHeader}
        refreshControl={
          <RefreshControl
            onRefresh={() => {
              void handleRefresh();
            }}
            progressBackgroundColor={colors.surface}
            refreshing={isRefreshing}
            tintColor={colors.primary}
          />
        }
        renderItem={renderTask}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const createStyles = (
  colors: ThemeColors,
  screenWidth: number
) => {
  const horizontalPadding =
    screenWidth >= 760
      ? SPACING.extraLarge
      : LAYOUT.screenHorizontalPadding;

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },

    listContent: {
      width: '100%',
      maxWidth: LAYOUT.maximumContentWidth,
      alignSelf: 'center',
      paddingHorizontal: horizontalPadding,
      paddingTop: SPACING.regular,
      paddingBottom: LAYOUT.bottomTabHeight + SPACING.section,
    },

    emptyListContent: {
      flexGrow: 1,
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.large,
    },

    headerTextContainer: {
      flex: 1,
      paddingRight: SPACING.regular,
    },

    screenTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.heading,
      fontWeight: FONT_WEIGHT.extraBold,
      letterSpacing: -0.7,
    },

    screenSubtitle: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.body,
      marginTop: SPACING.extraSmall,
    },

    addButton: {
      width: 50,
      height: 50,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.primary,
      ...SHADOWS.medium,
    },

    primaryButtonPressed: {
      opacity: 0.82,
      transform: [{ scale: 0.98 }],
    },

    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.small,
      padding: SPACING.medium,
      marginBottom: SPACING.regular,
      borderRadius: BORDER_RADIUS.medium,
      borderWidth: 1,
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
    },

    errorText: {
      flex: 1,
      color: colors.danger,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.medium,
      lineHeight: 19,
    },

    searchContainer: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.small,
      paddingHorizontal: SPACING.regular,
      marginBottom: SPACING.medium,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.surface,
    },

    searchInput: {
      flex: 1,
      minHeight: 50,
      color: colors.text,
      fontSize: FONT_SIZE.body,
    },

    chipRow: {
      gap: SPACING.small,
      paddingRight: SPACING.regular,
      paddingBottom: SPACING.small,
    },

    selectionChip: {
      minHeight: 38,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: SPACING.regular,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.pill,
      backgroundColor: colors.surface,
    },

    selectedChip: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },

    selectionChipText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
      textTransform: 'capitalize',
    },

    selectedChipText: {
      color: colors.textOnPrimary,
    },

    filterChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },

    filterChipActiveText: {
      color: colors.primary,
    },

    filterPanel: {
      padding: SPACING.regular,
      marginTop: SPACING.small,
      marginBottom: SPACING.regular,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.large,
      backgroundColor: colors.surface,
    },

    filterLabel: {
      color: colors.text,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.bold,
      marginBottom: SPACING.small,
    },

    compactChipRow: {
      gap: SPACING.small,
      paddingRight: SPACING.regular,
      marginBottom: SPACING.regular,
    },

    smallChip: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: SPACING.medium,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: BORDER_RADIUS.pill,
      backgroundColor: colors.surfaceSecondary,
    },

    selectedSmallChip: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },

    smallChipText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.medium,
    },

    selectedSmallChipText: {
      color: colors.primary,
      fontWeight: FONT_WEIGHT.bold,
    },

    priorityDot: {
      width: 8,
      height: 8,
      borderRadius: BORDER_RADIUS.pill,
    },

    filterPanelFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: SPACING.small,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    resetText: {
      color: colors.danger,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    doneFilterButton: {
      paddingHorizontal: SPACING.regular,
      paddingVertical: SPACING.small,
      borderRadius: BORDER_RADIUS.medium,
      backgroundColor: colors.primarySoft,
    },

    doneFilterText: {
      color: colors.primary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.bold,
    },

    sortSection: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: SPACING.medium,
      marginBottom: SPACING.regular,
    },

    sortLabel: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
      marginRight: SPACING.small,
    },

    sortRow: {
      gap: SPACING.small,
      paddingRight: SPACING.regular,
    },

    sortButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: SPACING.medium,
      paddingVertical: 7,
      borderRadius: BORDER_RADIUS.pill,
      backgroundColor: colors.surfaceSecondary,
    },

    selectedSortButton: {
      backgroundColor: colors.primarySoft,
    },

    sortButtonText: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.caption,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    selectedSortButtonText: {
      color: colors.primary,
    },

    resultsRow: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: SPACING.medium,
    },

    resultsText: {
      color: colors.textSecondary,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.medium,
    },

    clearCompletedButton: {
      minHeight: 34,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: SPACING.small,
    },

    clearCompletedText: {
      color: colors.danger,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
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

    deleteButton: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.medium,
      backgroundColor: colors.dangerSoft,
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

    footerText: {
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.semiBold,
    },

    footerTextMuted: {
      color: colors.textMuted,
      fontSize: FONT_SIZE.small,
      fontWeight: FONT_WEIGHT.medium,
    },

    exactDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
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
      marginRight: SPACING.small,
    },

    fullScreenState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.extraLarge,
    },

    stateIconContainer: {
      width: 76,
      height: 76,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BORDER_RADIUS.extraLarge,
      backgroundColor: colors.primarySoft,
      marginBottom: SPACING.large,
    },

    stateTitle: {
      color: colors.text,
      fontSize: FONT_SIZE.large,
      fontWeight: FONT_WEIGHT.bold,
      textAlign: 'center',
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
      flex: 1,
      minHeight: 330,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.extraLarge,
      paddingBottom: SPACING.section,
    },

    emptyIconContainer: {
      width: 82,
      height: 82,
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