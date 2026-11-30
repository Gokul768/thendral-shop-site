import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.thendralbooking.shop",
  appName: "Thendral Shop",
  webDir: "out",
  plugins: {
    // Axios uses XMLHttpRequest. Route it through Android's native HTTP stack
    // so authenticated API calls are not subject to WebView CORS restrictions.
    CapacitorHttp: {
      enabled: true,
    },
    SystemBars: {
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
    },
    PushNotifications: {
      presentationOptions: ["alert", "sound"],
    },
  },
};

export default config;
