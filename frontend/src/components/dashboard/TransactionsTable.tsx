// Transactions table with category pills, category filter, and text search.

import {
  ArrowDownRight,
  ArrowUpRight,
  FileSearch,
  type LucideIcon,
} from "lucide-react";
import type { Transaction } from "../../types";
import { formatCurrency, formatDate, cn } from "../../lib/utils";
import { getCategoryStyle } from "../../lib/categoryTheme";

interface TransactionsTableProps {
  transactions: Transaction[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
  /** Text search query from the parent. Empty string means "no filter". */
  searchQuery: string;
}

export function TransactionsTable({
  transactions,
  selectedCategory,
  onSelectCategory,
  searchQuery,
}: TransactionsTableProps) {
  // Compose the two filters together
  const query = searchQuery.trim().toLowerCase();
  const filtered = transactions.filter((t) => {
    if (selectedCategory && t.category !== selectedCategory) return false;
    if (!query) return true;

    // Match against description, category, or the raw amount string
    const description = t.description.toLowerCase();
    const category = (t.category ?? "").toLowerCase();
    const amountStr = Math.abs(t.amount).toFixed(2);
    return (
      description.includes(query) ||
      category.includes(query) ||
      amountStr.includes(query)
    );
  });

  if (transactions.length === 0) {
    return (
      <div className="card p-16 text-center">
        <div className="w-12 h-12 rounded-xl bg-midnight-700 mx-auto mb-4 flex items-center justify-center">
          <FileSearch size={22} className="text-slate-dim" />
        </div>
        <p className="text-slate-muted font-medium">No transactions yet</p>
        <p className="text-slate-dim text-sm mt-1">
          Upload a CSV to see your data come alive
        </p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="px-6 py-4 border-b border-midnight-600 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider">
            Transactions
          </h3>
          {selectedCategory && (
            <button
              onClick={() => onSelectCategory(null)}
              className="text-xs text-emerald-accent hover:brightness-125 transition-all"
            >
              × {selectedCategory} filter
            </button>
          )}
        </div>
        <span className="text-xs text-slate-dim font-mono">
          {filtered.length}{" "}
          {filtered.length === transactions.length ? "total" : "shown"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-slate-dim text-sm">
          No transactions match your filters
        </div>
      ) : (
        <div className="max-h-[calc(100vh-36rem)] overflow-y-auto">
          <table className="w-full">
            <thead className="bg-midnight-800 sticky top-0 z-10">
              <tr>
                <th className="text-left text-xs font-medium text-slate-muted uppercase tracking-wider px-6 py-3">
                  Date
                </th>
                <th className="text-left text-xs font-medium text-slate-muted uppercase tracking-wider px-6 py-3">
                  Description
                </th>
                <th className="text-left text-xs font-medium text-slate-muted uppercase tracking-wider px-6 py-3">
                  Category
                </th>
                <th className="text-right text-xs font-medium text-slate-muted uppercase tracking-wider px-6 py-3">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const isIncome = t.amount > 0;
                const style = getCategoryStyle(t.category);
                return (
                  <tr
                    key={t.id}
                    className="border-t border-midnight-600/50 hover:bg-midnight-700/50 transition-colors duration-100"
                  >
                    <td className="px-6 py-3 text-sm text-slate-muted font-mono whitespace-nowrap">
                      {formatDate(t.date)}
                    </td>
                    <td className="px-6 py-3 text-sm">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            "w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0",
                            isIncome
                              ? "bg-emerald-accent/10 text-emerald-accent"
                              : "bg-red-400/10 text-red-400",
                          )}
                        >
                          {isIncome ? (
                            <ArrowUpRight size={12} />
                          ) : (
                            <ArrowDownRight size={12} />
                          )}
                        </div>
                        <span className="text-slate-text">{t.description}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3">
                      {t.category && (
                        <button
                          onClick={() =>
                            onSelectCategory(
                              selectedCategory === t.category
                                ? null
                                : t.category,
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-medium",
                            "transition-all duration-150 hover:brightness-125",
                            style.pillClass,
                          )}
                        >
                          <CategoryIcon icon={style.icon} />
                          {t.category}
                        </button>
                      )}
                    </td>
                    <td
                      className={cn(
                        "px-6 py-3 text-right font-mono font-medium whitespace-nowrap",
                        isIncome ? "text-emerald-accent" : "text-slate-text",
                      )}
                    >
                      {isIncome ? "+" : ""}
                      {formatCurrency(t.amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CategoryIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon size={10} strokeWidth={2.5} />;
}
