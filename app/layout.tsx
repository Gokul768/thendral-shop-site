import type { Metadata, Viewport } from "next";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import AppProviders from "@/components/common/provider/AppProvider";

export const metadata: Metadata = {
  title: "Thendral Booking",
  description: "Book your appointments with ease",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <AppProviders>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: { background: "#363636", color: "#fff" },
              success: { duration: 3000, style: { background: "#10b981" } },
              error: { duration: 4000, style: { background: "#ef4444" } },
            }}
          />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
