import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, FileWarning, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS, formatBytes, formatFullDate } from "@/utils/format";

export function FilePreviewPage() {
  const { fileId } = useParams<{ fileId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: file, isLoading: fileLoading } = useQuery({
    queryKey: ["files", "detail", fileId],
    queryFn: () => filesApi.get(fileId!),
    enabled: Boolean(fileId),
  });

  const { data: previewData, isLoading: previewLoading } = useQuery({
    queryKey: ["files", "preview", fileId],
    queryFn: () => filesApi.getPreviewUrl(fileId!),
    enabled: Boolean(file && file.is_previewable && !file.is_text_previewable),
  });

  const { data: textContent, isLoading: textLoading } = useQuery({
    queryKey: ["files", "text-content", fileId],
    queryFn: () => filesApi.getTextContent(fileId!),
    enabled: Boolean(file && file.is_text_previewable),
  });

  const deleteMutation = useMutation({
    mutationFn: () => filesApi.delete(fileId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      queryClient.invalidateQueries({ queryKey: ["storage-summary"] });
      toast.success("File deleted");
      navigate("/files", { replace: true });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to delete file"));
    },
  });

  const handleDownload = async () => {
    if (!file) return;
    try {
      const { url } = await filesApi.getDownloadUrl(file.id);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to generate download URL"));
    }
  };

  if (fileLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[460px] w-full" />
      </div>
    );
  }

  if (!file) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-medium text-slate-700">File not found.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/files")}>
          Back to All Files
        </Button>
      </Card>
    );
  }

  const renderPreviewSurface = () => {
    if (!file.is_previewable) {
      return (
        <div className="flex h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center p-6">
          <FileWarning className="mb-3 h-10 w-10 text-slate-400" />
          <p className="text-sm font-semibold text-slate-900">Inline preview unavailable</p>
          <p className="mt-1 text-xs text-slate-500">
            This file format ({file.mime_type}) cannot be rendered directly in the browser.
          </p>
          <Button className="mt-4" onClick={handleDownload}>
            <Download className="h-4 w-4" />
            Download file
          </Button>
        </div>
      );
    }

    if (file.is_text_previewable) {
      if (textLoading) return <Skeleton className="h-96 w-full" />;
      return (
        <pre className="max-h-[600px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-5 text-xs leading-relaxed text-slate-100">
          <code>{textContent ?? ""}</code>
        </pre>
      );
    }

    if (previewLoading || !previewData) {
      return <Skeleton className="h-96 w-full" />;
    }

    if (file.mime_type.startsWith("image/")) {
      return (
        <div className="flex max-h-[640px] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100/70 p-4">
          <img
            src={previewData.url}
            alt={file.name}
            className="max-h-[600px] rounded-lg object-contain shadow-sm"
          />
        </div>
      );
    }

    if (file.mime_type === "application/pdf") {
      return (
        <iframe
          src={previewData.url}
          title={file.name}
          className="h-[680px] w-full rounded-xl border border-slate-200 bg-white"
        />
      );
    }

    if (file.mime_type.startsWith("video/")) {
      return (
        <video
          controls
          src={previewData.url}
          className="max-h-[600px] w-full rounded-xl border border-slate-200 bg-black"
        />
      );
    }

    if (file.mime_type.startsWith("audio/")) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-12">
          <FileTypeIcon category="audio" size="lg" className="mb-4" />
          <p className="mb-4 text-sm font-medium text-slate-900">{file.name}</p>
          <audio controls src={previewData.url} className="w-full max-w-md" />
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-slate-900">{file.name}</h1>
            <p className="text-xs text-slate-500">
              {formatBytes(file.size_bytes)} • {file.mime_type}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleDownload}>
            <Download className="h-4 w-4" />
            Download
          </Button>
          <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3">{renderPreviewSurface()}</div>

        <Card className="h-fit lg:col-span-1">
          <CardHeader>
            <CardTitle>File Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <p className="text-slate-400">Category</p>
              <Badge variant="secondary" className="mt-1">
                {CATEGORY_LABELS[file.category]}
              </Badge>
            </div>
            <div>
              <p className="text-slate-400">Size</p>
              <p className="mt-0.5 tabular-nums font-medium text-slate-900">
                {formatBytes(file.size_bytes)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Location</p>
              <p className="mt-0.5 font-medium text-slate-900">
                {file.folder_name || "My Vault (Root)"}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Uploaded</p>
              <p className="mt-0.5 font-medium text-slate-900">
                {formatFullDate(file.created_at)}
              </p>
            </div>
            {file.checksum_sha256 && (
              <div>
                <p className="text-slate-400">SHA-256 Checksum</p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-slate-600">
                  {file.checksum_sha256}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete file permanently?"
        description={`"${file.name}" will be removed permanently from your vault and cloud storage.`}
        confirmLabel="Delete"
        destructive
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}
