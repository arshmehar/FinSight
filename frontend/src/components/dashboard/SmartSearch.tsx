// Instant text filter for the transactions table.
// Matches against description, category, and raw amount string.
// Returns null when input is empty, so callers know to show everything.

import { Search, X } from "lucide-react";
import { cn } from "../../lib/utils";

interface Props {
  value: string;
  onChange: (v: string) => void;
  resultCount: number;
}

export function SmartSearch({ value, onChange, resultCount }: Props) {
  const active = value.trim().length > 0;

  return (
    <div className="relative">
      <Search
        size={15}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-dim pointer-events-none"
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search transactions..."
        className={cn(
          "w-full bg-midnight-800 border border-midnight-600 rounded-lg",
          "pl-9 pr-20 py-2 text-sm placeholder:text-slate-dim",
          "focus:outline-none focus:border-emerald-accent/40 focus:ring-1 focus:ring-emerald-accent/20",
          "transition-all duration-200",
        )}
      />
      {active && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          <span className="text-[10px] text-slate-dim font-mono">
            {resultCount}
          </span>
          <button
            onClick={() => onChange("")}
            className="text-slate-dim hover:text-slate-text transition-colors p-1"
            aria-label="Clear search"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
