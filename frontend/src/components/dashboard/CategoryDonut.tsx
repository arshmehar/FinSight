// Donut chart of spending by category. Interactive — clicking a slice
// filters the whole dashboard to that category.

import { useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryStat } from "../../types";
import { getCategoryStyle } from "../../lib/categoryTheme";
import { formatCurrency } from "../../lib/utils";

interface Props {
  data: CategoryStat[];
  selectedCategory: string | null;
  onSelect: (category: string | null) => void;
}

export function CategoryDonut({ data, selectedCategory, onSelect }: Props) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Sum of all expenses (for the center label)
  const total = useMemo(
    () => data.reduce((sum, d) => sum + d.total, 0),
    [data],
  );

  if (data.length === 0) {
    return (
      <div className="card p-6 h-full flex flex-col">
        <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider mb-4">
          By category
        </h3>
        <div className="flex-1 flex items-center justify-center text-slate-dim text-sm">
          No spending data yet
        </div>
      </div>
    );
  }

  return (
    <div className="card p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider">
          By category
        </h3>
        {selectedCategory && (
          <button
            onClick={() => onSelect(null)}
            className="text-xs text-emerald-accent hover:brightness-125 transition-all"
          >
            Clear filter
          </button>
        )}
      </div>

      <div className="flex-1 flex items-center justify-center relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={95}
              strokeWidth={2}
              stroke="#0F1629"
              onMouseEnter={(_, idx) => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={(entry) =>
                onSelect((entry as unknown as { category: string }).category)
              }
            >
              {data.map((entry, idx) => {
                const style = getCategoryStyle(entry.category);
                const isSelected = selectedCategory === entry.category;
                const isHovered = hoveredIndex === idx;
                const dim = selectedCategory && !isSelected;
                return (
                  <Cell
                    key={entry.category}
                    fill={style.color}
                    fillOpacity={dim ? 0.25 : isHovered ? 1 : 0.9}
                    style={{
                      cursor: "pointer",
                      transition: "fill-opacity 0.2s",
                    }}
                  />
                );
              })}
            </Pie>
            <Tooltip
              contentStyle={{
                background: "#0F1629",
                border: "1px solid #1E293B",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              labelStyle={{ color: "#94A3B8" }}
              formatter={(value: number, _name, props) => [
                `${formatCurrency(value)} (${props.payload.percentage}%)`,
                props.payload.category,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-[10px] uppercase tracking-wider text-slate-dim">
            {selectedCategory || "Total"}
          </div>
          <div className="font-mono font-bold text-lg">
            {formatCurrency(
              selectedCategory
                ? (data.find((d) => d.category === selectedCategory)?.total ??
                    0)
                : total,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
