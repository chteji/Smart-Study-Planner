/**
 * ================================================================
 * SMART STUDY PLANNER
 * Add Task Screen
 * ================================================================
 *
 * File location:
 * app/task/new.tsx
 */

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
    type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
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
} from '../../src/constants';
import { useSettings } from '../../src/context/SettingsContext';
import { useTasks } from '../../src/context/TaskContext';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import type {
    TaskCategory,
    TaskFormValues,
    TaskPriority,
} from '../../src/types';
import {
    calculateReminderDate,
    createDefaultDueDate,
    formatTaskDate,
    formatTaskTime,
    hasTaskFormErrors,
    validateTaskForm,
    type TaskFormErrors,
} from '../../src/utils/taskUtils';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

type PickerTarget =
  | 'dueDate'
  | 'dueTime'
  | 'reminderDate'
  | 'reminderTime'
  | null;

const DURATION_PRESETS = [30, 45, 60, 90, 120] as const;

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

/**
 * Builds the initial deadline from the date selected on the Calendar
 * screen. The time still uses the normal default task time.
 */
function createInitialDueDate(
  dateParam: string | string[] | undefined
): Date {
  const defaultDueDate = createDefaultDueDate();
  const dateKey = Array.isArray(dateParam)
    ? dateParam[0]
    : dateParam;

  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return defaultDueDate;
  }

  const [year, month, day] = dateKey.split('-').map(Number);
  const selectedDate = new Date(
    year,
    month - 1,
    day,
    defaultDueDate.getHours(),
    defaultDueDate.getMinutes(),
    0,
    0
  );

  const isValidSelectedDate =
    selectedDate.getFullYear() === year &&
    selectedDate.getMonth() === month - 1 &&
    selectedDate.getDate() === day;

  return isValidSelectedDate ? selectedDate : defaultDueDate;
}

export default function AddTaskScreen() {
  const { date } = useLocalSearchParams<{
    date?: string | string[];
  }>();
  const { colors, isDark, statusBarStyle } = useAppTheme();
  const { settings } = useSettings();
  const { createTask, isSaving, error, clearTaskError } = useTasks();

  const initialDueDate = useMemo(
    () => createInitialDueDate(date),
    [date]
  );

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseName, setCourseName] = useState('');
  const [category, setCategory] =
    useState<TaskCategory>('assignment');
  const [priority, setPriority] =
    useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [reminderEnabled, setReminderEnabled] = useState(
    settings.notificationsEnabled
  );
  const [reminderAt, setReminderAt] = useState<Date>(() =>
    calculateReminderDate(
      initialDueDate,
      settings.defaultReminderMinutes
    )
  );
  const [estimatedMinutesText, setEstimatedMinutesText] =
    useState('60');
  const [pickerTarget, setPickerTarget] =
    useState<PickerTarget>(null);
  const [formErrors, setFormErrors] =
    useState<TaskFormErrors>({});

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
    setPickerTarget(null);

    if (event.type === 'dismissed' || !selected) {
      return;
    }

    const nextDueDate =
      pickerTarget === 'dueTime'
        ? mergeTimePart(dueDate, selected)
        : mergeDatePart(dueDate, selected);

    setDueDate(nextDueDate);
    clearFieldError('dueDate');

    if (reminderEnabled) {
      const suggestedReminder = calculateReminderDate(
        nextDueDate,
        settings.defaultReminderMinutes
      );

      setReminderAt(
        suggestedReminder.getTime() > Date.now()
          ? suggestedReminder
          : new Date(Date.now() + 5 * 60 * 1000)
      );
      clearFieldError('reminderAt');
    }
  }

  function handleReminderChange(
    event: DateTimePickerEvent,
    selected?: Date
  ): void {
    setPickerTarget(null);

    if (event.type === 'dismissed' || !selected) {
      return;
    }

    const nextReminder =
      pickerTarget === 'reminderTime'
        ? mergeTimePart(reminderAt, selected)
        : mergeDatePart(reminderAt, selected);

    setReminderAt(nextReminder);
    clearFieldError('reminderAt');
  }

  function handleReminderToggle(enabled: boolean): void {
    setReminderEnabled(enabled);
    clearFieldError('reminderAt');

    if (enabled) {
      const suggestedReminder = calculateReminderDate(
        dueDate,
        settings.defaultReminderMinutes
      );

      setReminderAt(
        suggestedReminder.getTime() > Date.now()
          ? suggestedReminder
          : new Date(Date.now() + 5 * 60 * 1000)
      );
    }
  }

  async function handleSave(): Promise<void> {
    clearTaskError();

    const validationErrors = validateTaskForm(formValues);
    setFormErrors(validationErrors);

    if (hasTaskFormErrors(validationErrors)) {
      Alert.alert(
        'Check task details',
        'Please correct the highlighted fields before saving.'
      );
      return;
    }

    try {
      await createTask(formValues);
      router.back();
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : 'The task could not be created.';

      Alert.alert('Unable to create task', message);
    }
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
            <Text style={[styles.headerTitle, { color: colors.text }]}>Add Task</Text>
            <Text
              style={[styles.headerSubtitle, { color: colors.textSecondary }]}
            >
              Plan your next study activity
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save task"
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
              <Ionicons
                name="checkmark"
                size={22}
                color={colors.textOnPrimary}
              />
            )}
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {error ? (
            <View
              style={[
                styles.messageCard,
                { backgroundColor: colors.dangerSoft },
              ]}
            >
              <Ionicons
                name="alert-circle-outline"
                size={20}
                color={colors.danger}
              />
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
                placeholder="Example: Finish mobile development report"
                placeholderTextColor={colors.textMuted}
                maxLength={TASK_LIMITS.maximumTitleLength}
                returnKeyType="next"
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
              placeholder="Add notes, requirements or study goals"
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
                placeholder="Example: Advanced Mobile Development"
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
                const backgroundColor = selected
                  ? isDark
                    ? option.darkBackground
                    : option.lightBackground
                  : colors.surfaceSecondary;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setCategory(option.value)}
                    style={({ pressed }) => [
                      styles.categoryOption,
                      {
                        backgroundColor,
                        borderColor: selected ? option.color : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.optionIcon,
                        {
                          backgroundColor: selected
                            ? option.color
                            : colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Ionicons
                        name={option.icon as IoniconName}
                        size={20}
                        color={selected ? '#FFFFFF' : option.color}
                      />
                    </View>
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
                    <View
                      style={[styles.priorityDot, { backgroundColor: option.color }]}
                    />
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
                  Receive a local notification before the deadline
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
                  Notifications are disabled in Settings. The reminder time will be saved, but no alert will appear until notifications are enabled.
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
                <Ionicons name="add-circle-outline" size={22} color={colors.textOnPrimary} />
                <Text style={[styles.saveButtonText, { color: colors.textOnPrimary }]}> 
                  Create task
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
            minimumDate={pickerMode === 'date' ? new Date() : undefined}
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
    fontSize: FONT_SIZE.small,
    fontWeight: '700',
    marginBottom: SPACING.small,
    marginTop: SPACING.small,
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
    lineHeight: 21,
  },
  errorText: {
    marginTop: SPACING.extraSmall,
    fontSize: FONT_SIZE.small,
    fontWeight: '600',
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.small,
  },
  categoryOption: {
    width: '48%',
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.medium,
    gap: SPACING.small,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: BORDER_RADIUS.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLabel: {
    flexShrink: 1,
    fontSize: FONT_SIZE.small,
    fontWeight: '800',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: SPACING.small,
  },
  priorityOption: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    paddingHorizontal: SPACING.small,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
  },
  priorityDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  priorityText: {
    fontSize: FONT_SIZE.small,
    fontWeight: '800',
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
    padding: SPACING.medium,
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
    marginTop: 2,
    fontSize: FONT_SIZE.small,
    fontWeight: '800',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.regular,
  },
  switchTextContainer: {
    flex: 1,
  },
  supportingText: {
    marginTop: -SPACING.small,
    marginBottom: SPACING.medium,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.small,
    padding: SPACING.medium,
    marginBottom: SPACING.medium,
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
    minWidth: 54,
    alignItems: 'center',
    paddingHorizontal: SPACING.medium,
    paddingVertical: SPACING.small,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.pill,
  },
  presetText: {
    fontSize: FONT_SIZE.small,
    fontWeight: '800',
  },
  saveButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.small,
    borderRadius: BORDER_RADIUS.large,
  },
  saveButtonText: {
    fontSize: FONT_SIZE.medium,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
  },
});