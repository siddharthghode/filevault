import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UploadDropzone } from "./UploadDropzone";

interface QuickUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultFolderId?: string | null;
}

export function QuickUploadModal({
  open,
  onOpenChange,
  defaultFolderId = null,
}: QuickUploadModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Upload files</DialogTitle>
          <DialogDescription>
            Files are encrypted at rest and stored privately in your vault.
          </DialogDescription>
        </DialogHeader>
        <UploadDropzone
          defaultFolderId={defaultFolderId}
          onAllComplete={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
