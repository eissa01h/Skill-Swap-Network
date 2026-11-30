import apiClient, { USE_MOCK_API } from './apiClient';
import { skillService as mockSkills } from './mockApi';

export const learningInterestService = {
  async getLearningInterests() {
    if (USE_MOCK_API) {
      return await mockSkills.getLearningInterests();
    }
    return await apiClient.get('/skills/learning');
  },

  async addLearningInterest(interestData) {
    if (USE_MOCK_API) {
      return await mockSkills.addLearningInterest(interestData);
    }
    return await apiClient.post('/skills/learning', interestData);
  },

  async updateLearningInterest(id, interestData) {
    if (USE_MOCK_API) {
      return await mockSkills.updateLearningInterest(id, interestData);
    }
    return await apiClient.put(`/skills/learning/${id}`, interestData);
  },

  async deleteLearningInterest(id) {
    if (USE_MOCK_API) {
      return await mockSkills.deleteLearningInterest(id);
    }
    return await apiClient.delete(`/skills/learning/${id}`);
  },
};

export default learningInterestService;
