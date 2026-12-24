// Refine dataProvider adapting CRUD, filtering, and pagination to apps/api's { success, data, meta } envelope.
import type { DataProvider } from '@refinedev/core';
import { apiClient } from '@/lib/axios';

const API_PREFIX = '/api/v1';

interface ApiListPayload<T> {
  success: boolean;
  data: T[] | { items: T[]; pagination?: { total?: number } };
  meta?: { total?: number };
}

export const dataProvider: DataProvider = {
  getApiUrl: () => `${apiClient.defaults.baseURL ?? ''}${API_PREFIX}`,

  getList: async ({ resource, pagination, filters }) => {
    const params: Record<string, unknown> = {};
    if (pagination && pagination.mode !== 'off') {
      params.page = pagination.currentPage ?? 1;
      params.limit = pagination.pageSize ?? 20;
    }
    if (filters) {
      for (const filter of filters) {
        if ('field' in filter && filter.value !== undefined && filter.value !== '') {
          params[filter.field] = filter.value;
        }
      }
    }

    const response = await apiClient.get<ApiListPayload<never>>(`${API_PREFIX}/${resource}`, {
      params,
    });
    const body = response.data;

    if (Array.isArray(body.data)) {
      return {
        data: body.data,
        total: body.meta?.total ?? body.data.length,
      };
    }

    const items = body.data?.items ?? [];
    const total = body.data?.pagination?.total ?? body.meta?.total ?? items.length;
    return {
      data: items,
      total,
    };
  },

  getOne: async ({ resource, id }) => {
    const response = await apiClient.get(`${API_PREFIX}/${resource}/${id}`);
    return { data: response.data.data };
  },

  create: async ({ resource, variables }) => {
    const response = await apiClient.post(`${API_PREFIX}/${resource}`, variables);
    return { data: response.data.data };
  },

  update: async ({ resource, id, variables }) => {
    const response = await apiClient.patch(`${API_PREFIX}/${resource}/${id}`, variables);
    return { data: response.data.data };
  },

  deleteOne: async ({ resource, id }) => {
    const response = await apiClient.delete(`${API_PREFIX}/${resource}/${id}`);
    return { data: response.data.data };
  },

  custom: async ({ url, method, payload, query, headers }) => {
    const response = await apiClient.request({
      url: url.startsWith('/api') ? url : `${API_PREFIX}${url.startsWith('/') ? '' : '/'}${url}`,
      method: method ?? 'get',
      data: payload,
      params: query,
      headers,
    });
    return { data: response.data?.data ?? response.data };
  },
};
