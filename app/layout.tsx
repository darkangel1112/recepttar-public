import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReceptTár – családi receptgyűjtemény",
  description: "Saját receptek, kedvencek és könnyű adagátszámítás egy helyen.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hu">
      <body className="antialiased">{children}</body>
    </html>
  );
}
