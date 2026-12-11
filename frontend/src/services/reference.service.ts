import {
  CreateReferenceRequest,
  ProductReference,
  UpdateReferenceRequest,
} from '../types/reference';
import { apiClient } from './api';

export interface ListReferencesParams {
  search?: string;
  isActive?: boolean;
}

export const referenceService = {
  list(
    token: string,
    params: ListReferencesParams = {},
    signal?: AbortSignal,
  ): Promise<ProductReference[]> {
    const searchParams = new URLSearchParams();

    const trimmedSearch = params.search?.trim();
    if (trimmedSearch) {
      searchParams.set('search', trimmedSearch);
    }

    if (params.isActive !== undefined) {
      searchParams.set('isActive', String(params.isActive));
    }

    const queryString = searchParams.toString();
    const path = queryString ? `/references?${queryString}` : '/references';

    return apiClient.get<ProductReference[]>(path, { token, signal });
  },

  create(
    token: string,
    payload: CreateReferenceRequest,
    signal?: AbortSignal,
  ): Promise<ProductReference> {
    return apiClient.post<ProductReference>('/references', payload, {
      token,
      signal,
    });
  },

  update(
    token: string,
    id: number,
    payload: UpdateReferenceRequest,
    signal?: AbortSignal,
  ): Promise<ProductReference> {
    return apiClient.patch<ProductReference>(`/references/${id}`, payload, {
      token,
      signal,
    });
  },
};
