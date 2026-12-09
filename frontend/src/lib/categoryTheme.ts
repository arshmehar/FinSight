// Consistent visual theming for each category.
// Kept in one place so icons and colors stay aligned everywhere
// (table pills, donut chart, filter bar).

import {
  Home,
  ShoppingBasket,
  Utensils,
  Car,
  Plane,
  Play,
  ShoppingBag,
  Zap,
  Heart,
  Film,
  Landmark,
  DollarSign,
  Package,
  type LucideIcon,
} from "lucide-react";

export interface CategoryStyle {
  color: string; // hex — used in charts
  pillClass: string; // Tailwind classes for the table pill
  icon: LucideIcon;
}

// Pre-tuned palette — all mid-tone so they read on dark backgrounds,
// hue-separated so the donut chart reads clearly.
export const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  Housing: {
    color: "#F97316",
    pillClass: "bg-orange-400/10 text-orange-400 border-orange-400/20",
    icon: Home,
  },
  Groceries: {
    color: "#10B981",
    pillClass: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    icon: ShoppingBasket,
  },
  Restaurants: {
    color: "#F59E0B",
    pillClass: "bg-amber-400/10 text-amber-400 border-amber-400/20",
    icon: Utensils,
  },
  Transport: {
    color: "#3B82F6",
    pillClass: "bg-blue-400/10 text-blue-400 border-blue-400/20",
    icon: Car,
  },
  Travel: {
    color: "#06B6D4",
    pillClass: "bg-cyan-400/10 text-cyan-400 border-cyan-400/20",
    icon: Plane,
  },
  Subscriptions: {
    color: "#A855F7",
    pillClass: "bg-purple-400/10 text-purple-400 border-purple-400/20",
    icon: Play,
  },
  Shopping: {
    color: "#EC4899",
    pillClass: "bg-pink-400/10 text-pink-400 border-pink-400/20",
    icon: ShoppingBag,
  },
  Utilities: {
    color: "#EAB308",
    pillClass: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
    icon: Zap,
  },
  Health: {
    color: "#EF4444",
    pillClass: "bg-red-400/10 text-red-400 border-red-400/20",
    icon: Heart,
  },
  Entertainment: {
    color: "#8B5CF6",
    pillClass: "bg-violet-400/10 text-violet-400 border-violet-400/20",
    icon: Film,
  },
  Finance: {
    color: "#64748B",
    pillClass: "bg-slate-400/10 text-slate-400 border-slate-400/20",
    icon: Landmark,
  },
  Income: {
    color: "#22C55E",
    pillClass: "bg-green-400/10 text-green-400 border-green-400/20",
    icon: DollarSign,
  },
  Other: {
    color: "#94A3B8",
    pillClass: "bg-slate-500/10 text-slate-400 border-slate-500/20",
    icon: Package,
  },
};

export function getCategoryStyle(
  category: string | null | undefined,
): CategoryStyle {
  if (!category) return CATEGORY_STYLES.Other;
  return CATEGORY_STYLES[category] ?? CATEGORY_STYLES.Other;
}
