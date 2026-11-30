import { STORAGE_KEYS } from '../utils/constants';
import apiClient, { USE_MOCK_API } from './apiClient';
import { reviewService as mockReviews } from './mockApi';

export const feedbackService = {
  async getReviews() {
    if (USE_MOCK_API) {
      return await mockReviews.getReviews();
    }
    const storedUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_DATA) || 'null');
    const userId = storedUser?.userId || storedUser?.id;
    if (!userId) {
      throw new Error('User ID is required to fetch reviews from /api/v1/feedback/user/{userId}.');
    }
    return await apiClient.get(`/feedback/user/${userId}`);
  },

  async getUserReviews(userId) {
    if (USE_MOCK_API) {
      return await mockReviews.getReviews(userId);
    }
    return await apiClient.get(`/feedback/user/${userId}`);
  },

  async getExchangeReviews(exchangeId) {
    if (USE_MOCK_API) {
      return [];
    }
    return await apiClient.get(`/feedback/exchange/${exchangeId}`);
  },

  async submitFeedback(feedbackData) {
    if (USE_MOCK_API) {
      return await mockReviews.submitReview(feedbackData);
    }
    return await apiClient.post('/feedback', feedbackData);
  },
};

export default feedbackService;
