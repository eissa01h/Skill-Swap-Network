import apiClient, { USE_MOCK_API } from './apiClient';
import { swapService as mockSwap } from './mockApi';

export const exchangeService = {
  async getUserExchanges() {
    if (USE_MOCK_API) {
      return await mockSwap.getActiveExchanges();
    }
    return await apiClient.get('/exchanges');
  },

  async getExchangeById(exchangeId) {
    if (USE_MOCK_API) {
      const list = await mockSwap.getActiveExchanges();
      return list.find((e) => e.id === exchangeId);
    }
    return await apiClient.get(`/exchanges/${exchangeId}`);
  },

  async completeExchange(exchangeId) {
    if (USE_MOCK_API) {
      return await mockSwap.completeExchange(exchangeId);
    }
    return await apiClient.post(`/exchanges/${exchangeId}/complete`);
  },

  async cancelExchange(exchangeId, reason = 'Terminated by participant') {
    if (USE_MOCK_API) {
      return true;
    }
    return await apiClient.post(`/exchanges/${exchangeId}/cancel`, { reason });
  },
};

export default exchangeService;
