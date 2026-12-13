import { useQuery } from "@tanstack/react-query";
import { Clock, Download, Eye, Folder as FolderIcon, Upload } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { EmptyState } from "@/components/EmptyState";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type FileItem } from "@/types/api";
import { CATEGORY_LABELS, formatBytes, formatFullDate, formatRelativeDate } from "@/utils/format";

export function RecentFilesPage() {
  const navigate = useNavigate();

  const { data: files = [], isLoading } = useQuery({
    queryKey: ["files", "recent"],
    queryFn: filesApi.recent,
  });

  const handleDownload = async (file: FileItem) => {
    try {
      const { url } = await filesApi.getDownloadUrl(file.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to download file"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recent Files</h1>
          <p className="mt-1 text-sm text-slate-500">
            Your 30 most recently uploaded files across all folders.
          </p>
        </div>
        <Button asChild>
          <Link to="/upload">
            <Upload className="h-4 w-4" />
            Upload files
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No recent uploads yet"
          description="Files you upload will appear here in chronological order for quick access."
          action={
            <Button asChild>
              <Link to="/upload">
                <Upload className="h-4 w-4" />
                Upload files
              </Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-slate-100 p-0">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <FileTypeIcon category={file.category} />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        file.is_previewable
                          ? navigate(`/files/${file.id}/preview`)
                          : handleDownload(file)
                      }
                      className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {file.name}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                        {CATEGORY_LABELS[file.category]}
                      </Badge>
                      <span className="tabular-nums">{formatBytes(file.size_bytes)}</span>
                      <span>•</span>
                      <span title={formatFullDate(file.created_at)}>
                        {formatRelativeDate(file.created_at)}
                      </span>
                      {file.folder_name && (
                        <>
                          <span>•</span>
                          <Link
                            to={`/folders/${file.folder}`}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                          >
                            <FolderIcon className="h-3 w-3" />
                            {file.folder_name}
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {file.is_previewable && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/files/${file.id}/preview`)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => handleDownload(file)}>
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
