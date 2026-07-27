/**
 * ================================================================
 * SMART STUDY PLANNER
 * Settings Context and Custom Hook
 * ================================================================
 *
 * File location:
 * src/context/SettingsContext.tsx
 *
 * Purpose:
 * This file manages application settings globally.
 *
 * It demonstrates:
 * - React Context
 * - Custom Hooks
 * - useState
 * - useEffect
 * - useCallback
 * - useMemo
 * - TypeScript
 * - AsyncStorage persistence
 * - Loading and error states
 *
 * Any screen can access settings by calling:
 *
 * const { settings } = useSettings();
 */

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';

import {
    DEFAULT_SETTINGS,
} from '../constants';

import {
    loadSettings,
    saveSettings,
} from '../services/storageService';

import type {
    AppError,
    AppSettings,
    AsyncStatus,
    ThemeMode,
} from '../types';

/**
 * Settings can be updated using either:
 *
 * 1. A normal partial object:
 *
 * updateSettings({
 *   themeMode: 'dark',
 * });
 *
 * 2. A function that receives the current settings:
 *
 * updateSettings((currentSettings) => ({
 *   notificationsEnabled:
 *     !currentSettings.notificationsEnabled,
 * }));
 */
export type SettingsUpdater =
  | Partial<AppSettings>
  | ((
      currentSettings: AppSettings
    ) => Partial<AppSettings>);

/**
 * Complete value supplied by SettingsContext.
 */
export interface SettingsContextValue {
  /**
   * Current application settings.
   */
  settings: AppSettings;

  /**
   * Current loading status.
   */
  status: AsyncStatus;

  /**
   * True after settings have successfully loaded.
   */
  isReady: boolean;

  /**
   * True while settings are being written to AsyncStorage.
   */
  isSaving: boolean;

  /**
   * Current settings-related error.
   */
  error: AppError | null;

  /**
   * Reloads settings from AsyncStorage.
   */
  refreshSettings: () => Promise<void>;

  /**
   * Updates one or more settings and saves them.
   */
  updateSettings: (
    updater: SettingsUpdater
  ) => Promise<AppSettings>;

  /**
   * Updates the student's display name.
   */
  setDisplayName: (
    displayName: string
  ) => Promise<AppSettings>;

  /**
   * Updates the theme preference.
   */
  setThemeMode: (
    themeMode: ThemeMode
  ) => Promise<AppSettings>;

  /**
   * Enables or disables local notifications.
   */
  setNotificationsEnabled: (
    enabled: boolean
  ) => Promise<AppSettings>;

  /**
   * Enables or disables location weather.
   */
  setLocationWeatherEnabled: (
    enabled: boolean
  ) => Promise<AppSettings>;

  /**
   * Updates the default reminder duration.
   */
  setDefaultReminderMinutes: (
    minutes: number
  ) => Promise<AppSettings>;

  /**
   * Updates the first day of the week.
   */
  setWeekStartsOn: (
    day: 0 | 1
  ) => Promise<AppSettings>;

  /**
   * Marks onboarding as completed.
   */
  completeOnboarding: (
    displayName?: string
  ) => Promise<AppSettings>;

  /**
   * Restores the original application settings.
   */
  resetSettings: () => Promise<AppSettings>;

  /**
   * Removes the current error from the interface.
   */
  clearSettingsError: () => void;
}

/**
 * Context begins as undefined.
 *
 * This allows useSettings() to detect when it is accidentally called
 * outside SettingsProvider.
 */
const SettingsContext =
  createContext<SettingsContextValue | undefined>(
    undefined
  );

/**
 * Props accepted by SettingsProvider.
 */
export interface SettingsProviderProps {
  children: ReactNode;
}

/**
 * Converts an unknown error into a user-friendly AppError.
 */
const createSettingsError = (
  error: unknown,
  code: string,
  fallbackMessage: string
): AppError => {
  return {
    code,

    message:
      error instanceof Error &&
      error.message.trim().length > 0
        ? error.message
        : fallbackMessage,
  };
};

/**
 * Provides settings state to the complete application.
 */
export function SettingsProvider({
  children,
}: SettingsProviderProps) {
  /**
   * Safe defaults are available immediately while AsyncStorage loads.
   */
  const [settings, setSettings] =
    useState<AppSettings>({
      ...DEFAULT_SETTINGS,
    });

  /**
   * Initial loading status.
   */
  const [status, setStatus] =
    useState<AsyncStatus>('loading');

  /**
   * Separate saving state prevents the full application from showing
   * the startup loader during small settings changes.
   */
  const [isSaving, setIsSaving] =
    useState(false);

  /**
   * Friendly error available to Settings screens.
   */
  const [error, setError] =
    useState<AppError | null>(null);

  /**
   * The reference stores the most recent settings without waiting for
   * the next React render.
   *
   * This prevents two quick settings updates from using old data.
   */
  const settingsRef =
    useRef<AppSettings>({
      ...DEFAULT_SETTINGS,
    });

  /**
   * Prevents state updates after the Provider has unmounted.
   */
  const isMountedRef = useRef(true);

  /**
   * Loads application settings from AsyncStorage.
   */
  const refreshSettings =
    useCallback(async (): Promise<void> => {
      setStatus('loading');
      setError(null);

      try {
        const storedSettings =
          await loadSettings();

        if (!isMountedRef.current) {
          return;
        }

        settingsRef.current =
          storedSettings;

        setSettings(storedSettings);
        setStatus('success');
      } catch (loadError) {
        if (!isMountedRef.current) {
          return;
        }

        /**
         * Safe defaults remain usable even when storage fails.
         */
        const fallbackSettings = {
          ...DEFAULT_SETTINGS,
        };

        settingsRef.current =
          fallbackSettings;

        setSettings(fallbackSettings);

        setError(
          createSettingsError(
            loadError,
            'SETTINGS_LOAD_FAILED',
            'Application settings could not be loaded.'
          )
        );

        setStatus('error');
      }
    }, []);

  /**
   * Loads settings once when the Provider starts.
   */
  useEffect(() => {
    isMountedRef.current = true;

    void refreshSettings();

    return () => {
      isMountedRef.current = false;
    };
  }, [refreshSettings]);

  /**
   * Updates and persists settings.
   *
   * The UI is updated optimistically for an immediate response.
   * If AsyncStorage fails, the previous settings are restored.
   */
  const updateSettings =
    useCallback(
      async (
        updater: SettingsUpdater
      ): Promise<AppSettings> => {
        const previousSettings =
          settingsRef.current;

        const partialUpdate =
          typeof updater === 'function'
            ? updater(previousSettings)
            : updater;

        const nextSettings: AppSettings = {
          ...previousSettings,
          ...partialUpdate,
        };

        /**
         * Update the interface immediately.
         */
        settingsRef.current =
          nextSettings;

        if (isMountedRef.current) {
          setSettings(nextSettings);
          setIsSaving(true);
          setError(null);
        }

        try {
          await saveSettings(nextSettings);

          if (isMountedRef.current) {
            setStatus('success');
          }

          return nextSettings;
        } catch (saveError) {
          /**
           * Restore the previous settings when saving fails.
           */
          settingsRef.current =
            previousSettings;

          if (isMountedRef.current) {
            setSettings(previousSettings);

            setError(
              createSettingsError(
                saveError,
                'SETTINGS_SAVE_FAILED',
                'Application settings could not be saved.'
              )
            );
          }

          throw saveError;
        } finally {
          if (isMountedRef.current) {
            setIsSaving(false);
          }
        }
      },
      []
    );

  /**
   * Updates the student's dashboard name.
   */
  const setDisplayName =
    useCallback(
      async (
        displayName: string
      ): Promise<AppSettings> => {
        const cleanedName =
          displayName.trim();

        return updateSettings({
          displayName:
            cleanedName ||
            DEFAULT_SETTINGS.displayName,
        });
      },
      [updateSettings]
    );

  /**
   * Updates the light, dark or system theme.
   */
  const setThemeMode =
    useCallback(
      async (
        themeMode: ThemeMode
      ): Promise<AppSettings> => {
        return updateSettings({
          themeMode,
        });
      },
      [updateSettings]
    );

  /**
   * Updates the notification preference.
   */
  const setNotificationsEnabled =
    useCallback(
      async (
        enabled: boolean
      ): Promise<AppSettings> => {
        return updateSettings({
          notificationsEnabled: enabled,
        });
      },
      [updateSettings]
    );

  /**
   * Updates the location-weather preference.
   */
  const setLocationWeatherEnabled =
    useCallback(
      async (
        enabled: boolean
      ): Promise<AppSettings> => {
        return updateSettings({
          locationWeatherEnabled: enabled,
        });
      },
      [updateSettings]
    );

  /**
   * Updates the default reminder duration.
   */
  const setDefaultReminderMinutes =
    useCallback(
      async (
        minutes: number
      ): Promise<AppSettings> => {
        const safeMinutes =
          Number.isFinite(minutes)
            ? Math.max(
                0,
                Math.round(minutes)
              )
            : DEFAULT_SETTINGS.defaultReminderMinutes;

        return updateSettings({
          defaultReminderMinutes:
            safeMinutes,
        });
      },
      [updateSettings]
    );

  /**
   * Updates whether Sunday or Monday begins the calendar week.
   */
  const setWeekStartsOn =
    useCallback(
      async (
        day: 0 | 1
      ): Promise<AppSettings> => {
        return updateSettings({
          weekStartsOn: day,
        });
      },
      [updateSettings]
    );

  /**
   * Completes onboarding and optionally saves the entered name.
   */
  const completeOnboarding =
    useCallback(
      async (
        displayName?: string
      ): Promise<AppSettings> => {
        const cleanedName =
          displayName?.trim();

        return updateSettings({
          onboardingCompleted: true,

          ...(cleanedName
            ? {
                displayName:
                  cleanedName,
              }
            : {}),
        });
      },
      [updateSettings]
    );

  /**
   * Restores all original settings.
   */
  const resetSettings =
    useCallback(
      async (): Promise<AppSettings> => {
        return updateSettings({
          ...DEFAULT_SETTINGS,
        });
      },
      [updateSettings]
    );

  /**
   * Allows a screen to dismiss an error message.
   */
  const clearSettingsError =
    useCallback((): void => {
      setError(null);
    }, []);

  /**
   * Memoizing the Context value prevents unnecessary re-renders when
   * none of its values have changed.
   */
  const contextValue =
    useMemo<SettingsContextValue>(
      () => ({
        settings,
        status,
        isReady:
          status === 'success',
        isSaving,
        error,
        refreshSettings,
        updateSettings,
        setDisplayName,
        setThemeMode,
        setNotificationsEnabled,
        setLocationWeatherEnabled,
        setDefaultReminderMinutes,
        setWeekStartsOn,
        completeOnboarding,
        resetSettings,
        clearSettingsError,
      }),
      [
        settings,
        status,
        isSaving,
        error,
        refreshSettings,
        updateSettings,
        setDisplayName,
        setThemeMode,
        setNotificationsEnabled,
        setLocationWeatherEnabled,
        setDefaultReminderMinutes,
        setWeekStartsOn,
        completeOnboarding,
        resetSettings,
        clearSettingsError,
      ]
    );

  return (
    <SettingsContext.Provider
      value={contextValue}
    >
      {children}
    </SettingsContext.Provider>
  );
}

/**
 * Custom Hook used by screens and components.
 *
 * It also protects developers from using the Context outside its
 * Provider.
 */
export function useSettings(): SettingsContextValue {
  const context =
    useContext(SettingsContext);

  if (!context) {
    throw new Error(
      'useSettings must be used inside SettingsProvider.'
    );
  }

  return context;
}