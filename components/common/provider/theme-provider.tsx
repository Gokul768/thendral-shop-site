"use client";

import React, { useEffect } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

function StatusBarSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    const isDark = resolvedTheme === "dark";
    if (typeof window !== "undefined") {
      const bridge = (window as unknown as { AndroidStatusBar?: { setDarkTheme?: (dark: boolean) => void } }).AndroidStatusBar;
      if (bridge?.setDarkTheme) {
        try {
          bridge.setDarkTheme(isDark);
        } catch (e) {
          console.debug("AndroidStatusBar bridge error", e);
        }
      }
    }
    if (typeof document !== "undefined") {
      const metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (metaThemeColor) {
        metaThemeColor.setAttribute("content", isDark ? "#000000" : "#FFFFFF");
      }
    }
  }, [resolvedTheme]);

  return null;
}

export function ThemeProvider({
  children
}: {children:React.ReactNode}) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={true}>
      <StatusBarSync />
      {children}
    </NextThemesProvider>
  );
}
