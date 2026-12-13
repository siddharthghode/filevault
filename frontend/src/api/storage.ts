import { type StorageSummary } from "@/types/api";
import { apiClient } from "./client";

export const storageApi = {
  summary: async (): Promise<StorageSummary> => {
    const { data } = await apiClient.get<StorageSummary>("/storage/summary/");
    return data;
  },
};
