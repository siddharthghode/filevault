import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { getApiErrorMessage } from "@/api/client";
import { foldersApi } from "@/api/folders";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type FolderItem } from "@/types/api";

const folderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Folder name is required")
    .max(120, "Folder name cannot exceed 120 characters")
    .refine((v) => !/[<>:"/\\|?*]/.test(v), "Folder name contains invalid characters"),
});

type FolderFormValues = z.infer<typeof folderSchema>;

interface FolderFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentId?: string | null;
  folder?: FolderItem | null;
}

export function FolderFormDialog({
  open,
  onOpenChange,
  parentId = null,
  folder = null,
}: FolderFormDialogProps) {
  const isEditing = Boolean(folder);
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FolderFormValues>({
    resolver: zodResolver(folderSchema),
    defaultValues: { name: folder?.name || "" },
  });

  useEffect(() => {
    if (open) {
      reset({ name: folder?.name || "" });
    }
  }, [open, folder, reset]);

  const mutation = useMutation({
    mutationFn: async (values: FolderFormValues) => {
      if (folder) {
        return foldersApi.update(folder.id, { name: values.name });
      }
      return foldersApi.create({ name: values.name, parent: parentId ?? null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      queryClient.invalidateQueries({ queryKey: ["storage-summary"] });
      toast.success(isEditing ? "Folder renamed" : "Folder created");
      onOpenChange(false);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Unable to save folder"));
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Rename folder" : "Create new folder"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Choose a clear name for this folder."
              : "Organize your files by creating a dedicated folder."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="folder-name">Folder name</Label>
            <Input
              id="folder-name"
              placeholder="e.g. Q4 Financials"
              autoFocus
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saving..."
                : isEditing
                  ? "Save changes"
                  : "Create folder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
