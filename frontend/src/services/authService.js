import { STORAGE_KEYS } from '../utils/constants';
import { USE_MOCK_API, apiClient } from './apiClient';
import { authService as mockAuth } from './mockApi';
import { profileService } from './profileService';

function persistSession(res) {
  if (res?.token) {
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, res.token);
  }
  localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(res));
  localStorage.setItem('ssn_user', JSON.stringify(res));
}

export const authService = {
  async register({ fullName, email, password, location = 'Remote', bio = '' }) {
    const cleanEmail = email.trim().toLowerCase();

    if (USE_MOCK_API) {
      const res = await mockAuth.register({ fullName, email: cleanEmail, password, location, bio });
      // Do not persist an active login session on registration; user must sign in explicitly
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER_DATA);
      localStorage.removeItem('ssn_user');
      return res;
    }

    const res = await apiClient.post('/auth/register', {
      fullName: fullName.trim(),
      email: cleanEmail,
      password,
    });
    return res;
  },

  async login({ email, password }) {
    const cleanEmail = email.trim().toLowerCase();

    if (USE_MOCK_API) {
      const res = await mockAuth.login({ email: cleanEmail, password });
      persistSession({ ...res, token: res.token || `token_${Date.now()}` });
      return res;
    }

    const res = await apiClient.post('/auth/login', {
      email: cleanEmail,
      password,
    });
    persistSession(res);
    return res;
  },

  async logout() {
    if (!USE_MOCK_API) {
      try {
        await apiClient.post('/auth/logout');
      } finally {
        localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER_DATA);
        localStorage.removeItem('ssn_user');
      }
      return;
    }

    await mockAuth.logout();
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_DATA);
    localStorage.removeItem('ssn_user');
  },

  async getCurrentUser() {
    if (USE_MOCK_API) {
      return await mockAuth.getCurrentUser();
    }
    return await apiClient.get('/auth/me');
  },

  async updateProfile(profileData) {
    return await profileService.updateProfile(profileData);
  },
};

export default authService;
