import { LoginRequest, LoginResponse } from '../types/user';
import { apiClient } from './api';

export const authService = {
  login(payload: LoginRequest, signal?: AbortSignal): Promise<LoginResponse> {
    return apiClient.post<LoginResponse>('/auth/login', payload, { signal });
  },
};
