import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.thendral.booking",
  appName: "Thendral Booking",
  webDir: "out",
  plugins: {
    // Axios uses XMLHttpRequest. Route it through Android's native HTTP stack
    // so authenticated API calls are not subject to WebView CORS restrictions.
    CapacitorHttp: {
      enabled: true,
    },
  },
};

export default config;
