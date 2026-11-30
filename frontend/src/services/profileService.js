import { STORAGE_KEYS } from '../utils/constants';
import { USE_MOCK_API, apiClient } from './apiClient';
import { authService as mockAuth, matchService as mockMatch } from './mockApi';

export const profileService = {
  async getOwnProfile() {
    if (USE_MOCK_API) {
      return await mockAuth.getCurrentUser();
    }
    return await apiClient.get('/profiles/me');
  },

  async updateProfile(profileData) {
    if (USE_MOCK_API) {
      const updated = await mockAuth.updateProfile(profileData);
      localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(updated));
      localStorage.setItem('ssn_user', JSON.stringify(updated));
      return updated;
    }

    const updated = await apiClient.put('/profiles/me', profileData);
    localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(updated));
    localStorage.setItem('ssn_user', JSON.stringify(updated));
    return updated;
  },

  async getPublicProfile(userId) {
    if (USE_MOCK_API) {
      if (mockMatch.getPublicProfile) {
        return await mockMatch.getPublicProfile(userId);
      }
      if (mockMatch.getPartnerPublicProfile) {
        return await mockMatch.getPartnerPublicProfile(userId);
      }
      return null;
    }
    return await apiClient.get(`/profiles/${userId}`);
  },
};

export default profileService;
