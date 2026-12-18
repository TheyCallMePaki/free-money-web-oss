import type { Metadata } from "next";

import { AppShell } from "@/components/layout/AppShell";
import { SoundProvider } from "@/components/sound";
import { getCurrentUser } from "@/lib/auth";
import { getTotalEnergy } from "@/lib/wallet";

import "./globals.css";

export const metadata: Metadata = {
  applicationName: "Reward Arena",
  description: "Premium black and red reward gaming platform for Energy-based games, Missions, Campaigns, Points, Coins, XP, and Rank progression.",
  keywords: ["reward gaming", "missions", "campaigns", "energy games", "rank progression"],
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  openGraph: {
    description: "Play Energy-based games, complete Missions, build Points for Campaign entries, and climb the Season Rank.",
    siteName: "Reward Arena",
    title: "Reward Arena",
    type: "website",
  },
  robots: {
    follow: true,
    index: true,
  },
  title: {
    default: "Reward Arena",
    template: "%s | Reward Arena",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const wallet = user?.wallet
    ? {
        coins: user.wallet.coinBalance,
        energy: getTotalEnergy(user.wallet),
        points: user.wallet.pointBalance,
        xp: user.wallet.xpBalance,
      }
    : null;

  return (
    <html lang="en">
      <body>
        <SoundProvider>
          <AppShell
            user={
              user
                ? {
                    displayName: user.displayName,
                    avatarUrl: user.avatarUrl,
                    role: user.role,
                    username: user.username,
                  }
                : null
            }
            wallet={wallet}
          >
            {children}
          </AppShell>
        </SoundProvider>
      </body>
    </html>
  );
}
