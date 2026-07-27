/**
 * ================================================================
 * SMART STUDY PLANNER
 * Application Theme Hook
 * ================================================================
 *
 * File location:
 * src/hooks/useAppTheme.ts
 *
 * Purpose:
 * This custom Hook converts the user's theme preference into the
 * active light or dark theme.
 *
 * Supported settings:
 * - system
 * - light
 * - dark
 *
 * Example usage:
 *
 * const {
 *   colors,
 *   isDark,
 * } = useAppTheme();
 *
 * return (
 *   <View
 *     style={{
 *       backgroundColor:
 *         colors.background,
 *     }}
 *   />
 * );
 */

import {
    useCallback,
    useMemo,
} from 'react';

import {
    useColorScheme,
} from 'react-native';

import {
    APP_THEMES,
    type ThemeColors,
} from '../constants';

import type {
    ThemeMode,
} from '../types';

import {
    useSettings,
} from '../context/SettingsContext';

/**
 * Actual theme currently being displayed.
 *
 * Unlike ThemeMode, this type does not include "system" because
 * system preference must eventually resolve to light or dark.
 */
export type ResolvedTheme =
  | 'light'
  | 'dark';

/**
 * Complete result returned by useAppTheme().
 */
export interface UseAppThemeResult {
  /**
   * User-selected setting.
   */
  themeMode: ThemeMode;

  /**
   * Final light or dark theme.
   */
  resolvedTheme: ResolvedTheme;

  /**
   * Active colour palette.
   */
  colors: ThemeColors;

  /**
   * True when the final theme is dark.
   */
  isDark: boolean;

  /**
   * Status-bar content style.
   */
  statusBarStyle:
    | 'light'
    | 'dark';

  /**
   * Changes the theme preference.
   */
  setThemeMode: (
    mode: ThemeMode
  ) => Promise<void>;

  /**
   * Quickly changes between light and dark.
   */
  toggleTheme: () => Promise<void>;
}

/**
 * Custom Hook for accessing the complete application theme.
 */
export function useAppTheme(): UseAppThemeResult {
  /**
   * Reads the device's current colour-scheme preference.
   *
   * It may return:
   * - light
   * - dark
   * - null
   */
  const systemColorScheme =
    useColorScheme();

  const {
    settings,
    setThemeMode:
      saveThemeMode,
  } = useSettings();

  /**
   * Converts "system" into an actual light or dark theme.
   */
  const resolvedTheme =
    useMemo<ResolvedTheme>(() => {
      if (
        settings.themeMode ===
        'light'
      ) {
        return 'light';
      }

      if (
        settings.themeMode ===
        'dark'
      ) {
        return 'dark';
      }

      /**
       * Light mode is the safe fallback when the device does not
       * provide a colour-scheme preference.
       */
      return systemColorScheme ===
        'dark'
        ? 'dark'
        : 'light';
    }, [
      settings.themeMode,
      systemColorScheme,
    ]);

  /**
   * Selects the matching permanent colour palette.
   */
  const colors =
    useMemo<ThemeColors>(
      () =>
        APP_THEMES[
          resolvedTheme
        ],
      [resolvedTheme]
    );

  /**
   * Saves a direct light, dark or system preference.
   */
  const setThemeMode =
    useCallback(
      async (
        mode: ThemeMode
      ): Promise<void> => {
        await saveThemeMode(mode);
      },
      [saveThemeMode]
    );

  /**
   * Changes the currently displayed theme.
   *
   * When the setting is "system", pressing the toggle changes it into
   * a direct light or dark preference.
   */
  const toggleTheme =
    useCallback(async (): Promise<void> => {
      const nextMode: ThemeMode =
        resolvedTheme === 'dark'
          ? 'light'
          : 'dark';

      await saveThemeMode(
        nextMode
      );
    }, [
      resolvedTheme,
      saveThemeMode,
    ]);

  return {
    themeMode:
      settings.themeMode,

    resolvedTheme,

    colors,

    isDark:
      resolvedTheme === 'dark',

    statusBarStyle:
      colors.statusBarStyle,

    setThemeMode,

    toggleTheme,
  };
}