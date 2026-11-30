import { Capacitor } from "@capacitor/core";

/**
 * Returns true if running inside the Capacitor Android native container.
 * Reliable platform check to distinguish the Android app from normal desktop or mobile web browsers.
 */
export function isCapacitorAndroid(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}

/**
 * Returns true if running inside any Capacitor native shell (Android or iOS).
 */
export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}
