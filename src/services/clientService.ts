import api from '../config/api';
import { pageOf } from '../utils/pageOf';
import type { Client } from '../types';

// The backend's raw customer row — mapped into the dashboard's `Client` shape below.
interface BackendCustomer {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phoneNumber: string;
  isActive?: boolean;
  lastLogin?: string;
  lastLocation?: Client['lastLocation'];
  createdAt: string;
  updatedAt: string;
}

const toClient = (c: BackendCustomer): Client => ({
  _id: c.id,
  email: c.email,
  fullName: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email,
  phoneNumber: c.phoneNumber,
  isActive: c.isActive ?? true,
  lastLogin: c.lastLogin,
  lastLocation: c.lastLocation,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

// Clients (Customers)
export const clientService = {
  getAll: async (params?: { isActive?: boolean; page?: number; limit?: number; search?: string }) => {
    const response = await api.get<{ success: boolean; data: BackendCustomer[]; count: number }>('/customers', { params });
    const clients = (response.data.data || []).map(toClient);
    // A server that ignores the page sends everyone: cut the page out here
    if (params?.limit && clients.length > params.limit) {
      const { rows, pagination } = pageOf(clients, params, (c) => [c.fullName, c.email, c.phoneNumber]);
      return { clients: rows, pagination };
    }
    return {
      clients,
      pagination: {
        currentPage: params?.page || 1,
        totalPages: Math.max(1, Math.ceil(response.data.count / (params?.limit || 10))),
        totalItems: response.data.count,
        itemsPerPage: params?.limit || 10
      }
    };
  },
};
