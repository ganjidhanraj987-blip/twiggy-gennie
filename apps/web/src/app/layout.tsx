import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "../components/auth/AuthProvider";
import { CartProvider } from "../components/commerce/CartProvider";
import { LiveOrderTrackingProvider } from "../components/realtime/LiveOrderTrackingProvider";
import { ScrollProgressBar, TwiggyMotionProvider } from "../components/motion/TwiggyMotion";
import { AiCommandPalette } from "../components/ai/AiCommandPalette";
import { FloatingGenieOrb } from "../components/ai/FloatingGenieOrb";
import { AppBootSplash } from "../components/feedback/AppBootSplash";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Twiggy Genie — AI-Native Food Commerce",
  description: "Discover, personalize, confirm, and track food via natural language or remote MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-twiggy-cream twiggy-aurora-bg font-sans text-twiggy-charcoal antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-twiggy-sm focus:bg-twiggy-forest focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <TwiggyMotionProvider>
          <AuthProvider>
            <CartProvider>
              <LiveOrderTrackingProvider>
                <AppBootSplash />
                <ScrollProgressBar />
                <div id="main-content">{children}</div>
                <AiCommandPalette />
                <FloatingGenieOrb />
              </LiveOrderTrackingProvider>
            </CartProvider>
          </AuthProvider>
        </TwiggyMotionProvider>
      </body>
    </html>
  );
}
