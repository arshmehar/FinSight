// Top bar with logo, reset button, and upload button.

import { useState } from "react";
import { TrendingUp, Upload, Trash2, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { clearAllTransactions } from "../../lib/api";

interface TopBarProps {
  onUploadClick: () => void;
  onResetSuccess: () => void;
  hasTransactions: boolean;
}

export function TopBar({
  onUploadClick,
  onResetSuccess,
  hasTransactions,
}: TopBarProps) {
  const [confirming, setConfirming] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    setResetting(true);
    try {
      const res = await clearAllTransactions();
      toast.success(`Cleared ${res.deleted} transactions`);
      onResetSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setResetting(false);
      setConfirming(false);
    }
  }

  return (
    <header className="border-b border-midnight-600 bg-midnight-800/50 backdrop-blur-sm sticky top-0 z-40">
      <div className="px-6 py-3 flex items-center justify-between">
        {/* Logo + name */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-accent to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-glow">
            <TrendingUp
              size={18}
              className="text-midnight-900"
              strokeWidth={2.5}
            />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">FinSight AI</h1>
            <p className="text-xs text-slate-muted -mt-0.5">
              Personal finance, intelligent
            </p>
          </div>
        </div>

        {/* Right side buttons */}
        <div className="flex items-center gap-2">
          {/* Reset — two-step: first click asks for confirmation, second click executes */}
          {hasTransactions &&
            (confirming ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-muted">
                  Really clear all data?
                </span>
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="bg-red-500 hover:bg-red-600 text-white text-sm font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {resetting ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} strokeWidth={2.5} />
                  )}
                  Confirm
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={resetting}
                  className="btn-ghost !py-2 text-sm"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirming(true)}
                className="btn-ghost flex items-center gap-2 text-sm"
                title="Clear all transactions"
              >
                <Trash2 size={13} strokeWidth={2.5} />
                Reset
              </button>
            ))}

          <button
            onClick={onUploadClick}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Upload size={14} strokeWidth={2.5} />
            Upload CSV
          </button>
        </div>
      </div>
    </header>
  );
}
