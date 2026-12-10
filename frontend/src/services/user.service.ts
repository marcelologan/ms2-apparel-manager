import {
  CreateUserRequest,
  UpdateUserRequest,
  User,
} from '../types/user';
import { apiClient } from './api';

export interface ListUsersParams {
  isActive?: boolean;
}

export const userService = {
  list(
    token: string,
    params: ListUsersParams = {},
    signal?: AbortSignal,
  ): Promise<User[]> {
    const query =
      params.isActive !== undefined
        ? `?isActive=${String(params.isActive)}`
        : '';

    return apiClient.get<User[]>(`/users${query}`, { token, signal });
  },

  create(
    token: string,
    payload: CreateUserRequest,
    signal?: AbortSignal,
  ): Promise<User> {
    return apiClient.post<User>('/users', payload, { token, signal });
  },

  update(
    token: string,
    id: number,
    payload: UpdateUserRequest,
    signal?: AbortSignal,
  ): Promise<User> {
    return apiClient.patch<User>(`/users/${id}`, payload, { token, signal });
  },
};
