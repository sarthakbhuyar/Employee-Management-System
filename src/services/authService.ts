import { api } from './api.ts';
import type { AuthUser, BootstrapStatus, Employee } from '../types/ems.ts';

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export const authService = {
  async getBootstrapStatus(): Promise<BootstrapStatus> {
    const { data } = await api.get<BootstrapStatus>('/auth/bootstrap-status');
    return data;
  },

  async bootstrapAdmin(payload: { username: string; email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/bootstrap-admin', payload);
    return data;
  },

  async registerEmployee(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async getMe(): Promise<{ user: AuthUser }> {
    const { data } = await api.get<{ user: AuthUser }>('/auth/me');
    return data;
  },

  async getProfile(): Promise<{ user: AuthUser; employee: Employee | null }> {
    const { data } = await api.get<{ user: AuthUser; employee: Employee | null }>('/profile');
    return data;
  },

  async updateProfile(payload: { phone: string; address: string }): Promise<Employee> {
    const { data } = await api.put<Employee>('/profile', payload);
    return data;
  },
};
