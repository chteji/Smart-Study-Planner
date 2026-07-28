/**
 * ================================================================
 * SMART STUDY PLANNER
 * Task Details Screen
 * ================================================================
 *
 * File location:
 * app/task/[id].tsx
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import {
    router,
    useLocalSearchParams,
    type Href,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
    useEffect,
    useMemo,
    useRef,
    type ComponentProps,
} from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    BORDER_RADIUS,
    FONT_SIZE,
    SHADOWS,
    SPACING,
    formatStudyDuration,
    getCategoryOption,
    getPriorityOption,
} from '../../src/constants';
import { useTasks } from '../../src/context/TaskContext';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import {
    formatTaskDateTime,
    getRelativeDueDateLabel,
    getTaskStatusLabel,
    isTaskOverdue,
} from '../../src/utils/taskUtils';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function getSingleParam(
  value: string | string[] | undefined
): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

interface DetailRowProps {
  icon: IoniconName;
  label: string;
  value: string;
  iconColor: string;
  backgroundColor: string;
  textColor: string;
  secondaryTextColor: string;
}

function DetailRow({
  icon,
  label,
  value,
  iconColor,
  backgroundColor,
  textColor,
  secondaryTextColor,
}: DetailRowProps) {
  return (
    <View style={styles.detailRow}>
      <View style={[styles.detailIcon, { backgroundColor }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>

      <View style={styles.detailTextContainer}>
        <Text style={[styles.detailLabel, { color: secondaryTextColor }]}> 
          {label}
        </Text>
        <Text style={[styles.detailValue, { color: textColor }]}> 
          {value}
        </Text>
      </View>
    </View>
  );
}

export default function TaskDetailsScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
  }>();

  const taskId = getSingleParam(params.id);

  const {
    tasks,
    status,
    isSaving,
    error,
    getTaskById,
    toggleTaskCompletion,
    deleteTask,
    clearTaskError,
  } = useTasks();

  const {
    colors,
    isDark,
    statusBarStyle,
  } = useAppTheme();

  const entrance = useRef(new Animated.Value(0)).current;
  const floating = useRef(new Animated.Value(0)).current;

  const task = useMemo(
    () => (taskId ? getTaskById(taskId) : undefined),
    [getTaskById, taskId, tasks]
  );

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entrance, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(floating, {
            toValue: 1,
            duration: 2600,
            useNativeDriver: true,
          }),
          Animated.timing(floating, {
            toValue: 0,
            duration: 2600,
            useNativeDriver: true,
          }),
        ])
      ),
    ]).start();

    return () => {
      entrance.stopAnimation();
      floating.stopAnimation();
    };
  }, [entrance, floating]);

  const animatedContentStyle = {
    opacity: entrance,
    transform: [
      {
        translateY: entrance.interpolate({
          inputRange: [0, 1],
          outputRange: [18, 0],
        }),
      },
    ],
  };

  const floatingShapeStyle = {
    transform: [
      {
        translateY: floating.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -18],
        }),
      },
      {
        translateX: floating.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 10],
        }),
      },
    ],
  };

  async function handleToggleCompletion(): Promise<void> {
    if (!task) {
      return;
    }

    clearTaskError();

    try {
      await toggleTaskCompletion(task.id);
    } catch (toggleError) {
      Alert.alert(
        'Unable to update task',
        toggleError instanceof Error
          ? toggleError.message
          : 'The task could not be updated.'
      );
    }
  }

  function handleDelete(): void {
    if (!task) {
      return;
    }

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
            void (async () => {
              try {
                await deleteTask(task.id);
                router.replace('/tasks' as Href);
              } catch (deleteError) {
                Alert.alert(
                  'Unable to delete task',
                  deleteError instanceof Error
                    ? deleteError.message
                    : 'The task could not be deleted.'
                );
              }
            })();
          },
        },
      ]
    );
  }

  if (status === 'loading') {
    return (
      <SafeAreaView
        style={[styles.centeredScreen, { backgroundColor: colors.background }]}
      >
        <StatusBar style={statusBarStyle} />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}> 
          Loading task…
        </Text>
      </SafeAreaView>
    );
  }

  if (!task) {
    return (
      <SafeAreaView
        style={[styles.centeredScreen, { backgroundColor: colors.background }]}
      >
        <StatusBar style={statusBarStyle} />
        <View style={[styles.notFoundIcon, { backgroundColor: colors.dangerSoft }]}> 
          <Ionicons name="document-outline" size={38} color={colors.danger} />
        </View>
        <Text style={[styles.notFoundTitle, { color: colors.text }]}>Task not found</Text>
        <Text style={[styles.notFoundText, { color: colors.textSecondary }]}> 
          This task may have been deleted or is no longer available.
        </Text>
        <Pressable
          onPress={() => router.replace('/tasks' as Href)}
          style={({ pressed }) => [
            styles.primaryButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="list-outline" size={20} color={colors.textOnPrimary} />
          <Text style={[styles.primaryButtonText, { color: colors.textOnPrimary }]}> 
            Back to tasks
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const categoryOption = getCategoryOption(task.category);
  const priorityOption = getPriorityOption(task.priority);
  const overdue = isTaskOverdue(task);
  const statusLabel = getTaskStatusLabel(task);
  const relativeDueLabel = getRelativeDueDateLabel(task.dueDate);

  const heroColors = task.isCompleted
    ? ([colors.success, isDark ? '#1D4730' : '#54C878'] as const)
    : overdue
      ? ([colors.danger, isDark ? '#5B2430' : '#F27C8C'] as const)
      : ([colors.primary, colors.secondary] as const);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style="light" />

      <View style={styles.backgroundLayer} pointerEvents="none">
        <Animated.View
          style={[
            styles.backgroundShape,
            styles.backgroundShapeOne,
            { backgroundColor: colors.primarySoft },
            floatingShapeStyle,
          ]}
        />
        <View
          style={[
            styles.backgroundShape,
            styles.backgroundShapeTwo,
            { backgroundColor: colors.secondarySoft },
          ]}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <LinearGradient
          colors={heroColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.heroIconButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </Pressable>

            <View style={styles.heroActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit task"
                onPress={() =>
                  router.push(`/task/edit/${encodeURIComponent(task.id)}` as Href)
                }
                style={({ pressed }) => [
                  styles.heroIconButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="create-outline" size={21} color="#FFFFFF" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Delete task"
                onPress={handleDelete}
                style={({ pressed }) => [
                  styles.heroIconButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="trash-outline" size={21} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          <View style={styles.heroBadgeRow}>
            <View style={styles.heroBadge}>
              <Ionicons
                name={categoryOption.icon as IoniconName}
                size={16}
                color="#FFFFFF"
              />
              <Text style={styles.heroBadgeText}>{categoryOption.label}</Text>
            </View>

            <View style={styles.heroBadge}>
              <Ionicons name="flag-outline" size={16} color="#FFFFFF" />
              <Text style={styles.heroBadgeText}>{priorityOption.label} priority</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>{task.title}</Text>
          <Text style={styles.heroCourse}>{task.courseName}</Text>

          <View style={styles.heroStatusRow}>
            <Ionicons
              name={task.isCompleted ? 'checkmark-circle' : overdue ? 'alert-circle' : 'time'}
              size={19}
              color="#FFFFFF"
            />
            <Text style={styles.heroStatusText}>
              {statusLabel} · {relativeDueLabel}
            </Text>
          </View>
        </LinearGradient>

        <Animated.View style={animatedContentStyle}>
          {error ? (
            <View style={[styles.errorCard, { backgroundColor: colors.dangerSoft }]}> 
              <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {error.message}
              </Text>
              <Pressable onPress={clearTaskError} hitSlop={10}>
                <Ionicons name="close" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ) : null}

          <View
            style={[
              styles.section,
              { backgroundColor: colors.surface, borderColor: colors.border },
              SHADOWS.small,
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Task information</Text>

            <DetailRow
              icon="calendar-outline"
              label="Deadline"
              value={formatTaskDateTime(task.dueDate)}
              iconColor={overdue ? colors.danger : colors.primary}
              backgroundColor={overdue ? colors.dangerSoft : colors.primarySoft}
              textColor={colors.text}
              secondaryTextColor={colors.textSecondary}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <DetailRow
              icon="notifications-outline"
              label="Reminder"
              value={task.reminderAt ? formatTaskDateTime(task.reminderAt) : 'No reminder set'}
              iconColor={colors.warning}
              backgroundColor={colors.warningSoft}
              textColor={colors.text}
              secondaryTextColor={colors.textSecondary}
            />

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <DetailRow
              icon="hourglass-outline"
              label="Estimated study time"
              value={formatStudyDuration(task.estimatedMinutes)}
              iconColor={colors.secondary}
              backgroundColor={colors.secondarySoft}
              textColor={colors.text}
              secondaryTextColor={colors.textSecondary}
            />
          </View>

          <View
            style={[
              styles.section,
              { backgroundColor: colors.surface, borderColor: colors.border },
              SHADOWS.small,
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Description</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}> 
              {task.description.trim() || 'No description was added for this task.'}
            </Text>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              disabled={isSaving}
              onPress={() => void handleToggleCompletion()}
              style={({ pressed }) => [
                styles.completionButton,
                {
                  backgroundColor: task.isCompleted
                    ? colors.surface
                    : colors.success,
                  borderColor: task.isCompleted ? colors.borderStrong : colors.success,
                },
                (pressed || isSaving) && styles.pressed,
              ]}
            >
              {isSaving ? (
                <ActivityIndicator
                  size="small"
                  color={task.isCompleted ? colors.success : '#FFFFFF'}
                />
              ) : (
                <Ionicons
                  name={task.isCompleted ? 'arrow-undo-outline' : 'checkmark-circle-outline'}
                  size={21}
                  color={task.isCompleted ? colors.success : '#FFFFFF'}
                />
              )}
              <Text
                style={[
                  styles.completionButtonText,
                  { color: task.isCompleted ? colors.success : '#FFFFFF' },
                ]}
              >
                {task.isCompleted ? 'Mark pending' : 'Complete task'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push(`/task/edit/${encodeURIComponent(task.id)}` as Href)
              }
              style={({ pressed }) => [
                styles.editButton,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="create-outline" size={21} color={colors.primary} />
              <Text style={[styles.editButtonText, { color: colors.primary }]}>Edit</Text>
            </Pressable>
          </View>

          <Text style={[styles.updatedText, { color: colors.textMuted }]}> 
            Last updated {formatTaskDateTime(task.updatedAt)}
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.large,
  },
  loadingText: {
    marginTop: SPACING.medium,
    fontSize: FONT_SIZE.body,
  },
  notFoundIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.medium,
  },
  notFoundTitle: {
    fontSize: FONT_SIZE.title,
    fontWeight: '800',
  },
  notFoundText: {
    maxWidth: 330,
    marginTop: SPACING.small,
    marginBottom: SPACING.large,
    fontSize: FONT_SIZE.body,
    lineHeight: 23,
    textAlign: 'center',
  },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  backgroundShape: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.7,
  },
  backgroundShapeOne: {
    width: 190,
    height: 190,
    right: -95,
    top: 230,
  },
  backgroundShapeTwo: {
    width: 130,
    height: 130,
    left: -70,
    bottom: 90,
    opacity: 0.55,
  },
  content: {
    paddingBottom: SPACING.screen,
  },
  hero: {
    paddingHorizontal: SPACING.regular,
    paddingTop: SPACING.medium,
    paddingBottom: SPACING.extraLarge,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroActions: {
    flexDirection: 'row',
    gap: SPACING.small,
  },
  heroIconButton: {
    width: 42,
    height: 42,
    borderRadius: BORDER_RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.small,
    marginTop: SPACING.large,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.medium,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.17)',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.caption,
    fontWeight: '700',
  },
  heroTitle: {
    marginTop: SPACING.medium,
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '900',
  },
  heroCourse: {
    marginTop: SPACING.small,
    color: 'rgba(255,255,255,0.86)',
    fontSize: FONT_SIZE.body,
    fontWeight: '600',
  },
  heroStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: SPACING.medium,
  },
  heroStatusText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.small,
    marginHorizontal: SPACING.regular,
    marginTop: SPACING.regular,
    padding: SPACING.medium,
    borderRadius: BORDER_RADIUS.medium,
  },
  errorText: {
    flex: 1,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  section: {
    marginHorizontal: SPACING.regular,
    marginTop: SPACING.regular,
    padding: SPACING.regular,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.large,
  },
  sectionTitle: {
    marginBottom: SPACING.medium,
    fontSize: FONT_SIZE.medium,
    fontWeight: '800',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailIcon: {
    width: 42,
    height: 42,
    borderRadius: BORDER_RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTextContainer: {
    flex: 1,
    marginLeft: SPACING.medium,
  },
  detailLabel: {
    fontSize: FONT_SIZE.caption,
    fontWeight: '600',
  },
  detailValue: {
    marginTop: 3,
    fontSize: FONT_SIZE.body,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: SPACING.medium,
  },
  description: {
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.small,
    marginHorizontal: SPACING.regular,
    marginTop: SPACING.regular,
  },
  completionButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  completionButtonText: {
    fontSize: FONT_SIZE.body,
    fontWeight: '800',
  },
  editButton: {
    minWidth: 108,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  editButtonText: {
    fontSize: FONT_SIZE.body,
    fontWeight: '800',
  },
  primaryButton: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    paddingHorizontal: SPACING.large,
    borderRadius: BORDER_RADIUS.medium,
  },
  primaryButtonText: {
    fontSize: FONT_SIZE.body,
    fontWeight: '800',
  },
  updatedText: {
    marginTop: SPACING.medium,
    textAlign: 'center',
    fontSize: FONT_SIZE.caption,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },
});