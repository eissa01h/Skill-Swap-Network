import apiClient, { USE_MOCK_API } from './apiClient';
import { skillService as mockSkills } from './mockApi';

export const teachingSkillService = {
  async getTeachingSkills() {
    if (USE_MOCK_API) {
      return await mockSkills.getTeachingSkills();
    }
    return await apiClient.get('/skills/teaching');
  },

  async addTeachingSkill(skillData) {
    if (USE_MOCK_API) {
      return await mockSkills.addTeachingSkill(skillData);
    }
    return await apiClient.post('/skills/teaching', skillData);
  },

  async updateTeachingSkill(id, skillData) {
    if (USE_MOCK_API) {
      return await mockSkills.updateTeachingSkill(id, skillData);
    }
    return await apiClient.put(`/skills/teaching/${id}`, skillData);
  },

  async deleteTeachingSkill(id) {
    if (USE_MOCK_API) {
      return await mockSkills.deleteTeachingSkill(id);
    }
    return await apiClient.delete(`/skills/teaching/${id}`);
  },

  async getCatalog() {
    if (USE_MOCK_API) {
      return [
        { id: '1', name: 'React Architecture', category: 'Programming & Tech' },
        { id: '2', name: 'Python Programming', category: 'Programming & Tech' },
        { id: '3', name: 'Conversational Spanish', category: 'Languages' },
        { id: '4', name: 'Acoustic Guitar Fingerpicking', category: 'Music & Audio' },
        { id: '5', name: 'Digital Photography & Editing', category: 'Design & Creative' },
      ];
    }
    return await apiClient.get('/skills');
  },
};

export default teachingSkillService;
