import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export type UsageEventType =
  | 'APP_FOREGROUND'
  | 'APP_BACKGROUND'
  | 'SCREEN_ON'
  | 'SCREEN_OFF'
  | 'KEYGUARD_SHOWN'
  | 'KEYGUARD_HIDDEN';

export type NativeUsageEvent = {
  type: UsageEventType;
  timestamp: number; // epoch ms
  packageName: string | null;
  className: string | null;
};

type UsageStatsNative = {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): void;
  queryEvents(startMs: number, endMs: number): Promise<NativeUsageEvent[]>;
  getStepCount(): Promise<number | null>;
  setCarEnabled(on: boolean): void;
  isTripActive(): boolean;
  isDriving(): boolean;
  listTrips(): string[];
  deleteTrip(id: string): void;
};

// Null in Expo Go, on iOS and on web: the module only exists in an Android dev/prod build.
const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<UsageStatsNative>('UsageStats') : null;

export const isUsageStatsAvailable = native != null;

export function hasUsageAccess(): boolean {
  return native?.hasUsageAccess() ?? false;
}

export function openUsageAccessSettings(): void {
  native?.openUsageAccessSettings();
}

export async function queryEvents(startMs: number, endMs: number): Promise<NativeUsageEvent[]> {
  if (!native) return [];
  return native.queryEvents(startMs, endMs);
}

// Cumulative steps since the phone last restarted (null if unavailable).
export async function getStepCount(): Promise<number | null> {
  if (!native) return null;
  return native.getStepCount();
}

// Car data ----------------------------------------------------------------------

export type CarTrip = {
  id: string;
  startedAt: number;
  endedAt: number;
  distanceM: number;
  maxSpeedMps: number;
  avgSpeedMps: number;
  hardBrakes: number;
  hardTurns: number;
  car: { name: string; id: string; type: string };
  route: [number, number, number, number, number | null][];
};

export const setCarEnabled = (on: boolean) => native?.setCarEnabled(on);
export const isTripActive = () => native?.isTripActive() ?? false;
export const isDriving = () => native?.isDriving() ?? false;
export const listTrips = (): CarTrip[] =>
  (native?.listTrips() ?? []).flatMap((s) => {
    try {
      return [JSON.parse(s) as CarTrip];
    } catch {
      return [];
    }
  });
export const deleteTrip = (id: string) => native?.deleteTrip(id);
