import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AQILI — Illuminate Your Mind",
  description:
    "Discover, publish, purchase, read, and listen to independent ebooks and audiobooks.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#F2F2F4] text-[#141414] dark:bg-[#111111] dark:text-[#F5F3F0] antialiased selection:bg-[#F4B49C]/40 selection:text-[#111111]">
        {children}
      </body>
    </html>
  );
}
