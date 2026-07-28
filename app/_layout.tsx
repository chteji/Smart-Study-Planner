/**
 * ================================================================
 * SMART STUDY PLANNER
 * Expo Router Root Layout
 * ================================================================
 *
 * File location:
 * app/_layout.tsx
 *
 * Purpose:
 * This is the main entry point for the application's navigation.
 *
 * It is responsible for:
 * 1. Connecting all React Context providers.
 * 2. Waiting for tasks and settings to load.
 * 3. Controlling the native splash screen.
 * 4. Applying light and dark navigation themes.
 * 5. Configuring notifications.
 * 6. Opening the correct task when a notification is tapped.
 * 7. Creating the root Stack navigator.
 */

import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
  type Theme,
} from '@react-navigation/native';

import * as Notifications from 'expo-notifications';

import {
  Stack,
  useRootNavigationState,
  useRouter,
  type Href,
} from 'expo-router';

import * as SplashScreen from 'expo-splash-screen';

import { StatusBar } from 'expo-status-bar';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  SafeAreaProvider,
} from 'react-native-safe-area-context';

import {
  AppProviders,
} from '../src/context/AppProviders';

import {
  useSettings,
} from '../src/context/SettingsContext';

import {
  useTasks,
} from '../src/context/TaskContext';

import {
  useAppTheme,
} from '../src/hooks/useAppTheme';

import { LinearGradient } from "expo-linear-gradient";


import {
  addTaskNotificationResponseListener,
  clearNotificationBadge,
  configureNotificationChannel,
  getTaskDataFromNotificationResponse,
} from '../src/services/notificationService';

/**
 * Keep the native splash screen visible while application settings
 * and tasks are loading from AsyncStorage.
 *
 * The catch prevents development reloads from producing an
 * unhandled Promise warning.
 */
void SplashScreen.preventAutoHideAsync().catch(
  (error: unknown) => {
    console.warn(
      '[Startup] The splash screen could not be held.',
      error
    );
  }
);

/**
 * RootNavigator must be inside AppProviders because it uses:
 * - useSettings()
 * - useTasks()
 * - useAppTheme()
 */
function RootNavigator() {
  const router = useRouter();

  /**
   * Indicates whether Expo Router's navigation container is ready.
   */
  const navigationState =
    useRootNavigationState();

  const {
    status: settingsStatus,
  } = useSettings();

  const {
    status: taskStatus,
  } = useTasks();

  const {
    colors,
    isDark,
    statusBarStyle,
  } = useAppTheme();

  /**
   * Once the first startup load finishes, the application remains
   * mounted even when tasks are refreshed later.
   *
   * Without this separate state, calling refreshTasks() could
   * temporarily remove the complete navigation interface.
   */
  const [
    initialLoadCompleted,
    setInitialLoadCompleted,
  ] = useState(false);

  /**
   * Stores the identifier of the most recently handled notification.
   *
   * This prevents one notification tap from navigating twice.
   */
  const handledNotificationIdRef =
    useRef<string | null>(null);

  /**
   * Both Context providers must finish their first loading operation.
   *
   * An error also counts as completed because the Context providers
   * already supply safe fallback values.
   */
  useEffect(() => {
    if (initialLoadCompleted) {
      return;
    }

    const settingsFinished =
      settingsStatus !== 'loading';

    const tasksFinished =
      taskStatus !== 'loading';

    if (
      settingsFinished &&
      tasksFinished
    ) {
      setInitialLoadCompleted(true);
    }
  }, [
    initialLoadCompleted,
    settingsStatus,
    taskStatus,
  ]);

  /**
   * Hide the native splash screen only after the initial Context data
   * has finished loading.
   */
  useEffect(() => {
    if (!initialLoadCompleted) {
      return;
    }

    void SplashScreen.hideAsync().catch(
      (error: unknown) => {
        console.warn(
          '[Startup] The splash screen could not be hidden.',
          error
        );
      }
    );
  }, [initialLoadCompleted]);

  /**
   * Configure the Android notification channel and clear an old app
   * badge when the application starts.
   */
  useEffect(() => {
    const prepareNotifications =
      async (): Promise<void> => {
        try {
          await configureNotificationChannel();
          await clearNotificationBadge();
        } catch (error) {
          /**
           * Notification setup failure must not prevent the main
           * application from opening.
           */
          console.warn(
            '[Notifications] Startup configuration failed.',
            error
          );
        }
      };

    void prepareNotifications();
  }, []);

  /**
   * Handles a notification interaction.
   *
   * Task reminder notifications contain a validated route such as:
   *
   * /task/task-abc123
   */
  const handleNotificationResponse =
    useCallback(
      (
        response:
          Notifications.NotificationResponse
      ): void => {
        /**
         * Navigation cannot occur until Expo Router is ready.
         */
        if (!navigationState?.key) {
          return;
        }

        const notificationIdentifier =
          response.notification.request.identifier;

        /**
         * Prevent duplicate navigation.
         */
        if (
          handledNotificationIdRef.current ===
          notificationIdentifier
        ) {
          return;
        }

        const taskData =
          getTaskDataFromNotificationResponse(
            response
          );

        if (!taskData) {
          return;
        }

        handledNotificationIdRef.current =
          notificationIdentifier;

        router.push(
          taskData.url as Href
        );

        /**
         * Clear the stored response so it is not handled again after
         * a later development reload.
         */
        void Notifications.clearLastNotificationResponseAsync().catch(
          (error: unknown) => {
            console.warn(
              '[Notifications] The last response could not be cleared.',
              error
            );
          }
        );
      },
      [
        navigationState?.key,
        router,
      ]
    );

  /**
   * Handle both notification situations:
   *
   * 1. The app was already running when the notification was tapped.
   * 2. The notification launched the app from a closed state.
   */
  useEffect(() => {
    if (
      !initialLoadCompleted ||
      !navigationState?.key
    ) {
      return;
    }

    let effectIsActive = true;

    /**
     * Check whether a notification launched the application.
     */
    const handleInitialNotification =
      async (): Promise<void> => {
        try {
          const previousResponse =
            await Notifications.getLastNotificationResponseAsync();

          if (
            effectIsActive &&
            previousResponse
          ) {
            handleNotificationResponse(
              previousResponse
            );
          }
        } catch (error) {
          console.warn(
            '[Notifications] The initial response could not be read.',
            error
          );
        }
      };

    void handleInitialNotification();

    /**
     * Listen for notification taps while the app is open or running
     * in the background.
     */
    const subscription =
      addTaskNotificationResponseListener(
        (
          _taskData,
          response
        ) => {
          handleNotificationResponse(
            response
          );
        }
      );

    return () => {
      effectIsActive = false;
      subscription?.remove();
    };
  }, [
    handleNotificationResponse,
    initialLoadCompleted,
    navigationState?.key,
  ]);

  /**
   * Create a React Navigation theme using the active application
   * colours.
   */
  const navigationTheme =
    useMemo<Theme>(() => {
      const baseTheme =
        isDark
          ? DarkTheme
          : DefaultTheme;

      return {
        ...baseTheme,

        colors: {
          ...baseTheme.colors,

          primary:
            colors.primary,

          background:
            colors.background,

          card:
            colors.surface,

          text:
            colors.text,

          border:
            colors.border,

          notification:
            colors.danger,
        },
      };
    }, [
      colors,
      isDark,
    ]);

  /**
   * Keep the native splash visible during only the first load.
   */
  if (!initialLoadCompleted) {
    return null;
  }

  return (
  <ThemeProvider value={navigationTheme}>
    <LinearGradient
      colors={
        isDark
          ? ["#0F172A", "#1E293B", "#312E81"]
          : ["#2563EB", "#7C3AED", "#06B6D4"]
      }
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <StatusBar
        style={statusBarStyle}
        backgroundColor="transparent"
      />

      <Stack
        screenOptions={{
          headerShown: false,

          contentStyle: {
            backgroundColor: "transparent",
          },

          animation: "slide_from_right",
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            animation: "none",
          }}
        />

        <Stack.Screen
          name="welcome"
          options={{
            animation: "fade",
            gestureEnabled: false,
          }}
        />

        <Stack.Screen
          name="(tabs)"
          options={{
            animation: "fade",
            gestureEnabled: false,
          }}
        />
      </Stack>
    </LinearGradient>
  </ThemeProvider>
);
}

/**
 * The exported RootLayout connects providers to Expo Router.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProviders>
        <RootNavigator />
      </AppProviders>
    </SafeAreaProvider>
  );
}