import {
  type FileCategory,
  type FileItem,
  type PaginatedResponse,
  type PresignedFileUrl,
} from "@/types/api";
import { apiClient } from "./client";

export interface ListFilesParams {
  folder?: string | null;
  category?: FileCategory | "all";
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export const filesApi = {
  list: async (params?: ListFilesParams): Promise<PaginatedResponse<FileItem>> => {
    const query: Record<string, string | number> = {};
    if (params?.folder !== undefined) {
      query.folder = params.folder === null ? "root" : params.folder;
    }
    if (params?.category && params.category !== "all") {
      query.category = params.category;
    }
    if (params?.search) query.search = params.search;
    if (params?.ordering) query.ordering = params.ordering;
    if (params?.page) query.page = params.page;
    if (params?.page_size) query.page_size = params.page_size;

    const { data } = await apiClient.get<PaginatedResponse<FileItem>>("/files/", { params: query });
    return data;
  },

  recent: async (): Promise<FileItem[]> => {
    const { data } = await apiClient.get<FileItem[]>("/files/recent/");
    return data;
  },

  get: async (id: string): Promise<FileItem> => {
    const { data } = await apiClient.get<FileItem>(`/files/${id}/`);
    return data;
  },

  upload: async (
    file: File,
    folderId?: string | null,
    onProgress?: (percent: number) => void
  ): Promise<FileItem> => {
    const formData = new FormData();
    formData.append("file", file);
    if (folderId) {
      formData.append("folder", folderId);
    }

    const { data } = await apiClient.post<FileItem>("/files/upload/", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (evt) => {
        if (evt.total && onProgress) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data;
  },

  update: async (id: string, payload: { name?: string; folder?: string | null }): Promise<FileItem> => {
    const { data } = await apiClient.patch<FileItem>(`/files/${id}/`, payload);
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/files/${id}/`);
  },

  getDownloadUrl: async (id: string): Promise<PresignedFileUrl> => {
    const { data } = await apiClient.get<PresignedFileUrl>(`/files/${id}/download/`);
    return data;
  },

  getPreviewUrl: async (id: string): Promise<PresignedFileUrl> => {
    const { data } = await apiClient.get<PresignedFileUrl>(`/files/${id}/preview/`);
    return data;
  },

  getTextContent: async (id: string): Promise<string> => {
    const { data } = await apiClient.get<string>(`/files/${id}/content/`, {
      responseType: "text",
      transformResponse: [(v) => v],
    });
    return data;
  },
};
