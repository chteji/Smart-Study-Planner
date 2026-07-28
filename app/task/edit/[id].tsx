/**
 * ================================================================
 * SMART STUDY PLANNER
 * Edit Task Screen
 * ================================================================
 *
 * File location:
 * app/task/edit/[id].tsx
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, {
    type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import {
    router,
    useLocalSearchParams,
    type Href,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
    useEffect,
    useMemo,
    useState,
    type ComponentProps,
} from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    BORDER_RADIUS,
    FONT_SIZE,
    SPACING,
    TASK_CATEGORY_OPTIONS,
    TASK_LIMITS,
    TASK_PRIORITY_OPTIONS,
} from '../../../src/constants';
import { useSettings } from '../../../src/context/SettingsContext';
import { useTasks } from '../../../src/context/TaskContext';
import { useAppTheme } from '../../../src/hooks/useAppTheme';
import type {
    TaskCategory,
    TaskFormValues,
    TaskPriority,
} from '../../../src/types';
import {
    calculateReminderDate,
    createDefaultDueDate,
    formatTaskDate,
    formatTaskTime,
    hasTaskFormErrors,
    parseTaskDate,
    validateTaskForm,
    type TaskFormErrors,
} from '../../../src/utils/taskUtils';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type PickerTarget =
  | 'dueDate'
  | 'dueTime'
  | 'reminderDate'
  | 'reminderTime'
  | null;

const DURATION_PRESETS = [30, 45, 60, 90, 120] as const;

function getSingleParam(
  value: string | string[] | undefined
): string {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function mergeDatePart(current: Date, selected: Date): Date {
  const result = new Date(current);
  result.setFullYear(
    selected.getFullYear(),
    selected.getMonth(),
    selected.getDate()
  );
  return result;
}

function mergeTimePart(current: Date, selected: Date): Date {
  const result = new Date(current);
  result.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
  return result;
}

function createSafeReminder(
  dueDate: Date,
  minutesBefore: number
): Date {
  const suggested = calculateReminderDate(dueDate, minutesBefore);
  const soon = new Date(Date.now() + 5 * 60 * 1000);

  if (suggested.getTime() > Date.now()) {
    return suggested;
  }

  if (soon.getTime() < dueDate.getTime()) {
    return soon;
  }

  return new Date(dueDate.getTime() - 60 * 1000);
}

export default function EditTaskScreen() {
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
    updateTask,
    clearTaskError,
  } = useTasks();

  const { settings } = useSettings();
  const { colors, isDark, statusBarStyle } = useAppTheme();

  const task = useMemo(
    () => (taskId ? getTaskById(taskId) : undefined),
    [getTaskById, taskId, tasks]
  );

  const [loadedTaskId, setLoadedTaskId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseName, setCourseName] = useState('');
  const [category, setCategory] =
    useState<TaskCategory>('assignment');
  const [priority, setPriority] =
    useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(createDefaultDueDate());
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderAt, setReminderAt] = useState(createDefaultDueDate());
  const [estimatedMinutesText, setEstimatedMinutesText] = useState('60');
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [formErrors, setFormErrors] = useState<TaskFormErrors>({});

  useEffect(() => {
    if (!task || loadedTaskId === task.id) {
      return;
    }

    const parsedDueDate = parseTaskDate(task.dueDate) ?? createDefaultDueDate();
    const parsedReminder = parseTaskDate(task.reminderAt);

    setTitle(task.title);
    setDescription(task.description);
    setCourseName(task.courseName);
    setCategory(task.category);
    setPriority(task.priority);
    setDueDate(parsedDueDate);
    setReminderEnabled(Boolean(parsedReminder));
    setReminderAt(
      parsedReminder ??
        createSafeReminder(
          parsedDueDate,
          settings.defaultReminderMinutes
        )
    );
    setEstimatedMinutesText(String(task.estimatedMinutes));
    setFormErrors({});
    setLoadedTaskId(task.id);
  }, [loadedTaskId, settings.defaultReminderMinutes, task]);

  const estimatedMinutes = Number(estimatedMinutesText);

  const formValues: TaskFormValues = {
    title,
    description,
    courseName,
    category,
    priority,
    dueDate,
    reminderAt: reminderEnabled ? reminderAt : null,
    estimatedMinutes,
  };

  function clearFieldError(field: keyof TaskFormErrors): void {
    if (!formErrors[field]) {
      return;
    }

    setFormErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function handleDueDateChange(
    event: DateTimePickerEvent,
    selected?: Date
  ): void {
    const currentPicker = pickerTarget;
    setPickerTarget(null);

    if (event.type === 'dismissed' || !selected) {
      return;
    }

    const nextDueDate =
      currentPicker === 'dueTime'
        ? mergeTimePart(dueDate, selected)
        : mergeDatePart(dueDate, selected);

    setDueDate(nextDueDate);
    clearFieldError('dueDate');

    if (reminderEnabled) {
      setReminderAt(
        createSafeReminder(
          nextDueDate,
          settings.defaultReminderMinutes
        )
      );
      clearFieldError('reminderAt');
    }
  }

  function handleReminderChange(
    event: DateTimePickerEvent,
    selected?: Date
  ): void {
    const currentPicker = pickerTarget;
    setPickerTarget(null);

    if (event.type === 'dismissed' || !selected) {
      return;
    }

    const nextReminder =
      currentPicker === 'reminderTime'
        ? mergeTimePart(reminderAt, selected)
        : mergeDatePart(reminderAt, selected);

    setReminderAt(nextReminder);
    clearFieldError('reminderAt');
  }

  function handleReminderToggle(enabled: boolean): void {
    setReminderEnabled(enabled);
    clearFieldError('reminderAt');

    if (enabled) {
      setReminderAt(
        createSafeReminder(
          dueDate,
          settings.defaultReminderMinutes
        )
      );
    }
  }

  async function handleSave(): Promise<void> {
    if (!task) {
      return;
    }

    clearTaskError();

    const validationErrors = validateTaskForm(formValues, {
      originalDueDate: task.dueDate,
      originalReminderAt: task.reminderAt,
    });

    setFormErrors(validationErrors);

    if (hasTaskFormErrors(validationErrors)) {
      Alert.alert(
        'Check task details',
        'Please correct the highlighted fields before saving.'
      );
      return;
    }

    try {
      const updatedTask = await updateTask(task.id, formValues);
      router.replace(
        `/task/${encodeURIComponent(updatedTask.id)}` as Href
      );
    } catch (saveError) {
      Alert.alert(
        'Unable to update task',
        saveError instanceof Error
          ? saveError.message
          : 'The task could not be updated.'
      );
    }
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
        <Ionicons name="alert-circle-outline" size={58} color={colors.danger} />
        <Text style={[styles.notFoundTitle, { color: colors.text }]}>Task not found</Text>
        <Text style={[styles.notFoundText, { color: colors.textSecondary }]}> 
          The selected task may have been deleted.
        </Text>
        <Pressable
          onPress={() => router.replace('/tasks' as Href)}
          style={({ pressed }) => [
            styles.notFoundButton,
            { backgroundColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.notFoundButtonText, { color: colors.textOnPrimary }]}> 
            Back to tasks
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const pickerValue =
    pickerTarget === 'dueDate' || pickerTarget === 'dueTime'
      ? dueDate
      : reminderAt;

  const pickerMode =
    pickerTarget === 'dueTime' || pickerTarget === 'reminderTime'
      ? 'time'
      : 'date';

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={statusBarStyle} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.background,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.headerButton,
              { backgroundColor: colors.surface },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Edit Task</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}> 
              Update the study plan
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save task changes"
            disabled={isSaving}
            onPress={() => void handleSave()}
            style={({ pressed }) => [
              styles.headerSaveButton,
              { backgroundColor: colors.primary },
              (pressed || isSaving) && styles.pressed,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={colors.textOnPrimary} />
            ) : (
              <Ionicons name="checkmark" size={22} color={colors.textOnPrimary} />
            )}
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {error ? (
            <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}> 
              <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
              <Text style={[styles.messageText, { color: colors.danger }]}> 
                {error.message}
              </Text>
              <Pressable onPress={clearTaskError} hitSlop={10}>
                <Ionicons name="close" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ) : null}

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Task details</Text>

            <Text style={[styles.label, { color: colors.textSecondary }]}>Title *</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: formErrors.title ? colors.danger : colors.border,
                },
              ]}
            >
              <Ionicons name="create-outline" size={20} color={colors.textMuted} />
              <TextInput
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  clearFieldError('title');
                }}
                placeholder="Task title"
                placeholderTextColor={colors.textMuted}
                maxLength={TASK_LIMITS.maximumTitleLength}
                style={[styles.input, { color: colors.text }]}
              />
            </View>
            {formErrors.title ? (
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {formErrors.title}
              </Text>
            ) : null}

            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Description</Text>
              <Text style={[styles.counterText, { color: colors.textMuted }]}> 
                {description.length}/{TASK_LIMITS.maximumDescriptionLength}
              </Text>
            </View>
            <TextInput
              value={description}
              onChangeText={(value) => {
                setDescription(value);
                clearFieldError('description');
              }}
              placeholder="Notes, requirements or study goals"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              maxLength={TASK_LIMITS.maximumDescriptionLength}
              style={[
                styles.textArea,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: formErrors.description
                    ? colors.danger
                    : colors.border,
                },
              ]}
            />
            {formErrors.description ? (
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {formErrors.description}
              </Text>
            ) : null}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Course or module *</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: formErrors.courseName
                    ? colors.danger
                    : colors.border,
                },
              ]}
            >
              <Ionicons name="school-outline" size={20} color={colors.textMuted} />
              <TextInput
                value={courseName}
                onChangeText={(value) => {
                  setCourseName(value);
                  clearFieldError('courseName');
                }}
                placeholder="Course or module name"
                placeholderTextColor={colors.textMuted}
                maxLength={TASK_LIMITS.maximumCourseNameLength}
                style={[styles.input, { color: colors.text }]}
              />
            </View>
            {formErrors.courseName ? (
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {formErrors.courseName}
              </Text>
            ) : null}
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Category</Text>
            <View style={styles.optionGrid}>
              {TASK_CATEGORY_OPTIONS.map((option) => {
                const selected = category === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setCategory(option.value)}
                    style={({ pressed }) => [
                      styles.categoryOption,
                      {
                        backgroundColor: selected
                          ? isDark
                            ? option.darkBackground
                            : option.lightBackground
                          : colors.surfaceSecondary,
                        borderColor: selected ? option.color : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name={option.icon as IoniconName}
                      size={19}
                      color={option.color}
                    />
                    <Text
                      style={[
                        styles.optionLabel,
                        { color: selected ? option.color : colors.text },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Priority</Text>
            <View style={styles.priorityRow}>
              {TASK_PRIORITY_OPTIONS.map((option) => {
                const selected = priority === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setPriority(option.value)}
                    style={({ pressed }) => [
                      styles.priorityOption,
                      {
                        backgroundColor: selected
                          ? isDark
                            ? option.darkBackground
                            : option.lightBackground
                          : colors.surfaceSecondary,
                        borderColor: selected ? option.color : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.priorityDot, { backgroundColor: option.color }]} />
                    <Text
                      style={[
                        styles.priorityText,
                        { color: selected ? option.color : colors.textSecondary },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Deadline</Text>
            <View style={styles.dateRow}>
              <Pressable
                onPress={() => setPickerTarget('dueDate')}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: formErrors.dueDate ? colors.danger : colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="calendar-outline" size={21} color={colors.primary} />
                <View style={styles.dateTextContainer}>
                  <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Date</Text>
                  <Text style={[styles.dateValue, { color: colors.text }]}> 
                    {formatTaskDate(dueDate)}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => setPickerTarget('dueTime')}
                style={({ pressed }) => [
                  styles.dateButton,
                  {
                    backgroundColor: colors.surfaceSecondary,
                    borderColor: formErrors.dueDate ? colors.danger : colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="time-outline" size={21} color={colors.primary} />
                <View style={styles.dateTextContainer}>
                  <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Time</Text>
                  <Text style={[styles.dateValue, { color: colors.text }]}> 
                    {formatTaskTime(dueDate)}
                  </Text>
                </View>
              </Pressable>
            </View>
            {formErrors.dueDate ? (
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {formErrors.dueDate}
              </Text>
            ) : null}
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <View style={styles.switchRow}>
              <View style={styles.switchTextContainer}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Reminder</Text>
                <Text style={[styles.supportingText, { color: colors.textSecondary }]}> 
                  Receive a notification before the deadline
                </Text>
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={handleReminderToggle}
                trackColor={{ false: colors.borderStrong, true: colors.primarySoft }}
                thumbColor={reminderEnabled ? colors.primary : colors.textMuted}
              />
            </View>

            {!settings.notificationsEnabled ? (
              <View style={[styles.infoCard, { backgroundColor: colors.warningSoft }]}> 
                <Ionicons name="information-circle-outline" size={20} color={colors.warning} />
                <Text style={[styles.infoText, { color: colors.warning }]}> 
                  Notifications are disabled in Settings.
                </Text>
              </View>
            ) : null}

            {reminderEnabled ? (
              <>
                <View style={styles.dateRow}>
                  <Pressable
                    onPress={() => setPickerTarget('reminderDate')}
                    style={({ pressed }) => [
                      styles.dateButton,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        borderColor: formErrors.reminderAt
                          ? colors.danger
                          : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="calendar-outline" size={21} color={colors.secondary} />
                    <View style={styles.dateTextContainer}>
                      <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Date</Text>
                      <Text style={[styles.dateValue, { color: colors.text }]}> 
                        {formatTaskDate(reminderAt)}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setPickerTarget('reminderTime')}
                    style={({ pressed }) => [
                      styles.dateButton,
                      {
                        backgroundColor: colors.surfaceSecondary,
                        borderColor: formErrors.reminderAt
                          ? colors.danger
                          : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="alarm-outline" size={21} color={colors.secondary} />
                    <View style={styles.dateTextContainer}>
                      <Text style={[styles.dateLabel, { color: colors.textMuted }]}>Time</Text>
                      <Text style={[styles.dateValue, { color: colors.text }]}> 
                        {formatTaskTime(reminderAt)}
                      </Text>
                    </View>
                  </Pressable>
                </View>
                {formErrors.reminderAt ? (
                  <Text style={[styles.errorText, { color: colors.danger }]}> 
                    {formErrors.reminderAt}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>

          <View style={[styles.section, { backgroundColor: colors.surface }]}> 
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Estimated study time</Text>
            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: formErrors.estimatedMinutes
                    ? colors.danger
                    : colors.border,
                },
              ]}
            >
              <Ionicons name="hourglass-outline" size={20} color={colors.textMuted} />
              <TextInput
                value={estimatedMinutesText}
                onChangeText={(value) => {
                  setEstimatedMinutesText(value.replace(/[^0-9]/g, ''));
                  clearFieldError('estimatedMinutes');
                }}
                keyboardType="number-pad"
                placeholder="60"
                placeholderTextColor={colors.textMuted}
                maxLength={3}
                style={[styles.input, { color: colors.text }]}
              />
              <Text style={[styles.inputSuffix, { color: colors.textSecondary }]}>minutes</Text>
            </View>

            <View style={styles.presetRow}>
              {DURATION_PRESETS.map((minutes) => {
                const selected = estimatedMinutesText === String(minutes);
                return (
                  <Pressable
                    key={minutes}
                    onPress={() => {
                      setEstimatedMinutesText(String(minutes));
                      clearFieldError('estimatedMinutes');
                    }}
                    style={({ pressed }) => [
                      styles.presetChip,
                      {
                        backgroundColor: selected
                          ? colors.primarySoft
                          : colors.surfaceSecondary,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: selected ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {minutes}m
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {formErrors.estimatedMinutes ? (
              <Text style={[styles.errorText, { color: colors.danger }]}> 
                {formErrors.estimatedMinutes}
              </Text>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={isSaving}
            onPress={() => void handleSave()}
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: colors.primary },
              (pressed || isSaving) && styles.pressed,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <>
                <Ionicons name="save-outline" size={22} color={colors.textOnPrimary} />
                <Text style={[styles.saveButtonText, { color: colors.textOnPrimary }]}> 
                  Save changes
                </Text>
              </>
            )}
          </Pressable>
        </ScrollView>

        {pickerTarget ? (
          <DateTimePicker
            value={pickerValue}
            mode={pickerMode}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            is24Hour
            themeVariant={isDark ? 'dark' : 'light'}
            onChange={
              pickerTarget === 'dueDate' || pickerTarget === 'dueTime'
                ? handleDueDateChange
                : handleReminderChange
            }
          />
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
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
  notFoundTitle: {
    marginTop: SPACING.medium,
    fontSize: FONT_SIZE.title,
    fontWeight: '800',
  },
  notFoundText: {
    marginTop: SPACING.small,
    marginBottom: SPACING.large,
    fontSize: FONT_SIZE.body,
    textAlign: 'center',
  },
  notFoundButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.large,
    borderRadius: BORDER_RADIUS.medium,
  },
  notFoundButtonText: {
    fontSize: FONT_SIZE.body,
    fontWeight: '800',
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.regular,
    paddingVertical: SPACING.small,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleContainer: {
    flex: 1,
    paddingHorizontal: SPACING.medium,
  },
  headerTitle: {
    fontSize: FONT_SIZE.large,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: FONT_SIZE.small,
  },
  headerSaveButton: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: SPACING.regular,
    paddingBottom: SPACING.screen,
    gap: SPACING.regular,
  },
  messageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.small,
    padding: SPACING.medium,
    borderRadius: BORDER_RADIUS.medium,
  },
  messageText: {
    flex: 1,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  section: {
    padding: SPACING.regular,
    borderRadius: BORDER_RADIUS.large,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.medium,
    fontWeight: '800',
    marginBottom: SPACING.medium,
  },
  label: {
    marginTop: SPACING.small,
    marginBottom: SPACING.small,
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterText: {
    fontSize: FONT_SIZE.caption,
  },
  inputContainer: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.small,
    paddingHorizontal: SPACING.medium,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: FONT_SIZE.body,
  },
  inputSuffix: {
    fontSize: FONT_SIZE.small,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 112,
    padding: SPACING.medium,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  errorText: {
    marginTop: SPACING.extraSmall,
    fontSize: FONT_SIZE.caption,
    fontWeight: '600',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.small,
  },
  categoryOption: {
    width: '48%',
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.small,
    paddingHorizontal: SPACING.medium,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  optionLabel: {
    flex: 1,
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: SPACING.small,
  },
  priorityOption: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  priorityText: {
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.small,
  },
  dateButton: {
    flex: 1,
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.small,
    paddingHorizontal: SPACING.medium,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  dateTextContainer: {
    flex: 1,
  },
  dateLabel: {
    fontSize: FONT_SIZE.caption,
    fontWeight: '600',
  },
  dateValue: {
    marginTop: 3,
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchTextContainer: {
    flex: 1,
    paddingRight: SPACING.medium,
  },
  supportingText: {
    marginTop: -SPACING.small,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  infoCard: {
    flexDirection: 'row',
    gap: SPACING.small,
    marginTop: SPACING.medium,
    padding: SPACING.medium,
    borderRadius: BORDER_RADIUS.medium,
  },
  infoText: {
    flex: 1,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.small,
    marginTop: SPACING.medium,
  },
  presetChip: {
    paddingHorizontal: SPACING.medium,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 999,
  },
  presetText: {
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
  },
  saveButton: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    borderRadius: BORDER_RADIUS.medium,
  },
  saveButtonText: {
    fontSize: FONT_SIZE.body,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.985 }],
  },
});