// Root component. Top-level state: transactions, stats, comparison,
// selected category filter, text search, insights refresh key.

import { useEffect, useMemo, useState } from "react";
import { Toaster } from "react-hot-toast";
import { TopBar } from "./components/layout/TopBar";
import { SummaryCards } from "./components/dashboard/SummaryCards";
import { SpendingChart } from "./components/dashboard/SpendingChart";
import { TransactionsTable } from "./components/dashboard/TransactionsTable";
import { UploadModal } from "./components/dashboard/UploadModal";
import { CategoryDonut } from "./components/dashboard/CategoryDonut";
import { TopCategoriesBar } from "./components/dashboard/TopCategoriesBar";
import { InsightsStrip } from "./components/dashboard/InsightsStrip";
import { SmartSearch } from "./components/dashboard/SmartSearch";
import { ChatPanel } from "./components/chat/ChatPanel";
import {
  fetchTransactions,
  fetchCategoryStats,
  fetchMonthlyComparison,
  warmupLLM,
} from "./lib/api";
import type { Transaction, CategoryStat, MonthlyComparison } from "./types";

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStat[]>([]);
  const [comparison, setComparison] = useState<MonthlyComparison | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [insightsKey, setInsightsKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    async function loadAll() {
      const [tx, cats, comp] = await Promise.allSettled([
        fetchTransactions(),
        fetchCategoryStats(),
        fetchMonthlyComparison(),
      ]);
      if (ignore) return;
      if (tx.status === "fulfilled") setTransactions(tx.value);
      if (cats.status === "fulfilled") setCategoryStats(cats.value);
      if (comp.status === "fulfilled") setComparison(comp.value);
    }

    loadAll();
    warmupLLM();

    return () => {
      ignore = true;
    };
  }, []);

  async function refreshAll() {
    const [tx, cats, comp] = await Promise.allSettled([
      fetchTransactions(),
      fetchCategoryStats(),
      fetchMonthlyComparison(),
    ]);
    if (tx.status === "fulfilled") setTransactions(tx.value);
    if (cats.status === "fulfilled") setCategoryStats(cats.value);
    if (comp.status === "fulfilled") setComparison(comp.value);
    setInsightsKey((k) => k + 1);
  }

  // After reset: clear frontend state immediately (don't wait for a re-fetch
  // roundtrip — the UI should feel instant), then also refresh in case anything
  // else is going on on the backend.
  function handleResetSuccess() {
    setTransactions([]);
    setCategoryStats([]);
    setComparison(null);
    setSelectedCategory(null);
    setSearchQuery("");
    setInsightsKey((k) => k + 1);
  }

  const filteredCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (selectedCategory && t.category !== selectedCategory) return false;
      if (!q) return true;
      const description = t.description.toLowerCase();
      const category = (t.category ?? "").toLowerCase();
      const amountStr = Math.abs(t.amount).toFixed(2);
      return (
        description.includes(q) || category.includes(q) || amountStr.includes(q)
      );
    }).length;
  }, [transactions, selectedCategory, searchQuery]);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#0F1629",
            color: "#F1F5F9",
            border: "1px solid #1E293B",
          },
        }}
      />

      <TopBar
        onUploadClick={() => setUploadOpen(true)}
        onResetSuccess={handleResetSuccess}
        hasTransactions={transactions.length > 0}
      />

      <div className="flex-1 min-h-0 grid grid-cols-[1fr_420px]">
        <main className="overflow-y-auto px-6 py-6 space-y-5">
          {transactions.length > 0 && (
            <InsightsStrip refreshKey={insightsKey} />
          )}

          <SummaryCards transactions={transactions} comparison={comparison} />

          <div className="grid grid-cols-2 gap-4">
            <CategoryDonut
              data={categoryStats}
              selectedCategory={selectedCategory}
              onSelect={setSelectedCategory}
            />
            <TopCategoriesBar
              data={categoryStats}
              selectedCategory={selectedCategory}
              onSelect={setSelectedCategory}
            />
          </div>

          <SpendingChart transactions={transactions} />

          {transactions.length > 0 && (
            <SmartSearch
              value={searchQuery}
              onChange={setSearchQuery}
              resultCount={filteredCount}
            />
          )}

          <TransactionsTable
            transactions={transactions}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
          />
        </main>

        <aside className="border-l border-midnight-600 bg-midnight-800/30 overflow-hidden">
          <ChatPanel />
        </aside>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={refreshAll}
      />
    </div>
  );
}
