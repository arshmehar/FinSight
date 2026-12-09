// Line chart of daily expenses over time. Uses Recharts, which renders to
// SVG and adapts nicely to dark backgrounds.

import { useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import type { Transaction } from "../../types";
import { formatCurrency, formatDate } from "../../lib/utils";

interface SpendingChartProps {
  transactions: Transaction[];
}

export function SpendingChart({ transactions }: SpendingChartProps) {
  // Aggregate expenses by day. useMemo prevents recomputation on every render.
  const chartData = useMemo(() => {
    const byDate = new Map<string, number>();

    for (const t of transactions) {
      if (t.amount >= 0) continue; // only count expenses
      const existing = byDate.get(t.date) ?? 0;
      byDate.set(t.date, existing + Math.abs(t.amount));
    }

    // Sort chronologically, not reverse
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({
        date,
        amount: Math.round(amount * 100) / 100,
      }));
  }, [transactions]);

  if (chartData.length === 0) {
    return (
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider mb-4">
          Spending over time
        </h3>
        <div className="h-48 flex items-center justify-center text-slate-dim text-sm">
          No expense data yet
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider">
          Spending over time
        </h3>
        <span className="text-xs text-slate-dim font-mono">
          {chartData.length} days
        </span>
      </div>

      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
          >
            <defs>
              <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={1} />
                <stop offset="100%" stopColor="#10B981" stopOpacity={0.3} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#1E293B"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              stroke="#64748B"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(d) => formatDate(d)}
            />
            <YAxis
              stroke="#64748B"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `$${v}`}
            />
            <Tooltip
              contentStyle={{
                background: "#0F1629",
                border: "1px solid #1E293B",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              labelStyle={{ color: "#94A3B8", marginBottom: "4px" }}
              formatter={(value: number) => [formatCurrency(value), "Spent"]}
              labelFormatter={(label: string) => formatDate(label, true)}
            />
            <Line
              type="monotone"
              dataKey="amount"
              stroke="url(#spendGradient)"
              strokeWidth={2}
              dot={{ fill: "#10B981", r: 3 }}
              activeDot={{ r: 5, fill: "#10B981" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
