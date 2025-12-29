import type { Metadata } from "next";
import "./globals.css";
import Navigation from "@/components/Navigation";
import BrowserTracingProvider from "@/components/BrowserTracingProvider";

export const metadata: Metadata = {
  title: "StreamVault - Live Streaming Platform",
  description: "Watch and stream live content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-gray-900">
        <BrowserTracingProvider />
        <Navigation />
        <main className="container mx-auto px-4 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
