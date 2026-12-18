import {
  Activity,
  BadgeCheck,
  CirclePlay,
  Flame,
  Gamepad2,
  Gift,
  ShoppingBag,
  Medal,
  ShieldCheck,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { economyDefaults } from "@/lib/economy";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { href: "/", label: "Home", icon: Activity },
  { href: "/earn", label: "Rewards", icon: CirclePlay },
  { href: "/store/energy", label: "Energy Store", icon: ShoppingBag },
  { href: "/games", label: "Games", icon: Gamepad2 },
  { href: "/missions", label: "Missions", icon: Target },
  { href: "/campaigns", label: "Campaigns", icon: Gift },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/wallet", label: "Wallet", icon: BadgeCheck },
  { href: "/profile", label: "Profile", icon: ShieldCheck },
  { href: "/winner-history", label: "Winner History", icon: Medal },
  { href: "/admin", label: "Admin", icon: Sparkles },
];

export const walletPreview = {
  energy: 14,
  energyMax: economyDefaults.maxUsableEnergyPerDay,
  coins: 1280,
  points: 930,
  xp: 6420,
  level: 8,
  energyShards: 2,
};

export const campaigns = [
  {
    title: "Daily Boost Campaign",
    type: "Daily",
    description: "Enter with Points for a virtual reward spotlight.",
    cost: economyDefaults.dailyCampaignEntryCost,
    endsIn: "06:18:42",
    prize: "Daily Champion Badge",
    entries: 2,
    maxEntries: 3,
    status: "Active",
  },
  {
    title: "Weekly Arena Campaign",
    type: "Weekly",
    description: "Enter with Points for weekly virtual reward entries.",
    cost: economyDefaults.weeklyCampaignEntryCost,
    endsIn: "3d 12h",
    prize: "Seven-Day XP Boost",
    entries: 1,
    maxEntries: 5,
    status: "Active",
  },
  {
    title: "Monthly Season Campaign",
    type: "Monthly",
    description: "Season-long entries for a premium cosmetic bundle.",
    cost: economyDefaults.monthlyCampaignEntryCost,
    endsIn: "Preview",
    prize: "Season Cosmetic Bundle",
    entries: 0,
    maxEntries: 10,
    status: "Draft",
  },
];

export const missions = [
  {
    title: "Play 3 quick rounds",
    description: "Complete three game sessions today.",
    reward: "+20 XP",
    progress: 67,
    icon: Swords,
  },
  {
    title: "Claim daily Energy",
    description: "Keep your streak active.",
    reward: "+10 Energy",
    progress: 100,
    icon: Zap,
  },
  {
    title: "Enter a Campaign",
    description: "Use Points on one active Campaign entry.",
    reward: "+15 XP",
    progress: 0,
    icon: Gift,
  },
];

export const games = [
  {
    title: "Pulse Runner",
    description: "Fast reflex lanes with streak-based rewards.",
    energyCost: 1,
    minLevel: 1,
    status: "Ready",
    accent: "from-red-500/30 to-rose-500/10",
  },
  {
    title: "Neon Match",
    description: "Pattern rounds built for short mobile sessions.",
    energyCost: 1,
    minLevel: 1,
    status: "Ready",
    accent: "from-cyan-400/20 to-red-500/10",
  },
  {
    title: "Rank Rush",
    description: "Combo timing and score climbs for XP progress.",
    energyCost: 2,
    minLevel: 2,
    status: "Level 2+",
    accent: "from-violet-400/20 to-red-500/10",
  },
  {
    title: "Arena Flow",
    description: "Season practice mode with Coins and XP pacing.",
    energyCost: 2,
    minLevel: 3,
    status: "Preview",
    accent: "from-amber-300/20 to-red-500/10",
  },
];

export const leaderboard = [
  { rank: 1, player: "NovaRift", level: 14, xp: 18420, streak: 18 },
  { rank: 2, player: "CrimsonRay", level: 13, xp: 17680, streak: 15 },
  { rank: 3, player: "PulseMode", level: 12, xp: 16890, streak: 14 },
  { rank: 4, player: "NightArc", level: 11, xp: 15340, streak: 10 },
  { rank: 5, player: "Redline", level: 10, xp: 14920, streak: 9 },
];

export const winnerHistory = [
  {
    campaign: "Daily Boost Campaign",
    player: "CrimsonRay",
    prize: "Daily Champion Badge",
    status: "Delivered",
  },
  {
    campaign: "Weekly Arena Campaign",
    player: "NightArc",
    prize: "Seven-Day XP Boost",
    status: "Approved",
  },
  {
    campaign: "Season Preview",
    player: "NovaRift",
    prize: "Badge Set",
    status: "Delivered",
  },
];

export const adminStats = [
  { label: "Active Users", value: "1,248", delta: "+8.4%" },
  { label: "Energy Used Today", value: "8,920", delta: "+12.1%" },
  { label: "Campaign Entries", value: "416", delta: "+5.6%" },
  { label: "Open Flags", value: "7", delta: "Review" },
];

export const streak = {
  days: 6,
  nextReward: "Profile title",
  progress: 86,
  icon: Flame,
};
