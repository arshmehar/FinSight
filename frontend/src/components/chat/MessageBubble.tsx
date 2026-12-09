// A single chat bubble. Differentiated styling for user vs assistant,
// with metadata badges (query type, time range) and collapsible context.

import { useState } from "react";
import { ChevronDown, User, Sparkles, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import type { ChatMessage } from "../../types";
import { formatCurrency, formatDate, cn } from "../../lib/utils";

interface Props {
  message: ChatMessage;
}

// Metadata per query type: display label, color scheme, and a function
// that produces the correct "N items considered" phrasing.
// Using an explicit type alias instead of Record<> to avoid paste issues
// with angle brackets.
type QueryMeta = {
  label: string;
  color: string;
  contextLabel: (n: number) => string;
};

const QUERY_TYPE_META: { [key: string]: QueryMeta } = {
  aggregate: {
    label: "Stats",
    color: "text-blue-400 bg-blue-400/10 border-blue-400/20",
    contextLabel: (n) => `Top ${n} transactions`,
  },
  category: {
    label: "Category",
    color: "text-emerald-accent bg-emerald-accent/10 border-emerald-accent/20",
    contextLabel: (n) => `${n} related transaction${n !== 1 ? "s" : ""}`,
  },
  comparison: {
    label: "Comparison",
    color: "text-amber-400 bg-amber-400/10 border-amber-400/20",
    contextLabel: (n) => `${n} categor${n !== 1 ? "ies" : "y"}`,
  },
  anomaly: {
    label: "Anomalies",
    color: "text-red-400 bg-red-400/10 border-red-400/20",
    contextLabel: (n) => `${n} unusual transaction${n !== 1 ? "s" : ""}`,
  },
  broad: {
    label: "Overview",
    color: "text-purple-400 bg-purple-400/10 border-purple-400/20",
    contextLabel: (n) => `${n} recent transaction${n !== 1 ? "s" : ""}`,
  },
  filter: {
    label: "Search",
    color: "text-slate-muted bg-midnight-700 border-midnight-600",
    contextLabel: (n) => `${n} matching transaction${n !== 1 ? "s" : ""}`,
  },
};

export function MessageBubble({ message }: Props) {
  const [showContext, setShowContext] = useState(false);
  const isUser = message.role === "user";

  const meta = message.queryType
    ? QUERY_TYPE_META[message.queryType]
    : undefined;
  const contextCount = message.context?.length ?? 0;
  const contextLabel =
    meta?.contextLabel(contextCount) ?? `${contextCount} items`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn("flex gap-2.5", isUser && "flex-row-reverse")}
    >
      {/* Avatar */}
      <div
        className={cn(
          "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5",
          isUser
            ? "bg-midnight-700 text-slate-muted"
            : "bg-emerald-accent/10 text-emerald-accent",
        )}
      >
        {isUser ? <User size={13} /> : <Sparkles size={13} />}
      </div>

      {/* Content */}
      <div className={cn("max-w-[85%]", isUser && "text-right")}>
        <div
          className={cn(
            "inline-block text-sm leading-relaxed px-4 py-2.5 rounded-2xl whitespace-pre-wrap break-words text-left",
            isUser
              ? "bg-emerald-accent text-midnight-900 font-medium rounded-tr-sm"
              : "bg-midnight-800 border border-midnight-600 rounded-tl-sm",
          )}
        >
          {message.content}
        </div>

        {/* Metadata badges */}
        {!isUser && (message.queryType || message.dateRange) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {meta && (
              <span
                className={cn(
                  "text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border",
                  meta.color,
                )}
              >
                {meta.label}
              </span>
            )}
            {message.dateRange && (
              <span className="text-[10px] text-slate-dim flex items-center gap-1 px-2 py-0.5 rounded-md bg-midnight-800 border border-midnight-600">
                <Calendar size={10} />
                {formatDate(message.dateRange[0])} –{" "}
                {formatDate(message.dateRange[1])}
              </span>
            )}
          </div>
        )}

        {/* Expandable context list */}
        {!isUser && message.context && message.context.length > 0 && (
          <div className="mt-2">
            <button
              onClick={() => setShowContext((v) => !v)}
              className="flex items-center gap-1 text-xs text-slate-dim hover:text-slate-muted transition-colors"
            >
              <ChevronDown
                size={12}
                className={cn(
                  "transition-transform",
                  showContext && "rotate-180",
                )}
              />
              {contextLabel}
            </button>

            {showContext && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 space-y-1 overflow-hidden"
              >
                {message.context.slice(0, 10).map((c, idx) => (
                  <div
                    key={`${c.transaction_id ?? c.description}-${idx}`}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-md bg-midnight-800 border border-midnight-600/50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {c.date && (
                        <span className="text-slate-dim font-mono flex-shrink-0">
                          {formatDate(c.date)}
                        </span>
                      )}
                      <span className="text-slate-muted truncate">
                        {c.description}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "font-mono ml-2 flex-shrink-0",
                        c.amount > 0
                          ? "text-emerald-accent"
                          : "text-slate-muted",
                      )}
                    >
                      {c.amount > 0 ? "+" : ""}
                      {formatCurrency(c.amount)}
                    </span>
                  </div>
                ))}
                {message.context.length > 10 && (
                  <div className="text-[10px] text-slate-dim text-center pt-1">
                    + {message.context.length - 10} more
                  </div>
                )}
              </motion.div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
