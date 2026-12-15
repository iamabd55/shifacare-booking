import "./globals.css";
import type { Metadata } from "next";
import { Figtree } from "next/font/google";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "ShifaCare Family Clinic",
  description: "Book, move or cancel a doctor's visit by chatting in English or Roman Urdu.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={figtree.variable}><body>{children}</body></html>;
}
