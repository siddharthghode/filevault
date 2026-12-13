import { type UserAccount } from "@/types/api";
import { apiClient } from "./client";

export interface AuthResponse {
  access: string;
  refresh?: string;
  user: UserAccount;
}

export const authApi = {
  googleLogin: async (credential: string): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>("/auth/google/", { credential });
    return data;
  },

  refreshSession: async (): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>("/auth/refresh/", {});
    return data;
  },

  logout: async (): Promise<void> => {
    await apiClient.post("/auth/logout/", {});
  },

  getMe: async (): Promise<UserAccount> => {
    const { data } = await apiClient.get<UserAccount>("/accounts/me/");
    return data;
  },

  updateMe: async (payload: { first_name?: string; last_name?: string }): Promise<UserAccount> => {
    const { data } = await apiClient.patch<UserAccount>("/accounts/me/", payload);
    return data;
  },
};
