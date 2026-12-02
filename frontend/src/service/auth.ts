import api from "../api/axios";
import type { SystemUser } from "../Pages/AdminUsersPage";
import type { LoginRequest, LoginResponse, User } from "../types/auth.types";

export const authApi = {
  signin: (data: LoginRequest) => api.post<LoginResponse>("/auth/signin", data),

  signout: () => api.post("/auth/signout"),
  
  signup: () => api.post("/auth/signout"),
  
  refresh: () => api.post<{ accessToken: string }>("/auth/refresh"),
  
  getProfile: () => api.get<User>("/auth/profile"),

  toggleActive: (userId: string) => api.post(`/auth/toggle-active/${userId}`),

  getAllUsers: (query: { search?: string; role?: string }) => api.get<SystemUser[]>("/auth/all-users", { params: query }),

  createUser: (userData: Omit<SystemUser, 'id' | 'createdAt'>) => api.post("/auth/create-user", userData),
};
