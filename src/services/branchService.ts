import api from '../config/api';
import { queryOptions } from '@tanstack/react-query';
import { pageOf, type PageQuery } from '../utils/pageOf';
import type { Branch, BranchDetailResponse } from '../types';

/** One page of the branches, for the Branches list */
export const pageBranches = (branches: Branch[], query: PageQuery) => {
  const { rows, pagination } = pageOf(branches, query, (b) => [b.name, b.branchEmailAddress, b.phoneNumber]);
  return { branches: rows, pagination };
};

export const branchService = {
  all: async () => {
    const response = await api.get<{ success: boolean; data: Branch[] }>('/branches');
    return response.data.data || [];
  },
  getById: async (id: string) => {
    const response = await api.get<{ success: boolean; data: BranchDetailResponse }>(`/branches/${id}`);
    return response.data.data;
  },
  create: async (data: any) => {
    const response = await api.post<{ success: boolean; data: Branch }>('/branches', data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put<{ success: boolean; data: Branch }>(`/branches/${id}`, data, {
      headers: data instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data.data;
  },
  delete: async (id: string) => {
    const response = await api.delete<{ success: boolean }>(`/branches/${id}`);
    return response.data;
  }
};

/** Every branch, loaded once and shared by the list and every branch picker */
export const allBranchesQuery = queryOptions({ queryKey: ['branches', 'all'], queryFn: branchService.all, staleTime: 60_000 });

// Locations — created separately from a branch, then linked back via branch_id
export const locationService = {
  create: async (data: {
    branch_id: string;
    address: string;
    latitude: number;
    longitude: number;
    city?: string;
    state?: string;
    country?: string;
    postalCode?: string;
  }) => {
    const response = await api.post<{ success: boolean; data: { id: string } }>('/locations', data);
    return response.data.data;
  },
  update: async (id: string, data: { address?: string; latitude?: number; longitude?: number }) => {
    const response = await api.put<{ success: boolean; data: { id: string } }>(`/locations/${id}`, data);
    return response.data.data;
  },
};
