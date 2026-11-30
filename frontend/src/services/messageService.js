import apiClient, { USE_MOCK_API } from './apiClient';
import { messageService as mockMessages } from './mockApi';

export const messageService = {
  async getConversations() {
    if (USE_MOCK_API) {
      return await mockMessages.getConversations();
    }
    return await apiClient.get('/conversations');
  },

  async getMessages(conversationId) {
    if (USE_MOCK_API) {
      const convs = await mockMessages.getConversations();
      const conv = convs.find((c) => c.id === conversationId || c.partner?.id === conversationId);
      return conv ? conv.thread : [];
    }
    return await apiClient.get(`/conversations/${conversationId}/messages`);
  },

  async sendMessage(conversationId, content, partnerInfo = null) {
    if (USE_MOCK_API) {
      return await mockMessages.sendMessage(conversationId, content, partnerInfo);
    }
    return await apiClient.post(`/conversations/${conversationId}/messages`, { content });
  },

  async deleteMessage(conversationId, messageId) {
    if (USE_MOCK_API) {
      return await mockMessages.deleteMessage(conversationId, messageId);
    }
    throw new Error('Deleting individual messages is not supported by the Spring backend (no ChatController endpoint).');
  },

  async deleteConversation(conversationId) {
    if (USE_MOCK_API) {
      return await mockMessages.deleteConversation(conversationId);
    }
    throw new Error('Deleting conversations is not supported by the Spring backend (no ChatController endpoint).');
  },

  async clearConversation(conversationId) {
    if (USE_MOCK_API) {
      return await mockMessages.clearConversation(conversationId);
    }
    throw new Error('Clearing conversations is not supported by the Spring backend (no ChatController endpoint).');
  },

  async canMessagePartner(partnerId, partnerName = '') {
    if (USE_MOCK_API) {
      return await mockMessages.canMessagePartner(partnerId, partnerName);
    }
    throw new Error('Checking partner chat eligibility is not supported by the Spring backend (no ChatController endpoint).');
  },

  async getEligibleChatPartners() {
    if (USE_MOCK_API) {
      return await mockMessages.getEligibleChatPartners();
    }
    throw new Error('Listing eligible chat partners is not supported by the Spring backend (no ChatController endpoint).');
  },
};

export default messageService;
