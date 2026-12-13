import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, CloudUpload, FileUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { foldersApi } from "@/api/folders";
import { useAuth } from "@/app/AuthContext";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/utils/format";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

interface QueueItem {
  localId: string;
  file: File;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

interface UploadDropzoneProps {
  defaultFolderId?: string | null;
  onAllComplete?: () => void;
  hideFolderSelect?: boolean;
}

export function UploadDropzone({
  defaultFolderId = null,
  onAllComplete,
  hideFolderSelect = false,
}: UploadDropzoneProps) {
  const [selectedFolder, setSelectedFolder] = useState<string>(defaultFolderId || "root");
  const [isDragging, setIsDragging] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const { data: folderTree = [] } = useQuery({
    queryKey: ["folders", "tree"],
    queryFn: foldersApi.tree,
    enabled: !hideFolderSelect,
  });

  const enqueueFiles = useCallback((fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;

    const items: QueueItem[] = incoming.map((file) => {
      if (file.size === 0) {
        return {
          localId: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          progress: 0,
          status: "error",
          error: "Empty files cannot be uploaded.",
        };
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return {
          localId: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          progress: 0,
          status: "error",
          error: "Exceeds 50 MB per-file limit.",
        };
      }
      return {
        localId: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        progress: 0,
        status: "queued",
      };
    });

    setQueue((prev) => [...prev, ...items]);
  }, []);

  const startUpload = async () => {
    const pending = queue.filter((q) => q.status === "queued");
    if (!pending.length) return;

    setIsUploading(true);
    let successCount = 0;
    const targetFolder = selectedFolder === "root" ? null : selectedFolder;

    for (const item of pending) {
      setQueue((prev) =>
        prev.map((q) => (q.localId === item.localId ? { ...q, status: "uploading", progress: 5 } : q))
      );

      try {
        await filesApi.upload(item.file, targetFolder, (pct) => {
          setQueue((prev) =>
            prev.map((q) => (q.localId === item.localId ? { ...q, progress: pct } : q))
          );
        });
        successCount += 1;
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId ? { ...q, status: "done", progress: 100 } : q
          )
        );
      } catch (err) {
        const msg = getApiErrorMessage(err, "Upload failed");
        setQueue((prev) =>
          prev.map((q) =>
            q.localId === item.localId ? { ...q, status: "error", error: msg } : q
          )
        );
      }
    }

    setIsUploading(false);

    if (successCount > 0) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["files"] }),
        queryClient.invalidateQueries({ queryKey: ["folders"] }),
        queryClient.invalidateQueries({ queryKey: ["storage-summary"] }),
        refreshUser(),
      ]);
      toast.success(
        successCount === 1
          ? "File uploaded securely to FileVault"
          : `${successCount} files uploaded securely`
      );
      onAllComplete?.();
    }
  };

  const removeQueueItem = (localId: string) => {
    setQueue((prev) => prev.filter((q) => q.localId !== localId));
  };

  const queuedCount = queue.filter((q) => q.status === "queued").length;

  return (
    <div className="space-y-5">
      {!hideFolderSelect && (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <label htmlFor="upload-folder-select" className="text-sm font-medium text-slate-700">
            Destination folder
          </label>
          <select
            id="upload-folder-select"
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            disabled={isUploading}
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/20 sm:w-64"
          >
            <option value="root">My Vault (Root)</option>
            {folderTree.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files) enqueueFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-all",
          isDragging
            ? "border-indigo-500 bg-indigo-50/60"
            : "border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30"
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) enqueueFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
          <CloudUpload className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-slate-900">
          Drop files here, or <span className="text-indigo-600">browse your device</span>
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Images, PDFs, Office docs, code, audio, video & archives up to 50 MB each
        </p>
      </div>

      {queue.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-slate-900">
              Upload queue ({queue.length})
            </h4>
            <div className="flex items-center gap-2">
              {!isUploading && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setQueue([])}
                >
                  Clear all
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={startUpload}
                disabled={isUploading || queuedCount === 0}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4" />
                    Upload {queuedCount > 0 ? `(${queuedCount})` : ""}
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {queue.map((item) => (
              <div
                key={item.localId}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-xs"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-slate-900">{item.file.name}</p>
                    <span className="shrink-0 tabular-nums text-xs text-slate-500">
                      {formatBytes(item.file.size)}
                    </span>
                  </div>
                  {item.status === "uploading" && <Progress value={item.progress} className="h-1.5" />}
                  {item.status === "error" && (
                    <p className="flex items-center gap-1 text-xs text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {item.error}
                    </p>
                  )}
                  {item.status === "done" && (
                    <p className="flex items-center gap-1 text-xs text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      Uploaded
                    </p>
                  )}
                </div>

                {item.status !== "uploading" && (
                  <button
                    type="button"
                    onClick={() => removeQueueItem(item.localId)}
                    className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label="Remove from queue"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
