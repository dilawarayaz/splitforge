import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SplitForge — Split Group Expenses & Settle Up in the Fewest Payments",
  description:
    "Add your group, log who paid for what, and SplitForge works out everyone's balance and the minimum payments to settle up. Equal or weighted shares, 8 currencies, free, no sign-up, 100% client-side.",
  keywords: ["expense splitter","split bills","group expenses","settle up","splitwise alternative","bill splitter","shared expenses calculator"],
  openGraph: {
    title: "SplitForge — Split Group Expenses, Settle in the Fewest Payments",
    description: "Who paid, who owes, and the shortest list of payments to make everyone even. Free, no sign-up, nothing uploaded.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
