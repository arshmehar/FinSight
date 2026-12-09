// Three summary cards with animated counters and vs-last-month indicators.

import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { Transaction, MonthlyComparison } from "../../types";
import { cn } from "../../lib/utils";
import { AnimatedNumber } from "../ui/AnimatedNumber";

interface SummaryCardsProps {
  transactions: Transaction[];
  comparison: MonthlyComparison | null;
}

export function SummaryCards({ transactions, comparison }: SummaryCardsProps) {
  const income = transactions
    .filter((t) => t.amount > 0)
    .reduce((s, t) => s + t.amount, 0);
  const expenses = transactions
    .filter((t) => t.amount < 0)
    .reduce((s, t) => s + Math.abs(t.amount), 0);
  const net = income - expenses;

  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard
        label="Income"
        value={income}
        change={comparison?.changes.income ?? null}
        icon={<TrendingUp size={18} />}
        accent="emerald"
      />
      <StatCard
        label="Expenses"
        value={expenses}
        change={comparison?.changes.expenses ?? null}
        invertChange
        icon={<TrendingDown size={18} />}
        accent="red"
      />
      <StatCard
        label="Net"
        value={net}
        change={comparison?.changes.net ?? null}
        icon={<Wallet size={18} />}
        accent={net >= 0 ? "emerald" : "red"}
        highlight
      />
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number;
  change: number | null;
  icon: React.ReactNode;
  accent: "emerald" | "red";
  highlight?: boolean;
  invertChange?: boolean;
}

function StatCard({
  label,
  value,
  change,
  icon,
  accent,
  highlight,
  invertChange,
}: StatCardProps) {
  const accentColor =
    accent === "emerald" ? "text-emerald-accent" : "text-red-400";
  const iconBg =
    accent === "emerald" ? "bg-emerald-accent/10" : "bg-red-400/10";

  let changeGood = false;
  if (change !== null) {
    changeGood = invertChange ? change <= 0 : change >= 0;
  }

  return (
    <div
      className={cn(
        "card p-5 relative overflow-hidden transition-all duration-200",
        highlight && "ring-1 ring-emerald-accent/20",
      )}
    >
      {highlight && (
        <div className="absolute -top-8 -right-8 w-24 h-24 bg-emerald-accent/10 rounded-full blur-2xl pointer-events-none" />
      )}

      <div className="flex items-center justify-between mb-3 relative">
        <span className="text-xs font-medium text-slate-muted uppercase tracking-wider">
          {label}
        </span>
        <div
          className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center",
            iconBg,
            accentColor,
          )}
        >
          {icon}
        </div>
      </div>

      <div className="font-mono text-2xl font-bold tracking-tight relative mb-2">
        <AnimatedNumber value={value} />
      </div>

      {change !== null && (
        <div className="flex items-center gap-1 text-xs">
          <div
            className={cn(
              "flex items-center gap-0.5 font-medium",
              changeGood ? "text-emerald-accent" : "text-red-400",
            )}
          >
            {change >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
            {Math.abs(change)}%
          </div>
          <span className="text-slate-dim">vs last month</span>
        </div>
      )}
    </div>
  );
}
