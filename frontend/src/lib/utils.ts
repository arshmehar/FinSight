// Small utility functions used across components.

import { clsx, type ClassValue } from "clsx";

/**
 * Combine Tailwind classes conditionally.
 * Usage: cn("base-class", condition && "conditional-class", props.className)
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Format a number as USD currency.
 * Uses tabular figures so amounts line up in columns.
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format an ISO date string as "Mar 15" or "Mar 15, 2025".
 */
export function formatDate(isoDate: string, showYear = false): string {
  const d = new Date(isoDate);
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
  };
  if (showYear) opts.year = "numeric";
  return d.toLocaleDateString("en-US", opts);
}

/**
 * Generate a simple unique id for client-side lists (messages, etc.)
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}
