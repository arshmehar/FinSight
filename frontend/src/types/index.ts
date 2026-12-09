// Shared TypeScript types mirroring the backend API shapes.

export interface Transaction {
  id: number;
  date: string;
  description: string;
  amount: number;
  category: string | null;
  created_at: string;
}

export interface RetrievedContext {
  transaction_id: number | null;
  date: string;
  amount: number;
  description: string;
  distance: number | null;
  category?: string | null;
}

export interface ChatResponse {
  question: string;
  answer: string;
  query_type: string;
  date_range: [string, string] | null;
  context_used: RetrievedContext[];
}

export interface UploadResponse {
  inserted: number;
  source_file: string;
  embeddings_created: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  queryType?: string;
  dateRange?: [string, string] | null;
  context?: RetrievedContext[];
  timestamp: number;
}

// --- New in Phase 6 ---

export interface CategoryStat {
  category: string;
  total: number;
  count: number;
  percentage: number;
}

export interface MonthlyComparison {
  current: {
    transaction_count: number;
    total_income: number;
    total_expenses: number;
    net: number;
  };
  previous: {
    transaction_count: number;
    total_income: number;
    total_expenses: number;
    net: number;
  };
  changes: {
    income: number | null;
    expenses: number | null;
    net: number | null;
  };
}

export interface Insight {
  title: string;
  body: string;
  tone: "positive" | "warning" | "neutral";
}
