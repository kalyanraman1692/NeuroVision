import type { Metadata } from "next";
import { Inter, Syne } from "next/font/google";
import "./globals.css";
import Chatbot from "@/components/Chatbot";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NeuroVision",
  description: "AI-Powered Brain Tumor Detection Platform",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body suppressHydrationWarning className={`${inter.variable} ${syne.variable} antialiased min-h-screen flex flex-col`}>
        {children}
        <Chatbot />
      </body>
    </html>
  );
}
