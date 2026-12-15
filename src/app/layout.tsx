import "./globals.css";
import type { Metadata } from "next";
import { Albert_Sans } from "next/font/google";

const albert = Albert_Sans({ subsets: ["latin"], variable: "--font-albert" });

export const metadata: Metadata = {
  title: "ShifaCare Family Clinic",
  description: "Book, move or cancel a doctor's visit by chatting in English or Roman Urdu.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={albert.variable}><body>{children}</body></html>;
}
