import api from '../config/api';
import { queryOptions } from '@tanstack/react-query';
import { pageOf, type PageQuery } from '../utils/pageOf';
import type { User, Manager } from '../types';

// Users (Managers in backend) — legacy naming kept alongside `managerService` below;
// both talk to the same /managers resource but return different shapes for their own callers.
export const userService = {
  getAll: async (params?: { role?: string; isActive?: boolean; page?: number; limit?: number; search?: string }) => {
    const response = await api.get<{ success: boolean; data: { users: User[]; pagination: any } }>(
      '/managers',
      { params }
    );
    return {
      users: response.data.data,
      pagination: {
        currentPage: params?.page || 1,
        totalPages: 1,
        totalItems: (response.data as any).count || 0,
        itemsPerPage: params?.limit || 10
      }
    };
  },
  getById: async (id: string) => {
    const response = await api.get<{ success: boolean; data: User }>(`/managers/${id}`);
    return response.data.data;
  },
  create: async (data: { email: string; name: string; phone: string; password: string; role: string }) => {
    const [firstName, ...lastNameParts] = data.name.split(' ');
    const lastName = lastNameParts.join(' ');
    const createResponse = await api.post<{ success: boolean; data: { manager: User; token: string } }>(
      '/auth/register',
      { email: data.email, firstName: firstName || 'Admin', lastName: lastName || 'User', password: data.password, phoneNumber: data.phone }
    );
    return createResponse.data.data.manager;
  },
  update: async (id: string, data: Partial<User>) => {
    const response = await api.put<{ success: boolean; data: User }>(`/managers/${id}`, data);
    return response.data.data;
  },
  delete: async (id: string) => {
    const response = await api.delete<{ success: boolean; data: User }>(`/managers/${id}`);
    return response.data;
  },
  setupBusinessSubaccount: async (userId: string, paystackSubaccountCode: string) => {
    const response = await api.put<{ success: boolean; data: User }>(`/managers/${userId}`, { paystackSubaccountCode });
    return { success: true, data: { admin: response.data.data }, message: "Subaccount updated" };
  },
};

/** One page of the managers, for the Managers list */
export const pageManagers = (managers: Manager[], query: PageQuery) => {
  const { rows, pagination } = pageOf(managers, query, (m) => [`${m.firstName} ${m.lastName}`, m.email]);
  return { managers: rows, pagination };
};

export const managerService = {
  all: async () => {
    const response = await api.get<{ success: boolean; data: Manager[] }>('/managers');
    return response.data.data || [];
  },
  create: async (data: any) => {
    const response = await api.post<{ success: boolean; data: Manager }>('/auth/register', data);
    return response.data.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put<{ success: boolean; data: Manager }>(`/managers/${id}`, data);
    return response.data.data;
  },
  delete: async (id: string) => {
    const response = await api.delete<{ success: boolean }>(`/managers/${id}`);
    return response.data;
  }
};

/** Every manager, loaded once and shared by the list and the branch forms */
export const allManagersQuery = queryOptions({ queryKey: ['managers', 'all'], queryFn: managerService.all, staleTime: 60_000 });
