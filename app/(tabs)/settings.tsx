/**
 * ================================================================
 * SMART STUDY PLANNER
 * Settings Screen
 * ================================================================
 *
 * File location:
 * app/(tabs)/settings.tsx
 */

import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, {
    useCallback,
    useMemo,
    useState,
} from 'react';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
    useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    BORDER_RADIUS,
    FONT_SIZE,
    FONT_WEIGHT,
    LAYOUT,
    REMINDER_OPTIONS,
    SHADOWS,
    SPACING,
    type ThemeColors,
} from '../../src/constants';
import { useSettings } from '../../src/context/SettingsContext';
import { useAppTheme } from '../../src/hooks/useAppTheme';
import {
    requestNotificationPermission,
} from '../../src/services/notificationService';
import type { ThemeMode } from '../../src/types';

interface SettingSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  colors: ThemeColors;
}

function SettingSection({
  title,
  description,
  children,
  colors,
}: SettingSectionProps) {
  return (
    <View style={styles.sectionWrapper}>
      <Text
        style={[
          styles.sectionTitle,
          { color: colors.text },
        ]}
      >
        {title}
      </Text>

      {description ? (
        <Text
          style={[
            styles.sectionDescription,
            { color: colors.textSecondary },
          ]}
        >
          {description}
        </Text>
      ) : null}

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

interface ToggleRowProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  colors: ThemeColors;
  isLast?: boolean;
}

function ToggleRow({
  icon,
  title,
  description,
  value,
  onValueChange,
  disabled = false,
  colors,
  isLast = false,
}: ToggleRowProps) {
  return (
    <View
      style={[
        styles.settingRow,
        !isLast && {
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: colors.primarySoft },
        ]}
      >
        <Ionicons
          name={icon}
          size={21}
          color={colors.primary}
        />
      </View>

      <View style={styles.rowTextArea}>
        <Text
          style={[
            styles.rowTitle,
            { color: colors.text },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.rowDescription,
            { color: colors.textSecondary },
          ]}
        >
          {description}
        </Text>
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{
          false: colors.disabled,
          true: colors.primary,
        }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.disabled}
      />
    </View>
  );
}

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}> = [
  {
    value: 'system',
    label: 'System',
    icon: 'phone-portrait-outline',
  },
  {
    value: 'light',
    label: 'Light',
    icon: 'sunny-outline',
  },
  {
    value: 'dark',
    label: 'Dark',
    icon: 'moon-outline',
  },
];

export default function SettingsScreen() {
  const { width } = useWindowDimensions();

  const {
    settings,
    status,
    isSaving,
    error,
    refreshSettings,
    setDisplayName,
    setThemeMode,
    setNotificationsEnabled,
    setLocationWeatherEnabled,
    setDefaultReminderMinutes,
    setWeekStartsOn,
    resetSettings,
    clearSettingsError,
  } = useSettings();

  const {
    colors,
    isDark,
    statusBarStyle,
  } = useAppTheme();

  const [nameInput, setNameInput] = useState(
    settings.displayName
  );
  const [isSavingName, setIsSavingName] = useState(false);
  const [isChangingNotifications, setIsChangingNotifications] =
    useState(false);

  const isCompact = width < 370;

  const reminderLabel = useMemo(() => {
    return (
      REMINDER_OPTIONS.find(
        (option) =>
          option.minutesBefore ===
          settings.defaultReminderMinutes
      )?.label ??
      `${settings.defaultReminderMinutes} minutes before`
    );
  }, [settings.defaultReminderMinutes]);

  const saveName = useCallback(async () => {
    const cleanedName = nameInput.trim();

    if (!cleanedName) {
      Alert.alert(
        'Name required',
        'Please enter the name you want to see on the dashboard.'
      );
      return;
    }

    if (cleanedName === settings.displayName) {
      return;
    }

    try {
      setIsSavingName(true);
      await setDisplayName(cleanedName);
    } catch {
      Alert.alert(
        'Could not save name',
        'Please try again.'
      );
    } finally {
      setIsSavingName(false);
    }
  }, [nameInput, setDisplayName, settings.displayName]);

  const changeTheme = useCallback(
    async (mode: ThemeMode) => {
      try {
        await setThemeMode(mode);
      } catch {
        Alert.alert(
          'Theme not saved',
          'Please try again.'
        );
      }
    },
    [setThemeMode]
  );

  const changeNotifications = useCallback(
    async (enabled: boolean) => {
      try {
        setIsChangingNotifications(true);

        if (enabled) {
          const permission =
            await requestNotificationPermission();

          if (!permission.granted) {
            Alert.alert(
              'Notifications are disabled',
              'Allow notifications in your device settings to receive task reminders.'
            );
            return;
          }
        }

        await setNotificationsEnabled(enabled);
      } catch {
        Alert.alert(
          'Notification setting not saved',
          'Please try again.'
        );
      } finally {
        setIsChangingNotifications(false);
      }
    },
    [setNotificationsEnabled]
  );

  const changeWeather = useCallback(
    async (enabled: boolean) => {
      try {
        await setLocationWeatherEnabled(enabled);
      } catch {
        Alert.alert(
          'Weather setting not saved',
          'Please try again.'
        );
      }
    },
    [setLocationWeatherEnabled]
  );

  const selectReminder = useCallback(() => {
    Alert.alert(
      'Default reminder',
      'Choose when new tasks should remind you.',
      [
        ...REMINDER_OPTIONS.map((option) => ({
          text: option.label,
          onPress: () => {
            void setDefaultReminderMinutes(
              option.minutesBefore
            );
          },
        })),
        {
          text: 'Cancel',
          style: 'cancel' as const,
        },
      ]
    );
  }, [setDefaultReminderMinutes]);

  const confirmReset = useCallback(() => {
    Alert.alert(
      'Reset all settings?',
      'Your task data will not be deleted. Only app preferences will return to their defaults.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                const restoredSettings =
                  await resetSettings();
                setNameInput(
                  restoredSettings.displayName
                );
              } catch {
                Alert.alert(
                  'Reset failed',
                  'Please try again.'
                );
              }
            })();
          },
        },
      ]
    );
  }, [resetSettings]);

  if (status === 'loading') {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          { backgroundColor: colors.background },
        ]}
        edges={['top']}
      >
        <StatusBar style={statusBarStyle} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />
          <Text
            style={[
              styles.loadingText,
              { color: colors.textSecondary },
            ]}
          >
            Loading settings…
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
      ]}
      edges={['top']}
    >
      <StatusBar style={statusBarStyle} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: isCompact
              ? 14
              : LAYOUT.screenHorizontalPadding,
          },
        ]}
      >
        <View style={styles.maximumWidthContainer}>
          <View style={styles.header}>
            <View style={styles.headerTextArea}>
              <Text
                style={[
                  styles.heading,
                  { color: colors.text },
                ]}
              >
                Settings
              </Text>
              <Text
                style={[
                  styles.headerDescription,
                  { color: colors.textSecondary },
                ]}
              >
                Personalize your planner experience.
              </Text>
            </View>

            {(isSaving || isSavingName) && (
              <View
                style={[
                  styles.savingBadge,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <ActivityIndicator
                  size="small"
                  color={colors.primary}
                />
                <Text
                  style={[
                    styles.savingText,
                    { color: colors.primary },
                  ]}
                >
                  Saving
                </Text>
              </View>
            )}
          </View>

          {error ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                },
              ]}
            >
              <Ionicons
                name="alert-circle-outline"
                size={22}
                color={colors.danger}
              />
              <View style={styles.errorTextArea}>
                <Text
                  style={[
                    styles.errorTitle,
                    { color: colors.danger },
                  ]}
                >
                  Settings problem
                </Text>
                <Text
                  style={[
                    styles.errorMessage,
                    { color: colors.textSecondary },
                  ]}
                >
                  {error.message}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={clearSettingsError}
                hitSlop={10}
              >
                <Ionicons
                  name="close"
                  size={21}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>
          ) : null}

          <SettingSection
            title="Profile"
            description="This name appears in your dashboard greeting."
            colors={colors}
          >
            <View style={styles.profileContent}>
              <View
                style={[
                  styles.profileIcon,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={24}
                  color={colors.primary}
                />
              </View>

              <View style={styles.nameInputArea}>
                <Text
                  style={[
                    styles.inputLabel,
                    { color: colors.textSecondary },
                  ]}
                >
                  Display name
                </Text>
                <TextInput
                  value={nameInput}
                  onChangeText={setNameInput}
                  onSubmitEditing={() => {
                    void saveName();
                  }}
                  placeholder="Student"
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="done"
                  maxLength={40}
                  style={[
                    styles.nameInput,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceSecondary,
                    },
                  ]}
                />
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save display name"
                disabled={isSavingName}
                onPress={() => {
                  void saveName();
                }}
                style={({ pressed }) => [
                  styles.saveButton,
                  { backgroundColor: colors.primary },
                  pressed && styles.pressed,
                  isSavingName && styles.disabled,
                ]}
              >
                {isSavingName ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.textOnPrimary}
                  />
                ) : (
                  <Ionicons
                    name="checkmark"
                    size={21}
                    color={colors.textOnPrimary}
                  />
                )}
              </Pressable>
            </View>
          </SettingSection>

          <SettingSection
            title="Appearance"
            description="Choose how Smart Study Planner looks."
            colors={colors}
          >
            <View style={styles.themeOptions}>
              {THEME_OPTIONS.map((option) => {
                const selected =
                  settings.themeMode === option.value;

                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      void changeTheme(option.value);
                    }}
                    style={({ pressed }) => [
                      styles.themeOption,
                      {
                        backgroundColor: selected
                          ? colors.primarySoft
                          : colors.surfaceSecondary,
                        borderColor: selected
                          ? colors.primary
                          : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name={option.icon}
                      size={23}
                      color={
                        selected
                          ? colors.primary
                          : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.themeOptionText,
                        {
                          color: selected
                            ? colors.primary
                            : colors.text,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={colors.primary}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.activeThemeText,
                { color: colors.textMuted },
              ]}
            >
              Currently displaying {isDark ? 'dark' : 'light'} mode.
            </Text>
          </SettingSection>

          <SettingSection
            title="Planner features"
            colors={colors}
          >
            <ToggleRow
              icon="notifications-outline"
              title="Task reminders"
              description="Receive local notifications before deadlines."
              value={settings.notificationsEnabled}
              onValueChange={(value) => {
                void changeNotifications(value);
              }}
              disabled={isChangingNotifications}
              colors={colors}
            />

            <ToggleRow
              icon="partly-sunny-outline"
              title="Location weather"
              description="Show local weather information on the dashboard."
              value={settings.locationWeatherEnabled}
              onValueChange={(value) => {
                void changeWeather(value);
              }}
              colors={colors}
              isLast
            />
          </SettingSection>

          <SettingSection
            title="Task defaults"
            description="These choices are used when you create a new task."
            colors={colors}
          >
            <Pressable
              accessibilityRole="button"
              onPress={selectReminder}
              style={({ pressed }) => [
                styles.navigationRow,
                {
                  borderBottomColor: colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.rowIcon,
                  { backgroundColor: colors.secondarySoft },
                ]}
              >
                <Ionicons
                  name="alarm-outline"
                  size={21}
                  color={colors.secondary}
                />
              </View>
              <View style={styles.rowTextArea}>
                <Text
                  style={[
                    styles.rowTitle,
                    { color: colors.text },
                  ]}
                >
                  Default reminder
                </Text>
                <Text
                  style={[
                    styles.rowDescription,
                    { color: colors.textSecondary },
                  ]}
                >
                  {reminderLabel}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.textMuted}
              />
            </Pressable>

            <View style={styles.weekStartArea}>
              <View style={styles.weekStartHeader}>
                <View
                  style={[
                    styles.rowIcon,
                    { backgroundColor: colors.infoSoft },
                  ]}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={21}
                    color={colors.info}
                  />
                </View>
                <View style={styles.rowTextArea}>
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: colors.text },
                    ]}
                  >
                    First day of week
                  </Text>
                  <Text
                    style={[
                      styles.rowDescription,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Used by the planner calendar.
                  </Text>
                </View>
              </View>

              <View style={styles.weekButtons}>
                {([
                  { value: 1 as const, label: 'Monday' },
                  { value: 0 as const, label: 'Sunday' },
                ]).map((option) => {
                  const selected =
                    settings.weekStartsOn === option.value;

                  return (
                    <Pressable
                      key={option.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        void setWeekStartsOn(option.value);
                      }}
                      style={({ pressed }) => [
                        styles.weekButton,
                        {
                          backgroundColor: selected
                            ? colors.primary
                            : colors.surfaceSecondary,
                          borderColor: selected
                            ? colors.primary
                            : colors.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.weekButtonText,
                          {
                            color: selected
                              ? colors.textOnPrimary
                              : colors.text,
                          },
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </SettingSection>

          <SettingSection
            title="Reset"
            description="Restore the original app preferences."
            colors={colors}
          >
            <Pressable
              accessibilityRole="button"
              onPress={confirmReset}
              style={({ pressed }) => [
                styles.resetButton,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="refresh-outline"
                size={21}
                color={colors.danger}
              />
              <View style={styles.resetTextArea}>
                <Text
                  style={[
                    styles.resetTitle,
                    { color: colors.danger },
                  ]}
                >
                  Reset settings
                </Text>
                <Text
                  style={[
                    styles.resetDescription,
                    { color: colors.textSecondary },
                  ]}
                >
                  Tasks remain safe and are not deleted.
                </Text>
              </View>
            </Pressable>
          </SettingSection>

          {status === 'error' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void refreshSettings();
              }}
              style={({ pressed }) => [
                styles.retryButton,
                {
                  borderColor: colors.primary,
                  backgroundColor: colors.primarySoft,
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="reload-outline"
                size={19}
                color={colors.primary}
              />
              <Text
                style={[
                  styles.retryButtonText,
                  { color: colors.primary },
                ]}
              >
                Reload settings
              </Text>
            </Pressable>
          ) : null}

          <Text
            style={[
              styles.versionText,
              { color: colors.textMuted },
            ]}
          >
            Smart Study Planner · Version 1.0.0
          </Text>

          <View style={styles.bottomSpacing} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: SPACING.regular,
  },
  maximumWidthContainer: {
    width: '100%',
    maxWidth: LAYOUT.maximumContentWidth,
    alignSelf: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.extraLarge,
  },
  loadingText: {
    marginTop: SPACING.medium,
    fontSize: FONT_SIZE.body,
  },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.large,
  },
  headerTextArea: {
    flex: 1,
    marginRight: SPACING.medium,
  },
  heading: {
    fontSize: FONT_SIZE.heading,
    fontWeight: FONT_WEIGHT.extraBold,
    letterSpacing: -0.8,
  },
  headerDescription: {
    marginTop: SPACING.extraSmall,
    fontSize: FONT_SIZE.body,
    lineHeight: 21,
  },
  savingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.pill,
    paddingHorizontal: SPACING.medium,
    paddingVertical: SPACING.small,
    gap: 7,
  },
  savingText: {
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semiBold,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.large,
    marginBottom: SPACING.large,
    padding: SPACING.medium,
    gap: SPACING.medium,
  },
  errorTextArea: {
    flex: 1,
  },
  errorTitle: {
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.bold,
  },
  errorMessage: {
    marginTop: 2,
    fontSize: FONT_SIZE.caption,
    lineHeight: 16,
  },
  sectionWrapper: {
    marginBottom: SPACING.extraLarge,
  },
  sectionTitle: {
    fontSize: FONT_SIZE.medium,
    fontWeight: FONT_WEIGHT.bold,
  },
  sectionDescription: {
    marginTop: SPACING.extraSmall,
    marginBottom: SPACING.medium,
    fontSize: FONT_SIZE.small,
    lineHeight: 19,
  },
  sectionCard: {
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.extraLarge,
    marginTop: SPACING.medium,
    ...SHADOWS.small,
  },
  profileContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: SPACING.regular,
    gap: SPACING.medium,
  },
  profileIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.large,
  },
  nameInputArea: {
    flex: 1,
  },
  inputLabel: {
    marginBottom: 6,
    fontSize: FONT_SIZE.caption,
    fontWeight: FONT_WEIGHT.semiBold,
  },
  nameInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
    paddingHorizontal: SPACING.medium,
    fontSize: FONT_SIZE.body,
  },
  saveButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.medium,
  },
  themeOptions: {
    flexDirection: 'row',
    padding: SPACING.medium,
    gap: SPACING.small,
  },
  themeOption: {
    flex: 1,
    minHeight: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.large,
    padding: SPACING.small,
    gap: 7,
  },
  themeOptionText: {
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semiBold,
  },
  activeThemeText: {
    paddingHorizontal: SPACING.regular,
    paddingBottom: SPACING.regular,
    fontSize: FONT_SIZE.caption,
    textAlign: 'center',
  },
  settingRow: {
    minHeight: 86,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.regular,
    paddingVertical: SPACING.medium,
  },
  rowIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.medium,
  },
  rowTextArea: {
    flex: 1,
    marginHorizontal: SPACING.medium,
  },
  rowTitle: {
    fontSize: FONT_SIZE.body,
    fontWeight: FONT_WEIGHT.semiBold,
  },
  rowDescription: {
    marginTop: 3,
    fontSize: FONT_SIZE.caption,
    lineHeight: 16,
  },
  navigationRow: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    padding: SPACING.regular,
  },
  weekStartArea: {
    padding: SPACING.regular,
  },
  weekStartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekButtons: {
    flexDirection: 'row',
    marginTop: SPACING.regular,
    gap: SPACING.small,
  },
  weekButton: {
    flex: 1,
    minHeight: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
    paddingHorizontal: SPACING.medium,
  },
  weekButtonText: {
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.semiBold,
  },
  resetButton: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.large,
    margin: SPACING.regular,
    padding: SPACING.regular,
  },
  resetTextArea: {
    flex: 1,
    marginLeft: SPACING.medium,
  },
  resetTitle: {
    fontSize: FONT_SIZE.body,
    fontWeight: FONT_WEIGHT.bold,
  },
  resetDescription: {
    marginTop: 3,
    fontSize: FONT_SIZE.caption,
    lineHeight: 16,
  },
  retryButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.medium,
    marginBottom: SPACING.large,
    gap: SPACING.small,
  },
  retryButtonText: {
    fontSize: FONT_SIZE.small,
    fontWeight: FONT_WEIGHT.bold,
  },
  versionText: {
    fontSize: FONT_SIZE.caption,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.55,
  },
  bottomSpacing: {
    height: 110,
  },
});