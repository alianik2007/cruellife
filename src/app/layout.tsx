import type { Metadata } from "next";
import { SITE_CONFIG } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  title: `${SITE_CONFIG.name} — FiveM Roleplay Portal`,
  description: SITE_CONFIG.tagline.en,
  icons: {
    icon: SITE_CONFIG.logoImage,
    apple: SITE_CONFIG.logoImage,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased text-zinc-100 selection:bg-rose-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
