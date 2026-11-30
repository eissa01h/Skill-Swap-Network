import apiClient, { USE_MOCK_API } from './apiClient';
import { adminService as mockAdmin } from './mockApi';

export const adminService = {
  async getStats() {
    if (USE_MOCK_API) {
      return await mockAdmin.getStats();
    }
    return await apiClient.get('/admin/stats');
  },

  async getUsers(search = '') {
    if (USE_MOCK_API) {
      return await mockAdmin.getUsers(search);
    }
    const users = await apiClient.get('/admin/users');
    if (!search.trim()) return users;
    const q = search.trim().toLowerCase();
    return (users || []).filter(
      (u) => u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    );
  },

  async blockUser(userId, reason = 'Administrative suspension') {
    if (USE_MOCK_API) {
      return await mockAdmin.toggleUserBlock(userId);
    }
    return await apiClient.post(`/admin/users/${userId}/block`, { reason });
  },

  async unblockUser(userId, reason = 'Administrative reinstatement') {
    if (USE_MOCK_API) {
      return await mockAdmin.toggleUserBlock(userId);
    }
    return await apiClient.post(`/admin/users/${userId}/unblock`, { reason });
  },

  async toggleUserBlock(userId) {
    if (USE_MOCK_API) {
      return await mockAdmin.toggleUserBlock(userId);
    }
    return await apiClient.post(`/admin/users/${userId}/block`, { reason: 'Status toggled by administrator' });
  },

  async getReports(status = '') {
    if (USE_MOCK_API) {
      const list = await mockAdmin.getReports();
      return status ? list.filter((r) => r.status === status) : list;
    }
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return await apiClient.get(`/admin/reports${query}`);
  },

  async getReportById(reportId) {
    if (USE_MOCK_API) {
      const list = await mockAdmin.getReports();
      return list.find((r) => r.id === reportId);
    }
    return await apiClient.get(`/admin/reports/${reportId}`);
  },

  async resolveReport(reportId, action, notes = '') {
    if (USE_MOCK_API) {
      return await mockAdmin.resolveReport(reportId, action);
    }
    return await apiClient.post(`/admin/reports/${reportId}/resolve`, { action, notes });
  },

  async getAuditLogs() {
    if (USE_MOCK_API) {
      return [];
    }
    return await apiClient.get('/admin/audit-logs');
  },
};

export default adminService;
