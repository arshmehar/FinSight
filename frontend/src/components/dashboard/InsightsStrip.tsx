// AI-generated insights, shown as a horizontal strip of colored cards at
// the top of the dashboard. The LLM call can take 10-30 seconds so we
// show skeleton placeholders while it runs.

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  TrendingUp,
  AlertCircle,
  Info,
  RefreshCw,
} from "lucide-react";
import { fetchInsights } from "../../lib/api";
import { Skeleton } from "../ui/Skeleton";
import { cn } from "../../lib/utils";
import type { Insight } from "../../types";

// Per-tone icon + accent color scheme
const TONE_STYLES: Record<
  Insight["tone"],
  { icon: typeof TrendingUp; color: string; accent: string }
> = {
  positive: {
    icon: TrendingUp,
    color: "text-emerald-accent",
    accent:
      "from-emerald-accent/20 to-emerald-accent/5 border-emerald-accent/20",
  },
  warning: {
    icon: AlertCircle,
    color: "text-amber-400",
    accent: "from-amber-400/20 to-amber-400/5 border-amber-400/20",
  },
  neutral: {
    icon: Info,
    color: "text-blue-400",
    accent: "from-blue-400/20 to-blue-400/5 border-blue-400/20",
  },
};

interface Props {
  /** Increment this to force a refetch — e.g. after a CSV upload. */
  refreshKey: number;
}

export function InsightsStrip({ refreshKey }: Props) {
  const [insights, setInsights] = useState<Insight[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function load() {
      setLoading(true);
      const result = await fetchInsights();
      if (!ignore) {
        setInsights(result);
        setLoading(false);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  // Hide the section entirely if generation failed or returned nothing
  if (!loading && (insights === null || insights.length === 0)) {
    return null;
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-emerald-accent/20 to-emerald-accent/5 border border-emerald-accent/20 flex items-center justify-center">
            <Sparkles size={11} className="text-emerald-accent" />
          </div>
          <h3 className="text-sm font-semibold text-slate-muted uppercase tracking-wider">
            AI Insights
          </h3>
        </div>
        {loading && (
          <div className="flex items-center gap-1.5 text-xs text-slate-dim">
            <RefreshCw size={11} className="animate-spin" />
            Analyzing
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-3">
        {loading ? (
          // Skeleton cards — four to match the expected count
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card p-4">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-3 w-full mb-1.5" />
              <Skeleton className="h-3 w-5/6" />
            </div>
          ))
        ) : (
          <AnimatePresence>
            {insights!.map((insight, i) => {
              const style = TONE_STYLES[insight.tone];
              const Icon = style.icon;
              return (
                <motion.div
                  key={`${insight.title}-${i}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08, duration: 0.3 }}
                  className={cn(
                    "card p-4 bg-gradient-to-br border",
                    style.accent,
                  )}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Icon size={12} className={style.color} strokeWidth={2.5} />
                    <h4
                      className={cn(
                        "text-xs font-semibold uppercase tracking-wider",
                        style.color,
                      )}
                    >
                      {insight.title}
                    </h4>
                  </div>
                  <p className="text-sm text-slate-text leading-snug">
                    {insight.body}
                  </p>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}
