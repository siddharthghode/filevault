import { type FolderItem, type FolderTreeItem } from "@/types/api";
import { apiClient } from "./client";

export const foldersApi = {
  list: async (params?: { parent?: string | null; search?: string; ordering?: string }): Promise<FolderItem[]> => {
    const query: Record<string, string> = {};
    if (params?.parent !== undefined) {
      query.parent = params.parent === null ? "root" : params.parent;
    }
    if (params?.search) query.search = params.search;
    if (params?.ordering) query.ordering = params.ordering;
    const { data } = await apiClient.get<{ results?: FolderItem[] } | FolderItem[]>("/folders/", {
      params: query,
    });
    return Array.isArray(data) ? data : data.results ?? [];
  },

  tree: async (): Promise<FolderTreeItem[]> => {
    const { data } = await apiClient.get<FolderTreeItem[]>("/folders/tree/");
    return data;
  },

  get: async (id: string): Promise<FolderItem> => {
    const { data } = await apiClient.get<FolderItem>(`/folders/${id}/`);
    return data;
  },

  create: async (payload: { name: string; parent?: string | null }): Promise<FolderItem> => {
    const { data } = await apiClient.post<FolderItem>("/folders/", payload);
    return data;
  },

  update: async (id: string, payload: { name?: string; parent?: string | null }): Promise<FolderItem> => {
    const { data } = await apiClient.patch<FolderItem>(`/folders/${id}/`, payload);
    return data;
  },

  delete: async (id: string, recursive = false): Promise<void> => {
    await apiClient.delete(`/folders/${id}/`, {
      params: recursive ? { recursive: "true" } : undefined,
    });
  },
};
