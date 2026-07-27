/**
 * ================================================================
 * SMART STUDY PLANNER
 * Location and Weather Service
 * ================================================================
 *
 * File location:
 * src/services/weatherService.ts
 *
 * Purpose:
 * This service demonstrates two Advanced Mobile Development
 * requirements:
 *
 * 1. Device hardware integration using the device location.
 * 2. External REST API integration using Open-Meteo.
 *
 * The service is responsible for:
 *
 * - Checking foreground location permission.
 * - Requesting foreground location permission.
 * - Reading the current device coordinates.
 * - Reverse-geocoding coordinates into a readable location.
 * - Downloading typed weather data from Open-Meteo.
 * - Validating the API response at runtime.
 * - Caching weather information in AsyncStorage.
 * - Returning cached weather when the network is unavailable.
 * - Handling loading failures without crashing the application.
 */

import { Platform } from 'react-native';

import * as Location from 'expo-location';

import {
    WEATHER_API,
} from '../constants';

import {
    loadWeatherCache,
    saveWeatherCache,
    type WeatherCacheRecord,
    type WeatherCoordinates,
} from './storageService';

import type {
    LocationLabel,
    OpenMeteoCurrentResponse,
    WeatherData,
} from '../types';

/**
 * Maximum time allowed for the weather API request.
 *
 * A timeout prevents the loading indicator from continuing forever
 * when the user's connection is extremely slow or unavailable.
 */
const WEATHER_REQUEST_TIMEOUT_MS = 10_000;

/**
 * Maximum distance between cached coordinates and current coordinates.
 *
 * Cached weather is reused only when the student remains within
 * approximately twenty kilometres of the cached location.
 */
const MAXIMUM_CACHE_DISTANCE_KM = 20;

/**
 * Possible foreground-location permission states used by the UI.
 */
export type LocationPermissionState =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unsupported';

/**
 * Normalized location permission result.
 *
 * Expo returns a larger native permission object. The application
 * only needs these three values.
 */
export interface LocationPermissionResult {
  /**
   * Simplified permission status.
   */
  status: LocationPermissionState;

  /**
   * True when the app can access foreground location.
   */
  granted: boolean;

  /**
   * True when the operating system can show another permission prompt.
   */
  canAskAgain: boolean;
}

/**
 * Indicates where the returned weather information came from.
 */
export type WeatherDataSource =
  | 'network'
  | 'cache'
  | 'none';

/**
 * Describes why weather information could not be loaded.
 */
export type WeatherFailureReason =
  | 'feature-disabled'
  | 'unsupported-platform'
  | 'permission-denied'
  | 'location-services-disabled'
  | 'location-unavailable'
  | 'network-error'
  | 'invalid-response'
  | null;

/**
 * Result returned to the future weather Hook and dashboard.
 *
 * Returning a detailed result allows the UI to display a useful
 * message instead of showing only a generic error.
 */
export interface CurrentWeatherResult {
  /**
   * Current or cached weather information.
   */
  weather: WeatherData | null;

  /**
   * Coordinates used for the weather request.
   */
  coordinates: WeatherCoordinates | null;

  /**
   * Indicates whether the data came from the API or cache.
   */
  source: WeatherDataSource;

  /**
   * Current foreground-location permission state.
   */
  permission: LocationPermissionResult;

  /**
   * Reason why weather could not be loaded.
   *
   * Null means no failure occurred.
   */
  failureReason: WeatherFailureReason;

  /**
   * Friendly message suitable for showing in the interface.
   */
  message: string | null;
}

/**
 * Options accepted while loading current weather.
 */
export interface CurrentWeatherOptions {
  /**
   * False when the user disabled weather in Settings.
   */
  weatherEnabled?: boolean;

  /**
   * When true, permission may be requested from the operating system.
   */
  requestPermissionIfNeeded?: boolean;

  /**
   * When true, valid cached data is ignored and fresh data is fetched.
   */
  forceRefresh?: boolean;

  /**
   * When true, cached data may be returned after a network failure.
   */
  allowCachedFallback?: boolean;
}

/**
 * Custom error for unexpected weather and location failures.
 */
export class AppWeatherError extends Error {
  /**
   * Operation that failed.
   *
   * Examples:
   * - permission
   * - location
   * - reverse-geocode
   * - network
   * - response
   */
  public readonly operation: string;

  /**
   * Original native or network error.
   */
  public readonly originalError: unknown;

  constructor(
    message: string,
    operation: string,
    originalError: unknown
  ) {
    super(message);

    this.name = 'AppWeatherError';
    this.operation = operation;
    this.originalError = originalError;
  }
}

/**
 * Checks whether location access is supported by the current platform.
 *
 * Expo Location supports Android, iOS and web, but reverse geocoding
 * is used only on Android and iOS in this application.
 */
export const locationIsSupported = (): boolean => {
  return (
    Platform.OS === 'android' ||
    Platform.OS === 'ios' ||
    Platform.OS === 'web'
  );
};

/**
 * Creates the default unsupported permission response.
 */
const createUnsupportedPermissionResult =
  (): LocationPermissionResult => {
    return {
      status: 'unsupported',
      granted: false,
      canAskAgain: false,
    };
  };

/**
 * Converts Expo's permission object into the smaller application
 * permission structure.
 */
const normalizeLocationPermission = (
  permission: Location.LocationPermissionResponse
): LocationPermissionResult => {
  const granted =
    permission.status === 'granted';

  let status: LocationPermissionState;

  if (granted) {
    status = 'granted';
  } else if (permission.status === 'denied') {
    status = 'denied';
  } else {
    status = 'undetermined';
  }

  return {
    status,
    granted,
    canAskAgain: permission.canAskAgain,
  };
};

/**
 * Checks foreground-location permission without displaying a prompt.
 */
export const getLocationPermission =
  async (): Promise<LocationPermissionResult> => {
    if (!locationIsSupported()) {
      return createUnsupportedPermissionResult();
    }

    try {
      const permission =
        await Location.getForegroundPermissionsAsync();

      return normalizeLocationPermission(permission);
    } catch (error) {
      throw new AppWeatherError(
        'Location permission could not be checked.',
        'permission',
        error
      );
    }
  };

/**
 * Requests foreground-location permission.
 *
 * Background location is intentionally not requested because the app
 * needs location only while displaying current weather.
 */
export const requestLocationPermission =
  async (): Promise<LocationPermissionResult> => {
    if (!locationIsSupported()) {
      return createUnsupportedPermissionResult();
    }

    try {
      const currentPermission =
        await Location.getForegroundPermissionsAsync();

      /**
       * Avoid displaying another system prompt when permission is
       * already available.
       */
      if (currentPermission.status === 'granted') {
        return normalizeLocationPermission(
          currentPermission
        );
      }

      /**
       * The operating system may prevent repeated permission prompts.
       */
      if (!currentPermission.canAskAgain) {
        return normalizeLocationPermission(
          currentPermission
        );
      }

      const requestedPermission =
        await Location.requestForegroundPermissionsAsync();

      return normalizeLocationPermission(
        requestedPermission
      );
    } catch (error) {
      throw new AppWeatherError(
        'Location permission could not be requested.',
        'permission',
        error
      );
    }
  };

/**
 * Checks whether device location services are enabled.
 *
 * Examples of disabled services:
 * - Android location switch turned off
 * - iPhone Location Services turned off
 */
export const areLocationServicesEnabled =
  async (): Promise<boolean> => {
    if (!locationIsSupported()) {
      return false;
    }

    /**
     * Browser location support is controlled by the browser and does
     * not use the same native location-services switch.
     */
    if (Platform.OS === 'web') {
      return true;
    }

    try {
      return await Location.hasServicesEnabledAsync();
    } catch (error) {
      throw new AppWeatherError(
        'The device location-services status could not be checked.',
        'location',
        error
      );
    }
  };

/**
 * Reads the current device coordinates.
 *
 * Balanced accuracy is appropriate because city-level weather does not
 * require GPS-level precision. It usually uses less battery and can
 * return faster than the highest accuracy setting.
 */
export const getCurrentCoordinates =
  async (): Promise<WeatherCoordinates> => {
    try {
      const currentPosition =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      const {
        latitude,
        longitude,
      } = currentPosition.coords;

      /**
       * Runtime validation protects the API request from invalid
       * coordinates.
       */
      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        throw new Error(
          'The device returned invalid coordinates.'
        );
      }

      return {
        latitude,
        longitude,
      };
    } catch (error) {
      throw new AppWeatherError(
        'The current location could not be determined.',
        'location',
        error
      );
    }
  };

/**
 * Creates a human-readable label from Expo's reverse-geocoding result.
 *
 * Example results:
 * - "Berlin, Germany"
 * - "Mitte, Berlin"
 * - "Current location"
 */
const buildLocationLabel = (
  location: LocationLabel
): string => {
  const possibleParts = [
    location.city,
    location.region,
    location.country,
  ];

  /**
   * Remove unavailable and duplicate location sections.
   */
  const uniqueParts = possibleParts.reduce<string[]>(
    (parts, currentPart) => {
      const cleanedPart = currentPart?.trim();

      if (!cleanedPart) {
        return parts;
      }

      const alreadyIncluded = parts.some(
        (part) =>
          part.toLocaleLowerCase() ===
          cleanedPart.toLocaleLowerCase()
      );

      if (!alreadyIncluded) {
        parts.push(cleanedPart);
      }

      return parts;
    },
    []
  );

  if (uniqueParts.length === 0) {
    return 'Current location';
  }

  /**
   * Use a maximum of two parts to keep the dashboard card compact.
   */
  return uniqueParts.slice(0, 2).join(', ');
};

/**
 * Converts coordinates into a readable city or region.
 *
 * Reverse geocoding is not essential for downloading weather. If it
 * fails, the app safely displays "Current location".
 */
export const reverseGeocodeLocation = async (
  coordinates: WeatherCoordinates
): Promise<string> => {
  /**
   * Expo reverse geocoding is used only on native mobile platforms.
   */
  if (Platform.OS === 'web') {
    return 'Current location';
  }

  try {
    const addresses =
      await Location.reverseGeocodeAsync({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      });

    const firstAddress = addresses[0];

    if (!firstAddress) {
      return 'Current location';
    }

    /**
     * Some devices return district or subregion when city is missing.
     */
    const locationLabel: LocationLabel = {
      city:
        firstAddress.city ??
        firstAddress.district ??
        firstAddress.subregion ??
        null,

      region:
        firstAddress.region ?? null,

      country:
        firstAddress.country ?? null,
    };

    return buildLocationLabel(locationLabel);
  } catch (error) {
    /**
     * Weather can still be displayed without a readable city name,
     * so reverse-geocoding failure is treated as non-fatal.
     */
    console.warn(
      '[Weather] Reverse geocoding failed. A fallback location label will be used.',
      error
    );

    return 'Current location';
  }
};

/**
 * Checks whether an unknown value is a standard JavaScript object.
 */
const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
};

/**
 * Checks whether a value is a finite number.
 */
const isFiniteNumber = (
  value: unknown
): value is number => {
  return (
    typeof value === 'number' &&
    Number.isFinite(value)
  );
};

/**
 * Validates the part of the Open-Meteo response used by this app.
 *
 * TypeScript interfaces protect development-time code, while this
 * runtime validation protects the app from unexpected server data.
 */
const isValidOpenMeteoResponse = (
  value: unknown
): value is OpenMeteoCurrentResponse => {
  if (!isRecord(value)) {
    return false;
  }

  if (!isRecord(value.current)) {
    return false;
  }

  const current = value.current;

  return (
    isFiniteNumber(value.latitude) &&
    isFiniteNumber(value.longitude) &&
    typeof value.timezone === 'string' &&
    typeof current.time === 'string' &&
    isFiniteNumber(current.temperature_2m) &&
    isFiniteNumber(current.apparent_temperature) &&
    isFiniteNumber(current.weather_code) &&
    isFiniteNumber(current.wind_speed_10m) &&
    isFiniteNumber(current.is_day)
  );
};

/**
 * Builds the Open-Meteo request URL.
 *
 * encodeURIComponent is used so every query value is safe inside
 * the URL.
 */
const buildWeatherRequestUrl = (
  coordinates: WeatherCoordinates
): string => {
  const queryParameters = [
    `latitude=${encodeURIComponent(
      coordinates.latitude.toString()
    )}`,

    `longitude=${encodeURIComponent(
      coordinates.longitude.toString()
    )}`,

    `current=${encodeURIComponent(
      WEATHER_API.currentFields
    )}`,

    /**
     * The API returns times in the location's timezone.
     */
    'timezone=auto',
  ];

  return `${WEATHER_API.baseUrl}?${queryParameters.join(
    '&'
  )}`;
};

/**
 * Downloads current weather from Open-Meteo.
 */
export const fetchCurrentWeather = async (
  coordinates: WeatherCoordinates,
  locationLabel: string
): Promise<WeatherData> => {
  const controller = new AbortController();

  /**
   * Cancel the request when it exceeds the allowed duration.
   */
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, WEATHER_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      buildWeatherRequestUrl(coordinates),
      {
        method: 'GET',

        headers: {
          Accept: 'application/json',
        },

        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new AppWeatherError(
        `The weather service returned HTTP ${response.status}.`,
        'network',
        null
      );
    }

    const responseBody =
      (await response.json()) as unknown;

    if (!isValidOpenMeteoResponse(responseBody)) {
      throw new AppWeatherError(
        'The weather service returned an unexpected response.',
        'response',
        responseBody
      );
    }

    /**
     * Convert the larger external API response into the smaller model
     * required by the dashboard.
     */
    const weatherData: WeatherData = {
      temperature: Math.round(
        responseBody.current.temperature_2m
      ),

      apparentTemperature: Math.round(
        responseBody.current.apparent_temperature
      ),

      weatherCode: Math.round(
        responseBody.current.weather_code
      ),

      windSpeed: Math.round(
        responseBody.current.wind_speed_10m
      ),

      isDay:
        responseBody.current.is_day === 1,

      locationLabel,

      fetchedAt: new Date().toISOString(),
    };

    return weatherData;
  } catch (error) {
    if (error instanceof AppWeatherError) {
      throw error;
    }

    /**
     * AbortError normally means the request exceeded our timeout.
     */
    const errorMessage =
      error instanceof Error &&
      error.name === 'AbortError'
        ? 'The weather request timed out.'
        : 'Current weather could not be downloaded.';

    throw new AppWeatherError(
      errorMessage,
      'network',
      error
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Calculates the straight-line distance between two coordinates using
 * the Haversine formula.
 *
 * The result is returned in kilometres.
 */
const calculateDistanceKilometres = (
  first: WeatherCoordinates,
  second: WeatherCoordinates
): number => {
  const earthRadiusKm = 6371;

  const toRadians = (degrees: number): number =>
    (degrees * Math.PI) / 180;

  const latitudeDifference = toRadians(
    second.latitude - first.latitude
  );

  const longitudeDifference = toRadians(
    second.longitude - first.longitude
  );

  const firstLatitude = toRadians(
    first.latitude
  );

  const secondLatitude = toRadians(
    second.latitude
  );

  const calculation =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;

  const centralAngle =
    2 *
    Math.atan2(
      Math.sqrt(calculation),
      Math.sqrt(1 - calculation)
    );

  return earthRadiusKm * centralAngle;
};

/**
 * Checks whether the cached weather is still recent.
 */
export const isWeatherCacheFresh = (
  cache: WeatherCacheRecord,
  referenceTime: number = Date.now()
): boolean => {
  const cachedTimestamp = Date.parse(
    cache.cachedAt
  );

  if (Number.isNaN(cachedTimestamp)) {
    return false;
  }

  const cacheAge =
    referenceTime - cachedTimestamp;

  return (
    cacheAge >= 0 &&
    cacheAge <=
      WEATHER_API.cacheDurationMilliseconds
  );
};

/**
 * Checks whether cached coordinates are sufficiently close to the
 * current location.
 */
const cacheMatchesCurrentLocation = (
  cache: WeatherCacheRecord,
  currentCoordinates: WeatherCoordinates
): boolean => {
  const distanceKm =
    calculateDistanceKilometres(
      cache.coordinates,
      currentCoordinates
    );

  return distanceKm <= MAXIMUM_CACHE_DISTANCE_KM;
};

/**
 * Loads cached weather without allowing storage errors to crash the
 * complete weather feature.
 */
const safelyLoadWeatherCache =
  async (): Promise<WeatherCacheRecord | null> => {
    try {
      return await loadWeatherCache();
    } catch (error) {
      console.warn(
        '[Weather] Cached weather could not be loaded.',
        error
      );

      return null;
    }
  };

/**
 * Returns a normal result when weather is unavailable.
 */
const createUnavailableWeatherResult = (
  permission: LocationPermissionResult,
  failureReason: WeatherFailureReason,
  message: string
): CurrentWeatherResult => {
  return {
    weather: null,
    coordinates: null,
    source: 'none',
    permission,
    failureReason,
    message,
  };
};

/**
 * Returns cached weather after a live request cannot be completed.
 */
const createCachedWeatherResult = (
  cache: WeatherCacheRecord,
  permission: LocationPermissionResult,
  message: string | null
): CurrentWeatherResult => {
  return {
    weather: cache.data,
    coordinates: cache.coordinates,
    source: 'cache',
    permission,
    failureReason: null,
    message,
  };
};

/**
 * Complete operation used by the future useWeather Hook.
 *
 * Workflow:
 *
 * 1. Respect application settings.
 * 2. Read cached weather.
 * 3. Check or request foreground-location permission.
 * 4. Check whether location services are enabled.
 * 5. Read current coordinates.
 * 6. Use valid nearby cached weather when possible.
 * 7. Reverse-geocode the location.
 * 8. Download fresh weather.
 * 9. Save the weather cache.
 * 10. Fall back to cached data after network failure.
 */
export const getCurrentWeather =
  async (
    options: CurrentWeatherOptions = {}
  ): Promise<CurrentWeatherResult> => {
    const {
      weatherEnabled = true,
      requestPermissionIfNeeded = true,
      forceRefresh = false,
      allowCachedFallback = true,
    } = options;

    const cachedWeather =
      await safelyLoadWeatherCache();

    /**
     * Respect the setting selected by the user.
     */
    if (!weatherEnabled) {
      return createUnavailableWeatherResult(
        {
          status: 'undetermined',
          granted: false,
          canAskAgain: true,
        },
        'feature-disabled',
        'Weather is disabled in Settings.'
      );
    }

    if (!locationIsSupported()) {
      return createUnavailableWeatherResult(
        createUnsupportedPermissionResult(),
        'unsupported-platform',
        'Location weather is not supported on this platform.'
      );
    }

    let permission: LocationPermissionResult;

    try {
      permission = requestPermissionIfNeeded
        ? await requestLocationPermission()
        : await getLocationPermission();
    } catch (error) {
      /**
       * A fresh cache is still useful when permission checking fails.
       */
      if (
        allowCachedFallback &&
        cachedWeather
      ) {
        return createCachedWeatherResult(
          cachedWeather,
          {
            status: 'undetermined',
            granted: false,
            canAskAgain: true,
          },
          'Showing previously saved weather.'
        );
      }

      throw error;
    }

    if (!permission.granted) {
      if (
        allowCachedFallback &&
        cachedWeather &&
        isWeatherCacheFresh(cachedWeather)
      ) {
        return createCachedWeatherResult(
          cachedWeather,
          permission,
          'Location permission is unavailable. Showing saved weather.'
        );
      }

      return createUnavailableWeatherResult(
        permission,
        'permission-denied',
        permission.canAskAgain
          ? 'Location permission is needed to show local weather.'
          : 'Enable location permission in your device settings to show local weather.'
      );
    }

    const servicesEnabled =
      await areLocationServicesEnabled();

    if (!servicesEnabled) {
      if (
        allowCachedFallback &&
        cachedWeather
      ) {
        return createCachedWeatherResult(
          cachedWeather,
          permission,
          'Location services are off. Showing saved weather.'
        );
      }

      return createUnavailableWeatherResult(
        permission,
        'location-services-disabled',
        'Turn on device location services to load local weather.'
      );
    }

    let coordinates: WeatherCoordinates;

    try {
      coordinates =
        await getCurrentCoordinates();
    } catch (error) {
      if (
        allowCachedFallback &&
        cachedWeather
      ) {
        return createCachedWeatherResult(
          cachedWeather,
          permission,
          'Current location was unavailable. Showing saved weather.'
        );
      }

      return createUnavailableWeatherResult(
        permission,
        'location-unavailable',
        'Your current location could not be determined.'
      );
    }

    /**
     * Return the cache immediately when it is recent and nearby.
     */
    if (
      !forceRefresh &&
      cachedWeather &&
      isWeatherCacheFresh(cachedWeather) &&
      cacheMatchesCurrentLocation(
        cachedWeather,
        coordinates
      )
    ) {
      return createCachedWeatherResult(
        cachedWeather,
        permission,
        null
      );
    }

    const locationLabel =
      await reverseGeocodeLocation(
        coordinates
      );

    try {
      const weather =
        await fetchCurrentWeather(
          coordinates,
          locationLabel
        );

      /**
       * A cache-saving failure should not hide valid downloaded data.
       */
      try {
        await saveWeatherCache(
          weather,
          coordinates
        );
      } catch (error) {
        console.warn(
          '[Weather] Fresh weather was loaded but could not be cached.',
          error
        );
      }

      return {
        weather,
        coordinates,
        source: 'network',
        permission,
        failureReason: null,
        message: null,
      };
    } catch (error) {
      if (
        allowCachedFallback &&
        cachedWeather
      ) {
        return createCachedWeatherResult(
          cachedWeather,
          permission,
          'The weather service is unavailable. Showing saved weather.'
        );
      }

      const invalidResponse =
        error instanceof AppWeatherError &&
        error.operation === 'response';

      return {
        weather: null,
        coordinates,
        source: 'none',
        permission,
        failureReason: invalidResponse
          ? 'invalid-response'
          : 'network-error',
        message: invalidResponse
          ? 'The weather service returned invalid information.'
          : 'Weather could not be downloaded. Check your internet connection.',
      };
    }
  };

/**
 * Converts Open-Meteo WMO weather codes into readable text.
 */
export const getWeatherDescription = (
  weatherCode: number
): string => {
  if (weatherCode === 0) {
    return 'Clear sky';
  }

  if ([1, 2].includes(weatherCode)) {
    return 'Partly cloudy';
  }

  if (weatherCode === 3) {
    return 'Overcast';
  }

  if ([45, 48].includes(weatherCode)) {
    return 'Foggy';
  }

  if ([51, 53, 55, 56, 57].includes(weatherCode)) {
    return 'Drizzle';
  }

  if ([61, 63, 65, 66, 67].includes(weatherCode)) {
    return 'Rainy';
  }

  if ([71, 73, 75, 77].includes(weatherCode)) {
    return 'Snowy';
  }

  if ([80, 81, 82].includes(weatherCode)) {
    return 'Rain showers';
  }

  if ([85, 86].includes(weatherCode)) {
    return 'Snow showers';
  }

  if ([95, 96, 99].includes(weatherCode)) {
    return 'Thunderstorm';
  }

  return 'Current weather';
};

/**
 * Returns an Ionicons icon name for the current weather.
 *
 * The dashboard will use this value with @expo/vector-icons.
 */
export const getWeatherIconName = (
  weatherCode: number,
  isDay: boolean
): string => {
  if (weatherCode === 0) {
    return isDay
      ? 'sunny-outline'
      : 'moon-outline';
  }

  if ([1, 2].includes(weatherCode)) {
    return isDay
      ? 'partly-sunny-outline'
      : 'cloudy-night-outline';
  }

  if (weatherCode === 3) {
    return 'cloudy-outline';
  }

  if ([45, 48].includes(weatherCode)) {
    return 'cloud-outline';
  }

  if (
    [
      51, 53, 55, 56, 57,
      61, 63, 65, 66, 67,
      80, 81, 82,
    ].includes(weatherCode)
  ) {
    return 'rainy-outline';
  }

  if (
    [
      71, 73, 75, 77,
      85, 86,
    ].includes(weatherCode)
  ) {
    return 'snow-outline';
  }

  if ([95, 96, 99].includes(weatherCode)) {
    return 'thunderstorm-outline';
  }

  return 'cloud-outline';
};

/**
 * Creates a small productivity suggestion based on the weather.
 *
 * This provides useful context without changing the core task system.
 */
export const getWeatherStudyTip = (
  weatherCode: number
): string => {
  if (
    [
      51, 53, 55, 56, 57,
      61, 63, 65, 66, 67,
      71, 73, 75, 77,
      80, 81, 82, 85, 86,
      95, 96, 99,
    ].includes(weatherCode)
  ) {
    return 'Good weather for an indoor focus session.';
  }

  if ([0, 1, 2].includes(weatherCode)) {
    return 'Consider a short outdoor break between study sessions.';
  }

  return 'Plan a comfortable study session for today.';
};

/**
 * Grouped service export for convenient imports.
 */
export const weatherService = {
  locationIsSupported,
  getLocationPermission,
  requestLocationPermission,
  areLocationServicesEnabled,
  getCurrentCoordinates,
  reverseGeocodeLocation,
  fetchCurrentWeather,
  isWeatherCacheFresh,
  getCurrentWeather,
  getWeatherDescription,
  getWeatherIconName,
  getWeatherStudyTip,
} as const;