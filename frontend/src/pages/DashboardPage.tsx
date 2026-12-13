import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Clock,
  Download,
  Eye,
  Files,
  FolderOpen,
  HardDrive,
  Upload,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { storageApi } from "@/api/storage";
import { useAuth } from "@/app/AuthContext";
import { EmptyState } from "@/components/EmptyState";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { StorageMeter } from "@/components/StorageMeter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { QuickUploadModal } from "@/features/files/QuickUploadModal";
import { type FileItem } from "@/types/api";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatBytes,
  formatRelativeDate,
} from "@/utils/format";

export function DashboardPage() {
  const { user } = useAuth();
  const [uploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();

  const { data: summary, isLoading } = useQuery({
    queryKey: ["storage-summary"],
    queryFn: storageApi.summary,
  });

  const handleDownload = async (file: FileItem) => {
    try {
      const { url } = await filesApi.getDownloadUrl(file.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to download file"));
    }
  };

  const chartData =
    summary?.breakdown
      .filter((b) => b.total_bytes > 0)
      .map((b) => ({
        name: CATEGORY_LABELS[b.category],
        value: b.total_bytes,
        color: CATEGORY_COLORS[b.category],
        count: b.count,
      })) ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.first_name || user?.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of your encrypted cloud vault, recent activity, and storage allocation.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" asChild>
            <Link to="/folders">
              <FolderOpen className="h-4 w-4" />
              My folders
            </Link>
          </Button>
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-4 w-4" />
            Upload files
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      {isLoading || !summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Files</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Files className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 tabular-nums text-2xl font-bold text-slate-900">
                {summary.total_files}
              </p>
              <p className="mt-1 text-xs text-slate-500">Across {summary.total_folders} folders</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Storage Used</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                  <HardDrive className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 tabular-nums text-2xl font-bold text-slate-900">
                {formatBytes(summary.storage_used_bytes)}
              </p>
              <p className="mt-1 tabular-nums text-xs text-slate-500">
                {summary.storage_used_percent.toFixed(1)}% of{" "}
                {formatBytes(summary.storage_quota_bytes)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Available Space</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <FolderOpen className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 tabular-nums text-2xl font-bold text-slate-900">
                {formatBytes(summary.storage_remaining_bytes)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Private S3 encrypted</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Recent Uploads</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <Clock className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 tabular-nums text-2xl font-bold text-slate-900">
                {summary.recent_uploads.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <Link to="/recent" className="font-medium text-indigo-600 hover:underline">
                  View activity →
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Visualization + Breakdown */}
      {summary && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Storage Allocation</CardTitle>
              <CardDescription>Distribution by file category</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <StorageMeter
                usedBytes={summary.storage_used_bytes}
                quotaBytes={summary.storage_quota_bytes}
                percent={summary.storage_used_percent}
              />

              {chartData.length > 0 ? (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={3}
                      >
                        {chartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number) => formatBytes(val)}
                        contentStyle={{
                          borderRadius: "0.5rem",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
                  Upload files to visualize breakdown
                </div>
              )}

              <div className="space-y-2">
                {summary.breakdown
                  .filter((b) => b.count > 0)
                  .map((b) => (
                    <div key={b.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_COLORS[b.category] }}
                        />
                        <span className="font-medium text-slate-700">
                          {CATEGORY_LABELS[b.category]}
                        </span>
                        <span className="text-slate-400">({b.count})</span>
                      </div>
                      <span className="tabular-nums font-medium text-slate-700">
                        {formatBytes(b.total_bytes)}
                      </span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Uploads */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Recent Uploads</CardTitle>
                <CardDescription>Latest files added to your vault</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/files">
                  All files
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {summary.recent_uploads.length === 0 ? (
                <EmptyState
                  icon={Upload}
                  title="Your vault is empty"
                  description="Upload your first document, image, or archive to get started."
                  action={
                    <Button onClick={() => setUploadOpen(true)}>
                      <Upload className="h-4 w-4" />
                      Upload first file
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {summary.recent_uploads.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileTypeIcon category={file.category} size="sm" />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              file.is_previewable
                                ? navigate(`/files/${file.id}/preview`)
                                : handleDownload(file)
                            }
                            className="block truncate text-sm font-medium text-slate-900 hover:text-indigo-600"
                          >
                            {file.name}
                          </button>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                            <span className="tabular-nums">{formatBytes(file.size_bytes)}</span>
                            <span>•</span>
                            <span>{formatRelativeDate(file.created_at)}</span>
                            {file.folder_name && (
                              <>
                                <span>•</span>
                                <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                  {file.folder_name}
                                </Badge>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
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
                          className="h-8 w-8 text-slate-500"
                          onClick={() => handleDownload(file)}
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <QuickUploadModal open={uploadOpen} onOpenChange={setUploadOpen} />
    </div>
  );
}
