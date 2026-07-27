/**
 * ================================================================
 * SMART STUDY PLANNER
 * Initial Route Controller
 * ================================================================
 *
 * File location:
 * app/index.tsx
 *
 * Purpose:
 * This route does not display a normal screen.
 *
 * It checks whether onboarding was completed and redirects to:
 *
 * - /welcome when opening the app for the first time
 * - /(tabs) after onboarding has been completed
 */

import {
  Redirect,
} from 'expo-router';

import {
  useSettings,
} from '../src/context/SettingsContext';

/**
 * Initial application route.
 */
export default function InitialRoute() {
  const {
    settings,
    status,
  } = useSettings();

  /**
   * RootLayout normally waits for the first settings load.
   * This additional guard protects this route during development
   * refreshes.
   */
  if (status === 'loading') {
    return null;
  }

  /**
   * Redirect replaces the initial route instead of creating an
   * unnecessary visible screen.
   */
  if (
    settings.onboardingCompleted
  ) {
    return (
      <Redirect
        href="/(tabs)"
      />
    );
  }

  return (
    <Redirect
      href="/welcome"
    />
  );
}