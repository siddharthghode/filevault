import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, HardDrive, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { storageApi } from "@/api/storage";
import { useAuth } from "@/app/AuthContext";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { StorageMeter } from "@/components/StorageMeter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type FileItem } from "@/types/api";
import { CATEGORY_COLORS, CATEGORY_LABELS, formatBytes } from "@/utils/format";

export function StorageUsagePage() {
  const [deletingFile, setDeletingFile] = useState<FileItem | null>(null);
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  const { data: summary, isLoading } = useQuery({
    queryKey: ["storage-summary"],
    queryFn: storageApi.summary,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => filesApi.delete(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["storage-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["files"] }),
        refreshUser(),
      ]);
      toast.success("File deleted and storage freed");
      setDeletingFile(null);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to delete file"));
    },
  });

  if (isLoading || !summary) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const barData = summary.breakdown.map((item) => ({
    name: CATEGORY_LABELS[item.category],
    bytes: item.total_bytes,
    count: item.count,
    color: CATEGORY_COLORS[item.category],
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Storage Usage</h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor your quota utilization, category breakdown, and largest stored objects.
        </p>
      </div>

      {/* Quota Summary Card */}
      <Card>
        <CardContent className="p-6">
          <div className="grid gap-6 md:grid-cols-3 md:items-center">
            <div className="md:col-span-2">
              <StorageMeter
                usedBytes={summary.storage_used_bytes}
                quotaBytes={summary.storage_quota_bytes}
                percent={summary.storage_used_percent}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
              <div>
                <p className="text-xs text-slate-500">Total Files</p>
                <p className="mt-1 tabular-nums text-xl font-bold text-slate-900">
                  {summary.total_files}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Remaining</p>
                <p className="mt-1 tabular-nums text-xl font-bold text-emerald-600">
                  {formatBytes(summary.storage_remaining_bytes)}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bar Chart + Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Storage by Category</CardTitle>
            <CardDescription>Bytes consumed across supported file types</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.total_files === 0 ? (
              <EmptyState
                icon={HardDrive}
                title="No storage used yet"
                description="Upload files to see a category-by-category usage chart."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} />
                    <YAxis
                      tickFormatter={(val: number) => formatBytes(val, 0)}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      width={70}
                    />
                    <Tooltip
                      formatter={(val: number) => formatBytes(val)}
                      contentStyle={{
                        borderRadius: "0.5rem",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="bytes" radius={[6, 6, 0, 0]}>
                      {barData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Breakdown Table</CardTitle>
            <CardDescription>Files and share per type</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {summary.breakdown.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                  />
                  <div>
                    <p className="font-medium text-slate-900">{CATEGORY_LABELS[item.category]}</p>
                    <p className="text-slate-500">{item.count} files</p>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-slate-900">{formatBytes(item.total_bytes)}</p>
                  <p className="text-slate-500">{item.percentage.toFixed(1)}%</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Largest Files for Cleanup */}
      <Card>
        <CardHeader>
          <CardTitle>Largest Files</CardTitle>
          <CardDescription>Top space consumers in your vault</CardDescription>
        </CardHeader>
        <CardContent>
          {summary.largest_files.length === 0 ? (
            <p className="text-sm text-slate-500">No files uploaded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.largest_files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileTypeIcon category={file.category} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
                      <p className="text-xs text-slate-500">
                        {file.folder_name || "Root vault"} • {CATEGORY_LABELS[file.category]}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-sm font-semibold text-slate-800">
                      {formatBytes(file.size_bytes)}
                    </span>
                    {file.is_previewable && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-500"
                        onClick={() => navigate(`/files/${file.id}/preview`)}
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-500 hover:text-red-600"
                      onClick={() => setDeletingFile(file)}
                      title="Delete to free space"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deletingFile)}
        onOpenChange={(open) => !open && setDeletingFile(null)}
        title="Delete file permanently?"
        description={`Removing "${deletingFile?.name}" will free ${formatBytes(deletingFile?.size_bytes ?? 0)} of storage.`}
        confirmLabel="Delete & free space"
        destructive
        isLoading={deleteMutation.isPending}
        onConfirm={() => deletingFile && deleteMutation.mutate(deletingFile.id)}
      />
    </div>
  );
}
