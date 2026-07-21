import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IA Malagasy — Fahalalana amin'ny fitenintsika",
  description:
    "Mpanampy marani-tsaina amin'ny teny malagasy, ampiasain'ny Mistral AI.",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#161a17" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mg" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
