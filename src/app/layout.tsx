import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ServiceWorker } from "@/components/shared/service-worker";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "GymBuddy",
  description: "Log sets fast, compare to last time, track PRs. Works offline.",
  applicationName: "GymBuddy",
  appleWebApp: { capable: true, title: "GymBuddy", statusBarStyle: "black" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0d10",
  width: "device-width",
  initialScale: 1,
  // The Android app pads the WebView natively; the browser/PWA draws edge to edge and uses safe-area insets.
  viewportFit: process.env.NEXT_PUBLIC_NATIVE === "1" ? "auto" : "cover",
};

// Applies the saved theme before first paint so there is no dark -> light flash.
const themeScript = `try{var t=localStorage.getItem('gb-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}<ServiceWorker /></body>
    </html>
  );
}
