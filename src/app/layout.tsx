import type { Metadata } from "next";

import { Providers } from "@/components/Providers";
import { THEME_SCRIPT } from "@/lib/theme";

import "@fontsource/alegreya/400.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/cinzel/700.css";

import "@/styles/tokens.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fantasy Maps",
  description: "Explore interactive fantasy maps with detailed locations",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The theme script changes <html> before React starts, which is expected
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
