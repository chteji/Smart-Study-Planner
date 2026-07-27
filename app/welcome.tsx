/**
 * ================================================================
 * SMART STUDY PLANNER
 * Welcome and Onboarding Screen
 * ================================================================
 *
 * File location:
 * app/welcome.tsx
 *
 * Purpose:
 * This screen introduces the main application features.
 *
 * It demonstrates:
 * - Responsive UI using useWindowDimensions
 * - Horizontal FlatList paging
 * - Controlled TextInput
 * - Form validation
 * - Context settings update
 * - Expo Router navigation
 * - Haptic device feedback
 * - Light and dark theme support
 */

import {
    Ionicons,
} from '@expo/vector-icons';

import * as Haptics from 'expo-haptics';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    useRouter,
    type Href,
} from 'expo-router';

import {
    useRef,
    useState,
    type ComponentProps,
} from 'react';

import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
    type NativeScrollEvent,
    type NativeSyntheticEvent
} from 'react-native';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    BORDER_RADIUS,
    LAYOUT,
    ONBOARDING_SLIDES,
    SHADOWS,
    SPACING,
} from '../src/constants';

import {
    useSettings,
} from '../src/context/SettingsContext';

import {
    useAppTheme,
} from '../src/hooks/useAppTheme';

/**
 * Type representing one item from ONBOARDING_SLIDES.
 */
type OnboardingSlide =
  (typeof ONBOARDING_SLIDES)[number];

/**
 * Type accepted by Ionicons.
 */
type IoniconName =
  ComponentProps<
    typeof Ionicons
  >['name'];

/**
 * Safely produces light haptic feedback.
 *
 * Haptic feedback is a device feature, but failure must not stop the
 * user from continuing through onboarding.
 */
const playSelectionFeedback =
  async (): Promise<void> => {
    try {
      await Haptics.selectionAsync();
    } catch {
      /**
       * Some web browsers and devices do not support haptic feedback.
       */
    }
  };

/**
 * Welcome screen component.
 */
export default function WelcomeScreen() {
  const router = useRouter();

  const {
    width,
  } = useWindowDimensions();

  const {
    colors,
  } = useAppTheme();

  const {
    settings,
    completeOnboarding,
  } = useSettings();

  /**
   * Reference used to move the FlatList to the next slide.
   */
  const listRef =
    useRef<FlatList<OnboardingSlide>>(
      null
    );

  /**
   * Current slide index.
   */
  const [
    activeSlideIndex,
    setActiveSlideIndex,
  ] = useState(0);

  /**
   * Avoid displaying the default word "Student" inside the input.
   */
  const [
    displayName,
    setDisplayName,
  ] = useState(
    settings.displayName === 'Student'
      ? ''
      : settings.displayName
  );

  const [
    errorMessage,
    setErrorMessage,
  ] = useState('');

  const [
    isSubmitting,
    setIsSubmitting,
  ] = useState(false);

  const lastSlideIndex =
    ONBOARDING_SLIDES.length - 1;

  const isLastSlide =
    activeSlideIndex ===
    lastSlideIndex;

  /**
   * Completes onboarding and opens the main application.
   */
  const finishOnboarding =
    async (
      useEnteredName: boolean
    ): Promise<void> => {
      const cleanedName =
        displayName.trim();

      if (
        useEnteredName &&
        cleanedName.length < 2
      ) {
        setErrorMessage(
          'Please enter at least 2 characters.'
        );

        return;
      }

      setErrorMessage('');
      setIsSubmitting(true);

      try {
        await playSelectionFeedback();

        await completeOnboarding(
          useEnteredName
            ? cleanedName
            : undefined
        );

        router.replace(
          '/(tabs)' as Href
        );
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Onboarding could not be completed.'
        );
      } finally {
        setIsSubmitting(false);
      }
    };

  /**
   * Moves to the next onboarding slide.
   */
  const handlePrimaryButton =
    async (): Promise<void> => {
      await playSelectionFeedback();

      if (isLastSlide) {
        await finishOnboarding(true);
        return;
      }

      listRef.current?.scrollToIndex({
        index:
          activeSlideIndex + 1,

        animated: true,
      });
    };

  /**
   * Updates the active slide after manual swiping finishes.
   */
  const handleMomentumScrollEnd = (
    event:
      NativeSyntheticEvent<NativeScrollEvent>
  ): void => {
    const horizontalOffset =
      event.nativeEvent.contentOffset.x;

    const nextIndex =
      Math.round(
        horizontalOffset / width
      );

    setActiveSlideIndex(
      Math.min(
        Math.max(nextIndex, 0),
        lastSlideIndex
      )
    );
  };

  /**
   * FlatList item renderer.
   */
  const renderSlide = ({
    item,
    index,
  }: {
    item: OnboardingSlide;
    index: number;
  }) => {
    const slideIsLast =
      index === lastSlideIndex;

    return (
      <View
        style={[
          styles.slide,
          {
            width,
          },
        ]}
      >
        <View
          style={[
            styles.slideInner,
            {
              maxWidth:
                LAYOUT.maximumContentWidth,
            },
          ]}
        >
          <LinearGradient
            colors={
              [
                colors.primaryDark,
                colors.primary,
                colors.secondary,
              ] as const
            }
            start={{
              x: 0,
              y: 0,
            }}
            end={{
              x: 1,
              y: 1,
            }}
            style={[
              styles.illustration,
              SHADOWS.large,
            ]}
          >
            <View
              style={
                styles.illustrationGlowLarge
              }
            />

            <View
              style={
                styles.illustrationGlowSmall
              }
            />

            <View
              style={
                styles.iconGlass
              }
            >
              <Ionicons
                name={
                  item.icon as IoniconName
                }
                size={68}
                color="#FFFFFF"
              />
            </View>

            <Text
              style={
                styles.illustrationBrand
              }
            >
              STUDY SMARTER
            </Text>
          </LinearGradient>

          <Text
            style={[
              styles.title,
              {
                color:
                  colors.text,
              },
            ]}
          >
            {item.title}
          </Text>

          <Text
            style={[
              styles.description,
              {
                color:
                  colors.textSecondary,
              },
            ]}
          >
            {item.description}
          </Text>

          {slideIsLast && (
            <View
              style={
                styles.nameSection
              }
            >
              <Text
                style={[
                  styles.inputLabel,
                  {
                    color:
                      colors.text,
                  },
                ]}
              >
                What should we call you?
              </Text>

              <View
                style={[
                  styles.inputContainer,
                  {
                    backgroundColor:
                      colors.surface,

                    borderColor:
                      errorMessage
                        ? colors.danger
                        : colors.border,
                  },
                  SHADOWS.small,
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={20}
                  color={
                    colors.textMuted
                  }
                />

                <TextInput
                  value={displayName}
                  onChangeText={(
                    value
                  ) => {
                    setDisplayName(
                      value
                    );

                    if (
                      errorMessage
                    ) {
                      setErrorMessage(
                        ''
                      );
                    }
                  }}
                  placeholder="Enter your name"
                  placeholderTextColor={
                    colors.textMuted
                  }
                  maxLength={40}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    void finishOnboarding(
                      true
                    );
                  }}
                  style={[
                    styles.input,
                    {
                      color:
                        colors.text,
                    },
                  ]}
                />
              </View>

              {errorMessage ? (
                <Text
                  style={[
                    styles.errorText,
                    {
                      color:
                        colors.danger,
                    },
                  ]}
                >
                  {errorMessage}
                </Text>
              ) : (
                <Text
                  style={[
                    styles.inputHint,
                    {
                      color:
                        colors.textMuted,
                    },
                  ]}
                >
                  This name will appear on your dashboard.
                </Text>
              )}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        {
          backgroundColor:
            colors.background,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={
          styles.keyboardContainer
        }
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : undefined
        }
      >
        <View
          style={
            styles.topBar
          }
        >
          <View
            style={
              styles.brandRow
            }
          >
            <LinearGradient
              colors={
                [
                  colors.primary,
                  colors.secondary,
                ] as const
              }
              style={
                styles.brandIcon
              }
            >
              <Ionicons
                name="book-outline"
                size={20}
                color="#FFFFFF"
              />
            </LinearGradient>

            <Text
              style={[
                styles.brandText,
                {
                  color:
                    colors.text,
                },
              ]}
            >
              StudyFlow
            </Text>
          </View>

          {!isLastSlide && (
            <Pressable
              disabled={
                isSubmitting
              }
              onPress={() => {
                void finishOnboarding(
                  false
                );
              }}
              style={({ pressed }) => [
                styles.skipButton,
                {
                  opacity:
                    pressed
                      ? 0.55
                      : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.skipText,
                  {
                    color:
                      colors.textSecondary,
                  },
                ]}
              >
                Skip
              </Text>
            </Pressable>
          )}
        </View>

        <FlatList
          ref={listRef}
          data={
            ONBOARDING_SLIDES
          }
          keyExtractor={(
            item
          ) => item.id}
          renderItem={
            renderSlide
          }
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={
            false
          }
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={
            handleMomentumScrollEnd
          }
          getItemLayout={(
            _data,
            index
          ) => ({
            length: width,
            offset:
              width * index,
            index,
          })}
        />

        <View
          style={[
            styles.bottomSection,
            {
              maxWidth:
                LAYOUT.maximumContentWidth,
            },
          ]}
        >
          <View
            style={
              styles.pagination
            }
          >
            {ONBOARDING_SLIDES.map(
              (
                slide,
                index
              ) => {
                const isActive =
                  index ===
                  activeSlideIndex;

                return (
                  <View
                    key={
                      slide.id
                    }
                    style={[
                      styles.paginationDot,
                      {
                        width:
                          isActive
                            ? 28
                            : 8,

                        backgroundColor:
                          isActive
                            ? colors.primary
                            : colors.borderStrong,
                      },
                    ]}
                  />
                );
              }
            )}
          </View>

          <Pressable
            disabled={
              isSubmitting
            }
            onPress={() => {
              void handlePrimaryButton();
            }}
            style={({
              pressed,
            }) => [
              styles.primaryButtonWrapper,
              {
                opacity:
                  pressed ||
                  isSubmitting
                    ? 0.82
                    : 1,
              },
            ]}
          >
            <LinearGradient
              colors={
                [
                  colors.primary,
                  colors.primaryDark,
                ] as const
              }
              start={{
                x: 0,
                y: 0,
              }}
              end={{
                x: 1,
                y: 0,
              }}
              style={[
                styles.primaryButton,
                SHADOWS.medium,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator
                  size="small"
                  color="#FFFFFF"
                />
              ) : (
                <>
                  <Text
                    style={
                      styles.primaryButtonText
                    }
                  >
                    {isLastSlide
                      ? 'Start planning'
                      : 'Continue'}
                  </Text>

                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    color="#FFFFFF"
                  />
                </>
              )}
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * Static layout styles.
 *
 * Theme-dependent colours are applied inside the component.
 */
const styles =
  StyleSheet.create({
    safeArea: {
      flex: 1,
    },

    keyboardContainer: {
      flex: 1,
    },

    topBar: {
      minHeight: 64,
      paddingHorizontal:
        SPACING.large,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'space-between',
    },

    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.small,
    },

    brandIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent:
        'center',
    },

    brandText: {
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.4,
    },

    skipButton: {
      minWidth:
        LAYOUT.minimumTouchSize,
      minHeight:
        LAYOUT.minimumTouchSize,
      alignItems: 'center',
      justifyContent:
        'center',
      paddingHorizontal:
        SPACING.small,
    },

    skipText: {
      fontSize: 15,
      fontWeight: '600',
    },

    slide: {
      flex: 1,
      paddingHorizontal:
        SPACING.large,
    },

    slideInner: {
      flex: 1,
      width: '100%',
      alignSelf: 'center',
      alignItems: 'center',
      justifyContent:
        'center',
      paddingBottom:
        SPACING.regular,
    },

    illustration: {
      width: '100%',
      maxWidth: 390,
      aspectRatio: 1.18,
      borderRadius: 34,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent:
        'center',
      marginBottom:
        SPACING.section,
    },

    illustrationGlowLarge: {
      position: 'absolute',
      width: 240,
      height: 240,
      borderRadius: 120,
      backgroundColor:
        'rgba(255,255,255,0.12)',
      top: -70,
      right: -55,
    },

    illustrationGlowSmall: {
      position: 'absolute',
      width: 130,
      height: 130,
      borderRadius: 65,
      backgroundColor:
        'rgba(255,255,255,0.10)',
      bottom: -30,
      left: -25,
    },

    iconGlass: {
      width: 126,
      height: 126,
      borderRadius: 38,
      borderWidth: 1,
      borderColor:
        'rgba(255,255,255,0.35)',
      backgroundColor:
        'rgba(255,255,255,0.16)',
      alignItems: 'center',
      justifyContent:
        'center',
    },

    illustrationBrand: {
      position: 'absolute',
      bottom: 24,
      color:
        'rgba(255,255,255,0.76)',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 2.3,
    },

    title: {
      maxWidth: 440,
      textAlign: 'center',
      fontSize: 31,
      lineHeight: 38,
      fontWeight: '800',
      letterSpacing: -0.8,
      marginBottom:
        SPACING.medium,
    },

    description: {
      maxWidth: 460,
      textAlign: 'center',
      fontSize: 16,
      lineHeight: 25,
      paddingHorizontal:
        SPACING.small,
    },

    nameSection: {
      width: '100%',
      maxWidth: 440,
      marginTop:
        SPACING.extraLarge,
    },

    inputLabel: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom:
        SPACING.small,
    },

    inputContainer: {
      minHeight: 56,
      borderWidth: 1,
      borderRadius:
        BORDER_RADIUS.large,
      paddingHorizontal:
        SPACING.regular,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.medium,
    },

    input: {
      flex: 1,
      minHeight: 54,
      fontSize: 16,
    },

    inputHint: {
      marginTop:
        SPACING.small,
      fontSize: 12,
    },

    errorText: {
      marginTop:
        SPACING.small,
      fontSize: 12,
      fontWeight: '600',
    },

    bottomSection: {
      width: '100%',
      alignSelf: 'center',
      paddingHorizontal:
        SPACING.large,
      paddingBottom:
        SPACING.large,
    },

    pagination: {
      minHeight: 30,
      flexDirection: 'row',
      justifyContent:
        'center',
      alignItems: 'center',
      gap: 7,
      marginBottom:
        SPACING.regular,
    },

    paginationDot: {
      height: 8,
      borderRadius: 999,
    },

    primaryButtonWrapper: {
      borderRadius:
        BORDER_RADIUS.large,
    },

    primaryButton: {
      minHeight: 58,
      borderRadius:
        BORDER_RADIUS.large,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent:
        'center',
      gap: SPACING.small,
      paddingHorizontal:
        SPACING.large,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '800',
    },
  });