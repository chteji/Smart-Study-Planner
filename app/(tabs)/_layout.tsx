/**
 * ================================================================
 * SMART STUDY PLANNER
 * Bottom Tab Navigator
 * ================================================================
 *
 * File location:
 * app/(tabs)/_layout.tsx
 *
 * Purpose:
 * Registers the Dashboard, Tasks, Calendar and Settings routes and
 * provides a colourful animated bottom navigation bar.
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Tabs } from 'expo-router';
import { useMemo, type ComponentProps } from 'react';
import {
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '../../src/hooks/useAppTheme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabIconProps {
  focused: boolean;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
  activeColor: string;
  inactiveColor: string;
  activeBackground: string;
}

function TabIcon({
  focused,
  activeIcon,
  inactiveIcon,
  activeColor,
  inactiveColor,
  activeBackground,
}: TabIconProps) {
  return (
    <View
      style={[
        styles.iconContainer,
        focused && {
          backgroundColor: activeBackground,
          transform: [{ scale: 1.06 }],
        },
      ]}
    >
      <Ionicons
        name={focused ? activeIcon : inactiveIcon}
        size={focused ? 23 : 22}
        color={focused ? activeColor : inactiveColor}
      />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  const {
    colors,
    isDark,
  } = useAppTheme();

  const gradientColors = useMemo(
    () =>
      isDark
        ? ([colors.surfaceElevated, colors.tabBar] as const)
        : ([colors.surface, '#F1F0FF'] as const),
    [
      colors.surface,
      colors.surfaceElevated,
      colors.tabBar,
      isDark,
    ]
  );

  const tabBarHeight =
    66 + Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: {
          backgroundColor: colors.background,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 1,
          marginBottom:
            Platform.OS === 'android' ? 6 : 1,
        },
        tabBarItemStyle: {
          paddingTop: 7,
        },
        tabBarStyle: {
          position: 'absolute',
          height: tabBarHeight,
          paddingBottom: Math.max(insets.bottom, 8),
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          elevation: 18,
          shadowColor: '#000000',
          shadowOffset: {
            width: 0,
            height: -5,
          },
          shadowOpacity: isDark ? 0.34 : 0.12,
          shadowRadius: 14,
          overflow: 'hidden',
        },
        tabBarBackground: () => (
          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarAccessibilityLabel: 'Dashboard',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeIcon="home"
              inactiveIcon="home-outline"
              activeColor={colors.primary}
              inactiveColor={colors.tabBarInactive}
              activeBackground={colors.primarySoft}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarAccessibilityLabel: 'Study tasks',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeIcon="checkbox"
              inactiveIcon="checkbox-outline"
              activeColor={colors.secondary}
              inactiveColor={colors.tabBarInactive}
              activeBackground={colors.secondarySoft}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarAccessibilityLabel: 'Study calendar',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeIcon="calendar"
              inactiveIcon="calendar-outline"
              activeColor={colors.info}
              inactiveColor={colors.tabBarInactive}
              activeBackground={colors.infoSoft}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarAccessibilityLabel: 'Application settings',
          tabBarIcon: ({ focused }) => (
            <TabIcon
              focused={focused}
              activeIcon="settings"
              inactiveIcon="settings-outline"
              activeColor={colors.warning}
              inactiveColor={colors.tabBarInactive}
              activeBackground={colors.warningSoft}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    minWidth: 42,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
});