/**
 * ================================================================
 * SMART STUDY PLANNER
 * Combined Application Providers
 * ================================================================
 *
 * File location:
 * src/context/AppProviders.tsx
 *
 * Purpose:
 * This component combines all global Context providers.
 *
 * Instead of adding many providers directly inside the Expo Router
 * root layout, the root layout will use only:
 *
 * <AppProviders>
 *   <Stack />
 * </AppProviders>
 *
 * More providers can be added here later without making the root
 * navigation file difficult to read.
 */

import type {
    ReactNode,
} from 'react';

import {
    SettingsProvider,
} from './SettingsContext';

import {
    TaskProvider,
} from './TaskContext';

/**
 * Props accepted by AppProviders.
 */
export interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Combines all global providers.
 */
export function AppProviders({
  children,
}: AppProvidersProps) {
  return (
    /**
     * SettingsProvider must be first because TaskProvider reads the
     * notification preference through useSettings().
     */
    <SettingsProvider>
      <TaskProvider>
        {children}
      </TaskProvider>
    </SettingsProvider>
  );
}