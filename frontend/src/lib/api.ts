// API client. One place for every backend call.

import type {
  Transaction,
  ChatResponse,
  UploadResponse,
  CategoryStat,
  MonthlyComparison,
  Insight,
} from "../types";

const API_BASE = "http://localhost:8000";
const CHAT_TIMEOUT_MS = 180_000;

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadCSV(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/transactions/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ detail: "Upload failed" }));
    throw new Error(errorData.detail || "Upload failed");
  }

  return res.json();
}

export async function fetchTransactions(limit = 500): Promise<Transaction[]> {
  const res = await fetch(`${API_BASE}/transactions/?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch transactions");
  return res.json();
}

export async function askQuestion(
  question: string,
  nContext = 15,
): Promise<ChatResponse> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE}/chat/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, n_context: nContext }),
      },
      CHAT_TIMEOUT_MS,
    );

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ detail: "Chat failed" }));
      throw new Error(errorData.detail || "Chat failed");
    }

    return res.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "The model is taking longer than expected. This usually happens on the first question — try again.",
      );
    }
    throw err;
  }
}

export function warmupLLM(): void {
  fetch(`${API_BASE}/chat/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "hello", n_context: 1 }),
  }).catch(() => {});
}

export async function fetchCategoryStats(): Promise<CategoryStat[]> {
  const res = await fetch(`${API_BASE}/stats/categories`);
  if (!res.ok) throw new Error("Failed to fetch category stats");
  return res.json();
}

export async function fetchMonthlyComparison(): Promise<MonthlyComparison> {
  const res = await fetch(`${API_BASE}/stats/monthly-comparison`);
  if (!res.ok) throw new Error("Failed to fetch monthly comparison");
  return res.json();
}

/** Wipe every transaction from the backend. Used by the reset button. */
export async function clearAllTransactions(): Promise<{ deleted: number }> {
  const res = await fetch(`${API_BASE}/transactions/`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to clear transactions");
  return res.json();
}

/**
 * AI-generated insights. Logs failures to console so we can diagnose
 * whether the LLM timed out, errored, or simply returned nothing usable.
 */
export async function fetchInsights(): Promise<Insight[]> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE}/insights/`,
      { method: "GET" },
      CHAT_TIMEOUT_MS,
    );
    if (!res.ok) {
      console.warn("[insights] endpoint returned non-OK:", res.status);
      return [];
    }
    const data = await res.json();
    const items = data.insights ?? [];
    if (items.length === 0) {
      console.warn(
        "[insights] backend returned 0 insights — check uvicorn logs for parse failures",
      );
    }
    return items;
  } catch (err) {
    console.warn("[insights] fetch failed:", err);
    return [];
  }
}
