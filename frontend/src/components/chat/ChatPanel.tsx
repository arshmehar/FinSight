// The right-side chat panel. Stays visible at all times.
// Internal state holds the conversation history.

import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, Loader2 } from "lucide-react";
import { askQuestion } from "../../lib/api";
import { generateId, cn } from "../../lib/utils";
import { MessageBubble } from "./MessageBubble";
import type { ChatMessage } from "../../types";

const SUGGESTED_PROMPTS = [
  "How much did I spend on food?",
  "What are my largest expenses?",
  "Did I earn more than I spent?",
  "Show my spending by category",
];

export function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const send = async (question: string) => {
    if (!question.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: question,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await askQuestion(question);
      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: res.answer,
        queryType: res.query_type,
        dateRange: res.date_range,
        context: res.context_used,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: `Error: ${err instanceof Error ? err.message : "Failed to get response"}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-midnight-600 bg-midnight-800/30">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-accent/10 flex items-center justify-center">
            <Sparkles size={14} className="text-emerald-accent" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Ask FinSight</h2>
            <p className="text-xs text-slate-muted -mt-0.5">
              Powered by local LLM
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-5 py-6 space-y-4"
      >
        {messages.length === 0 ? (
          <EmptyState onSelect={send} disabled={loading} />
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-slate-muted text-sm pl-1">
                <Loader2
                  size={14}
                  className="animate-spin text-emerald-accent"
                />
                <span>Thinking...</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-midnight-600 bg-midnight-800/30"
      >
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your finances..."
            disabled={loading}
            className={cn(
              "flex-1 bg-midnight-700 border border-midnight-600 rounded-lg",
              "px-4 py-2.5 text-sm placeholder:text-slate-dim",
              "focus:outline-none focus:border-emerald-accent/50 focus:ring-1 focus:ring-emerald-accent/30",
              "transition-all duration-200",
              "disabled:opacity-50",
            )}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="btn-primary !px-3 !py-2.5"
            aria-label="Send"
          >
            <Send size={16} strokeWidth={2.5} />
          </button>
        </div>
      </form>
    </div>
  );
}

function EmptyState({
  onSelect,
  disabled,
}: {
  onSelect: (q: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-4">
      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-accent/20 to-emerald-accent/5 flex items-center justify-center mb-4 border border-emerald-accent/20">
        <Sparkles size={22} className="text-emerald-accent" />
      </div>
      <h3 className="text-base font-semibold mb-1">
        What would you like to know?
      </h3>
      <p className="text-sm text-slate-muted mb-6">
        Ask questions in natural language
      </p>

      <div className="w-full space-y-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            onClick={() => onSelect(prompt)}
            disabled={disabled}
            className={cn(
              "w-full text-left text-sm px-3 py-2.5 rounded-lg",
              "bg-midnight-800 hover:bg-midnight-700",
              "border border-midnight-600 hover:border-slate-dim",
              "text-slate-muted hover:text-slate-text",
              "transition-all duration-200",
              "disabled:opacity-50 disabled:cursor-not-allowed",
            )}
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
