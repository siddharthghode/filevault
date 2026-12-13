import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Download,
  Eye,
  Folder as FolderIcon,
  Grid2x2,
  List,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { filesApi } from "@/api/files";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { type FileCategory, type FileItem } from "@/types/api";
import { CATEGORY_LABELS, formatBytes, formatRelativeDate } from "@/utils/format";
import { FileRenameMoveDialog } from "./FileRenameMoveDialog";

const CATEGORIES: Array<{ value: FileCategory | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "image", label: "Images" },
  { value: "document", label: "Docs" },
  { value: "code", label: "Code & Text" },
  { value: "video", label: "Video" },
  { value: "audio", label: "Audio" },
  { value: "archive", label: "Archives" },
];

interface FileBrowserProps {
  files: FileItem[];
  isLoading: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  category: FileCategory | "all";
  onCategoryChange: (value: FileCategory | "all") => void;
  ordering: string;
  onOrderingChange: (value: string) => void;
  onUploadClick?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function FileBrowser({
  files,
  isLoading,
  search,
  onSearchChange,
  category,
  onCategoryChange,
  ordering,
  onOrderingChange,
  onUploadClick,
  emptyTitle = "No files found",
  emptyDescription = "Upload files or adjust your search and filter criteria.",
}: FileBrowserProps) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const [deletingFile, setDeletingFile] = useState<FileItem | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: (id: string) => filesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      queryClient.invalidateQueries({ queryKey: ["storage-summary"] });
      toast.success("File deleted permanently");
      setDeletingFile(null);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to delete file"));
    },
  });

  const handleDownload = async (file: FileItem) => {
    try {
      const { url } = await filesApi.getDownloadUrl(file.id);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to prepare download"));
    }
  };

  const renderActionsMenu = (file: FileItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500">
          <MoreVertical className="h-4 w-4" />
          <span className="sr-only">Actions for {file.name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {file.is_previewable && (
          <DropdownMenuItem onClick={() => navigate(`/files/${file.id}/preview`)}>
            <Eye className="h-4 w-4 text-slate-500" />
            Preview
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => handleDownload(file)}>
          <Download className="h-4 w-4 text-slate-500" />
          Download
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setEditingFile(file)}>
          <Pencil className="h-4 w-4 text-slate-500" />
          Rename / Move
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => setDeletingFile(file)}
          className="text-red-600 focus:bg-red-50 focus:text-red-700"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files by name..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 h-9">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Sort files"
              value={ordering}
              onChange={(e) => onOrderingChange(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
            >
              <option value="-created_at">Newest first</option>
              <option value="created_at">Oldest first</option>
              <option value="original_name">Name (A-Z)</option>
              <option value="-original_name">Name (Z-A)</option>
              <option value="-size_bytes">Largest first</option>
              <option value="size_bytes">Smallest first</option>
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "list"
                  ? "bg-indigo-50 text-indigo-600"
                  : "text-slate-500 hover:text-slate-800"
              )}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "rounded-md p-1.5 transition-colors",
                viewMode === "grid"
                  ? "bg-indigo-50 text-indigo-600"
                  : "text-slate-500 hover:text-slate-800"
              )}
              aria-label="Grid view"
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => onCategoryChange(cat.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              category === cat.value
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={Upload}
          title={emptyTitle}
          description={emptyDescription}
          action={
            onUploadClick && (
              <Button onClick={onUploadClick}>
                <Upload className="h-4 w-4" />
                Upload files
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {files.map((file) => (
            <div
              key={file.id}
              className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-soft transition-all hover:border-indigo-200 hover:shadow-card"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    file.is_previewable
                      ? navigate(`/files/${file.id}/preview`)
                      : handleDownload(file)
                  }
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <FileTypeIcon category={file.category} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 group-hover:text-indigo-600">
                      {file.name}
                    </p>
                    <p className="tabular-nums text-xs text-slate-500">
                      {formatBytes(file.size_bytes)}
                    </p>
                  </div>
                </button>
                {renderActionsMenu(file)}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 truncate">
                  {file.folder_name ? (
                    <>
                      <FolderIcon className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{file.folder_name}</span>
                    </>
                  ) : (
                    <span>Root vault</span>
                  )}
                </span>
                <span className="shrink-0">{formatRelativeDate(file.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="hidden px-4 py-3 md:table-cell">Folder</th>
                  <th className="hidden px-4 py-3 sm:table-cell">Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Uploaded</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {files.map((file) => (
                  <tr key={file.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          file.is_previewable
                            ? navigate(`/files/${file.id}/preview`)
                            : handleDownload(file)
                        }
                        className="flex items-center gap-3 text-left"
                      >
                        <FileTypeIcon category={file.category} size="sm" />
                        <span className="max-w-[220px] truncate font-medium text-slate-900 hover:text-indigo-600 sm:max-w-xs">
                          {file.name}
                        </span>
                      </button>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-500 md:table-cell">
                      {file.folder_name ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/folders/${file.folder}`)}
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <FolderIcon className="h-3.5 w-3.5 text-indigo-500" />
                          {file.folder_name}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Root</span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      <Badge variant="secondary">{CATEGORY_LABELS[file.category]}</Badge>
                    </td>
                    <td className="tabular-nums px-4 py-3 text-xs text-slate-600">
                      {formatBytes(file.size_bytes)}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-slate-500 lg:table-cell">
                      {formatRelativeDate(file.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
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
                        {renderActionsMenu(file)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FileRenameMoveDialog
        open={Boolean(editingFile)}
        onOpenChange={(open) => !open && setEditingFile(null)}
        file={editingFile}
      />

      <ConfirmDialog
        open={Boolean(deletingFile)}
        onOpenChange={(open) => !open && setDeletingFile(null)}
        title="Delete file permanently?"
        description={`"${deletingFile?.name}" will be permanently removed from your FileVault and cloud storage. This action cannot be undone.`}
        confirmLabel="Delete file"
        destructive
        isLoading={deleteMutation.isPending}
        onConfirm={() => deletingFile && deleteMutation.mutate(deletingFile.id)}
      />
    </div>
  );
}
