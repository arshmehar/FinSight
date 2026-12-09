// Upload modal with drag-and-drop. Opens when the user clicks Upload CSV.

import { useState, useRef, useCallback } from "react";
import { X, Upload, FileText, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "react-hot-toast";
import { uploadCSV } from "../../lib/api";
import { cn } from "../../lib/utils";

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function UploadModal({ open, onClose, onSuccess }: UploadModalProps) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.endsWith(".csv")) {
        toast.error("Please upload a .csv file");
        return;
      }

      setUploading(true);
      try {
        const result = await uploadCSV(file);
        toast.success(`Imported ${result.inserted} transactions`);
        onSuccess();
        onClose();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [onSuccess, onClose],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-md"
          >
            <div className="card p-6 shadow-2xl">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold">Upload transactions</h2>
                  <p className="text-sm text-slate-muted mt-0.5">
                    Drop a CSV from your bank
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="text-slate-muted hover:text-slate-text transition-colors"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && inputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200",
                  dragging
                    ? "border-emerald-accent bg-emerald-accent/5"
                    : "border-midnight-600 hover:border-slate-dim",
                  uploading && "pointer-events-none opacity-50",
                )}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleChange}
                  className="hidden"
                />

                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2
                      size={36}
                      className="text-emerald-accent animate-spin"
                    />
                    <p className="text-sm text-slate-muted">Processing...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-midnight-700 flex items-center justify-center">
                      <Upload size={22} className="text-emerald-accent" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Drop your CSV here</p>
                      <p className="text-xs text-slate-muted mt-1">
                        or click to browse
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-dim">
                <FileText size={12} />
                <span>Supports standard bank CSV exports</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
