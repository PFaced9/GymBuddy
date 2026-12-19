import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.gymbuddy.app",
  appName: "GymBuddy",
  webDir: ".next-native", // output of `npm run build:native`
  android: {
    backgroundColor: "#0b0d10",
  },
  plugins: {
    // The WebView is padded below the status bar; light icons on the dark strip in both app themes.
    SystemBars: { insetsHandling: "native", style: "DARK" },
  },
};

export default config;
