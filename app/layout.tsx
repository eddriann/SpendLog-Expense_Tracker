import type { Metadata } from "next";
import { archivo } from "../lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendLog",
  description:
    "Log daily expenses, set a monthly budget, and see whether you are on pace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${archivo.className} min-h-full flex flex-col`}>
        {children}
      </body>
    </html>
  );
}
