// Horizontal bar chart of top 6 categories. Pairs with the donut.

import type { CategoryStat } from "../../types";
import { getCategoryStyle } from "../../lib/categoryTheme";
import { formatCurrency, cn } from "../../lib/utils";

interface Props {
  data: CategoryStat[];
  selectedCategory: string | null;
  onSelect: (category: string | null) => void;
}

export function TopCategoriesBar({ data, selectedCategory, onSelect }: Props) {
  const top = data.slice(0, 6);
  const maxTotal = top[0]?.total ?? 1;

  if (top.length === 0) {
    return null;
  }

  return (
    <div className="card p-6 h-full flex flex-col">
      <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider mb-4">
        Top categories
      </h3>

      <div className="space-y-3 flex-1">
        {top.map((cat) => {
          const style = getCategoryStyle(cat.category);
          const Icon = style.icon;
          const widthPct = (cat.total / maxTotal) * 100;
          const isSelected = selectedCategory === cat.category;
          const dim = selectedCategory && !isSelected;

          return (
            <button
              key={cat.category}
              onClick={() => onSelect(isSelected ? null : cat.category)}
              className={cn(
                "w-full text-left group transition-all duration-200",
                dim && "opacity-40",
              )}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <div
                    className="w-5 h-5 rounded-md flex items-center justify-center"
                    style={{
                      backgroundColor: `${style.color}1A`,
                      color: style.color,
                    }}
                  >
                    <Icon size={11} strokeWidth={2.5} />
                  </div>
                  <span className="text-xs font-medium">{cat.category}</span>
                </div>
                <span className="text-xs font-mono text-slate-muted">
                  {formatCurrency(cat.total)}
                </span>
              </div>
              <div className="h-1.5 bg-midnight-700 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: style.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
