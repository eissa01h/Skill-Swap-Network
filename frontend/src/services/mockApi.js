import { isAdminEmail, determineUserRole } from '../config/supabaseClient.js';
import {
  MOCK_CURRENT_USER,
  MOCK_ADMIN_USER,
  MOCK_TEACHING_SKILLS,
  MOCK_LEARNING_INTERESTS,
  MOCK_MATCHES,
  MOCK_EXCHANGE_REQUESTS,
  MOCK_ACTIVE_EXCHANGES,
  MOCK_SCHEDULED_LESSONS,
  MOCK_MESSAGES,
  MOCK_REVIEWS,
  MOCK_NOTIFICATIONS,
  MOCK_ADMIN_USERS,
  MOCK_ADMIN_REPORTS,
} from '../utils/mockData.js';

const STORAGE_KEYS = {
  USER: 'ssn_user',
  ACCOUNTS: 'ssn_accounts',
  TEACHING_SKILLS: 'ssn_teaching_skills',
  LEARNING_INTERESTS: 'ssn_learning_interests',
  MATCHES: 'ssn_matches',
  EXCHANGES: 'ssn_exchanges',
  REQUESTS_INCOMING: 'ssn_requests_incoming',
  REQUESTS_OUTGOING: 'ssn_requests_outgoing',
  LESSONS: 'ssn_lessons',
  MESSAGES: 'ssn_messages',
  FRIENDS: 'ssn_friends',
  REVIEWS: 'ssn_reviews',
  NOTIFICATIONS: 'ssn_notifications',
  ADMIN_USERS: 'ssn_admin_users',
  ADMIN_REPORTS: 'ssn_admin_reports',
};

let idCounter = 0;
function nextId(prefix) {
  idCounter += 1;
  return `${prefix}_${Date.now()}_${idCounter}`;
}

function getStored(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

function setStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('Storage write error:', e);
  }
}

// -------------------------------------------------------------
// 1. Auth Service
// -------------------------------------------------------------
export const authService = {
  async getCurrentUser() {
    return getStored(STORAGE_KEYS.USER, MOCK_CURRENT_USER);
  },

  async login({ email, password }) {
    if (!email || !password) {
      throw new Error('Email and password are required.');
    }
    const clean = String(email).trim().toLowerCase();

    const accounts = getStored(STORAGE_KEYS.ACCOUNTS, []);
    const found = accounts.find((a) => a.email === clean);

    // All users (including the designated admin) must have a stored account and valid password
    if (!found) {
      throw new Error('No account found with these details. Please create an account first');
    }

    if (!found.password || found.password !== password) {
      throw new Error('Invalid login credentials. Please check your password.');
    }

    if (isAdminEmail(clean)) {
      const adminUser = {
        ...MOCK_ADMIN_USER,
        ...found,
        id: found.id,
        email: clean,
        role: 'ROLE_ADMIN',
        fullName: found.fullName || 'Eissa (Admin)',
        name: found.fullName || 'Eissa (Admin)',
        token: `admin_token_${Date.now()}`,
      };
      setStored(STORAGE_KEYS.USER, adminUser);
      return adminUser;
    }

    const user = {
      ...MOCK_CURRENT_USER,
      ...found,
      role: 'ROLE_USER',
      token: `token_${Date.now()}`,
    };
    setStored(STORAGE_KEYS.USER, user);
    return user;
  },

  async register(formData) {
    if (!formData.email || !formData.fullName || !formData.password) {
      throw new Error('Please fill in all required registration fields.');
    }
    const clean = String(formData.email).trim().toLowerCase();
    const role = determineUserRole(clean);

    const accounts = getStored(STORAGE_KEYS.ACCOUNTS, []);
    const existingIndex = accounts.findIndex((a) => a.email === clean);

    const accountRecord = {
      id: nextId('usr'),
      fullName: formData.fullName.trim(),
      email: clean,
      password: formData.password,
      role: role,
      location: formData.location || 'Remote',
      bio: formData.bio || 'New member on Skill Swap Network.',
      averageRating: 5.0,
      totalReviews: 0,
      completedSwaps: 0,
    };

    if (existingIndex >= 0) {
      accounts[existingIndex] = accountRecord;
    } else {
      accounts.push(accountRecord);
    }
    setStored(STORAGE_KEYS.ACCOUNTS, accounts);

    const newUser = {
      ...accountRecord,
      token: `token_${Date.now()}`,
    };
    setStored(STORAGE_KEYS.USER, newUser);
    return newUser;
  },

  async updateProfile(updates) {
    const current = getStored(STORAGE_KEYS.USER, MOCK_CURRENT_USER);
    const updated = { ...current, ...updates };
    if (updates.avatarUrl && !updated.avatar) {
      updated.avatar = updates.avatarUrl;
    }
    if (updates.avatar && !updated.avatarUrl) {
      updated.avatarUrl = updates.avatar;
    }
    setStored(STORAGE_KEYS.USER, updated);

    // Synchronize account record if exists
    try {
      const accounts = getStored(STORAGE_KEYS.ACCOUNTS, []);
      const idx = accounts.findIndex((a) => a.id === updated.id || a.email === updated.email);
      if (idx >= 0) {
        accounts[idx] = { ...accounts[idx], ...updates, avatar: updated.avatarUrl, avatarUrl: updated.avatarUrl };
        setStored(STORAGE_KEYS.ACCOUNTS, accounts);
      }
    } catch {
      // Storage access safeguard
    }

    // Synchronize reviews written by the current user (matched strictly by authorId)
    try {
      const newAvatar = updated.avatarUrl || updated.avatar;
      const userName = updated.fullName || updated.name;
      if (updated.id && (newAvatar || userName)) {
        const reviews = getStored(STORAGE_KEYS.REVIEWS, MOCK_REVIEWS);
        const updatedReviews = reviews.map((r) => {
          if (r.authorId && r.authorId === updated.id) {
            return {
              ...r,
              authorAvatar: newAvatar || r.authorAvatar,
              authorName: userName || r.authorName,
            };
          }
          return r;
        });
        setStored(STORAGE_KEYS.REVIEWS, updatedReviews);
      }
    } catch {
      // Storage access safeguard
    }

    return updated;
  },

  async logout() {
    localStorage.removeItem(STORAGE_KEYS.USER);
  },
};

// -------------------------------------------------------------
// 2. Skill Service (With Duplicate Prevention)
// -------------------------------------------------------------
export const skillService = {
  async getTeachingSkills() {
    return getStored(STORAGE_KEYS.TEACHING_SKILLS, MOCK_TEACHING_SKILLS);
  },

  async addTeachingSkill(skill) {
    if (!skill || !skill.name || !skill.name.trim()) {
      throw new Error('Skill name is required.');
    }
    const list = getStored(STORAGE_KEYS.TEACHING_SKILLS, MOCK_TEACHING_SKILLS);
    const normalizedName = skill.name.trim().toLowerCase();

    // Prevent duplicates
    const duplicate = list.some(s => s.name.trim().toLowerCase() === normalizedName);
    if (duplicate) {
      throw new Error(`You already have a teaching skill named "${skill.name.trim()}".`);
    }

    const created = {
      id: `ts_${Date.now()}`,
      name: skill.name.trim(),
      category: skill.category || 'Software Development',
      level: skill.level || 'INTERMEDIATE',
      experienceYears: skill.experienceYears || '1 year',
      description: skill.description || '',
      studentsHelped: 0,
    };
    const updated = [created, ...list];
    setStored(STORAGE_KEYS.TEACHING_SKILLS, updated);
    return created;
  },

  async updateTeachingSkill(id, updates) {
    const list = getStored(STORAGE_KEYS.TEACHING_SKILLS, MOCK_TEACHING_SKILLS);
    const updated = list.map(s => s.id === id ? { ...s, ...updates } : s);
    setStored(STORAGE_KEYS.TEACHING_SKILLS, updated);
    return updated.find(s => s.id === id);
  },

  async deleteTeachingSkill(id) {
    const list = getStored(STORAGE_KEYS.TEACHING_SKILLS, MOCK_TEACHING_SKILLS);
    const updated = list.filter(s => s.id !== id);
    setStored(STORAGE_KEYS.TEACHING_SKILLS, updated);
    return true;
  },

  async getLearningInterests() {
    return getStored(STORAGE_KEYS.LEARNING_INTERESTS, MOCK_LEARNING_INTERESTS);
  },

  async addLearningInterest(interest) {
    if (!interest || !interest.name || !interest.name.trim()) {
      throw new Error('Learning goal name is required.');
    }
    const list = getStored(STORAGE_KEYS.LEARNING_INTERESTS, MOCK_LEARNING_INTERESTS);
    const normalizedName = interest.name.trim().toLowerCase();

    // Prevent duplicates
    const duplicate = list.some(i => i.name.trim().toLowerCase() === normalizedName);
    if (duplicate) {
      throw new Error(`You already have a learning goal named "${interest.name.trim()}".`);
    }

    const created = {
      id: `li_${Date.now()}`,
      name: interest.name.trim(),
      category: interest.category || 'Languages',
      currentLevel: interest.currentLevel || 'BEGINNER',
      targetLevel: interest.targetLevel || 'INTERMEDIATE',
      goal: interest.goal || '',
    };
    const updated = [created, ...list];
    setStored(STORAGE_KEYS.LEARNING_INTERESTS, updated);
    return created;
  },

  async updateLearningInterest(id, updates) {
    const list = getStored(STORAGE_KEYS.LEARNING_INTERESTS, MOCK_LEARNING_INTERESTS);
    const updated = list.map(i => i.id === id ? { ...i, ...updates } : i);
    setStored(STORAGE_KEYS.LEARNING_INTERESTS, updated);
    return updated.find(i => i.id === id);
  },

  async deleteLearningInterest(id) {
    const list = getStored(STORAGE_KEYS.LEARNING_INTERESTS, MOCK_LEARNING_INTERESTS);
    const updated = list.filter(i => i.id !== id);
    setStored(STORAGE_KEYS.LEARNING_INTERESTS, updated);
    return true;
  },
};

// -------------------------------------------------------------
// 3. Match & Partner Search Service
// -------------------------------------------------------------
export const matchService = {
  async getRecommendedMatches() {
    return getStored(STORAGE_KEYS.MATCHES, MOCK_MATCHES);
  },

  async searchPartners({ query = '', category = 'All Categories', minRating = 0 }) {
    const allPartners = [
      {
        id: 'usr_002',
        name: 'Carlos Rodriguez',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        title: 'Bilingual Translator & Tech Enthusiast',
        location: 'Austin, TX',
        rating: 5.0,
        reviewsCount: 19,
        category: 'Languages',
        teaches: 'Conversational Spanish (Native)',
        wants: 'React Architecture',
        bio: 'Native Spanish speaker from Madrid now living in the US. Eager to switch careers into tech and need mentorship in React!',
        availability: 'Weekends, Evenings',
        mutualMatch: true,
      },
      {
        id: 'usr_003',
        name: 'Elena Rostova',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
        title: 'Commercial Portrait Photographer',
        location: 'Seattle, WA',
        rating: 4.9,
        reviewsCount: 31,
        category: 'Design & Creative',
        teaches: 'Digital Photography & Lightroom',
        wants: 'Python & Data Structures',
        bio: 'Photographer with 8 years studio experience. Wanting to learn Python for automation and image sorting algorithms.',
        availability: 'Saturday mornings',
        mutualMatch: true,
      },
      {
        id: 'usr_004',
        name: 'Marcus Vance',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
        title: 'Acoustic Guitarist & Singer-Songwriter',
        location: 'Nashville, TN',
        rating: 4.85,
        reviewsCount: 15,
        category: 'Music & Audio',
        teaches: 'Acoustic Guitar Fingerpicking',
        wants: 'Classical Piano Basics',
        bio: 'Full-time musician teaching guitar chords and acoustic rhythm. Looking to improve keyboard accompaniment.',
        availability: 'Weekday nights',
        mutualMatch: true,
      },
      {
        id: 'usr_005',
        name: 'Liam Becker',
        avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=200&auto=format&fit=crop&q=80',
        title: 'Senior Product Designer',
        location: 'Berlin / Remote',
        rating: 4.9,
        reviewsCount: 22,
        category: 'Design & Creative',
        teaches: 'Figma UI/UX & Design Systems',
        wants: 'React Architecture',
        bio: 'Designer passionate about design tokens and component libraries. Looking to exchange for frontend coding.',
        availability: 'Flexible weekends',
        mutualMatch: false,
      },
      {
        id: 'usr_006',
        name: 'Amara Okafor',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        title: 'SEO Specialist & Content Strategist',
        location: 'London, UK',
        rating: 5.0,
        reviewsCount: 14,
        category: 'Business & Marketing',
        teaches: 'Growth Marketing & Technical SEO',
        wants: 'Python Automation',
        bio: 'Helps startups scale search visibility. Looking for Python mentorship to write scraper tools.',
        availability: 'Evenings UTC',
        mutualMatch: false,
      },
    ];

    return allPartners.filter(p => {
      const q = query.trim().toLowerCase();
      const matchesText = !q ||
        p.name.toLowerCase().includes(q) ||
        p.teaches.toLowerCase().includes(q) ||
        p.wants.toLowerCase().includes(q) ||
        p.bio.toLowerCase().includes(q);

      const matchesCat = category === 'All Categories' || p.category === category;
      const matchesRating = Number(p.rating) >= Number(minRating);

      return matchesText && matchesCat && matchesRating;
    });
  },

  async getPublicProfile(userId) {
    const cleanId = decodeURIComponent(String(userId || '')).trim();
    const lowerId = cleanId.toLowerCase();

    const currentUser = getStored(STORAGE_KEYS.USER, MOCK_CURRENT_USER);
    if (
      currentUser &&
      (currentUser.id === cleanId ||
        currentUser.email?.toLowerCase() === lowerId ||
        currentUser.fullName?.toLowerCase() === lowerId ||
        currentUser.name?.toLowerCase() === lowerId)
    ) {
      const teaching = getStored(STORAGE_KEYS.TEACHING_SKILLS, MOCK_TEACHING_SKILLS);
      const learning = getStored(STORAGE_KEYS.LEARNING_INTERESTS, MOCK_LEARNING_INTERESTS);
      return {
        id: currentUser.id,
        name: currentUser.fullName || currentUser.name || 'Member',
        fullName: currentUser.fullName || currentUser.name || 'Member',
        avatar: currentUser.avatarUrl || currentUser.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        avatarUrl: currentUser.avatarUrl || currentUser.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        title: currentUser.title || 'Community Member',
        location: currentUser.location || 'Remote',
        bio: currentUser.bio || '',
        rating: currentUser.averageRating || 4.95,
        reviewsCount: currentUser.totalReviews || 24,
        teachingSkills: teaching,
        learningGoals: learning,
      };
    }

    const all = await this.searchPartners({});
    const found = all.find(
      (p) => p.id === cleanId || p.name?.toLowerCase() === lowerId
    );
    if (found) {
      return {
        ...found,
        avatar: found.avatar || found.avatarUrl,
        teachingSkills: [
          { name: found.teaches, level: 'ADVANCED', description: 'Experienced practitioner.' },
        ],
        learningGoals: [
          { name: found.wants, targetLevel: 'INTERMEDIATE' },
        ],
      };
    }

    const accounts = getStored(STORAGE_KEYS.ACCOUNTS, []);
    const account = accounts.find(
      (a) =>
        a.id === cleanId ||
        a.email?.toLowerCase() === lowerId ||
        a.fullName?.toLowerCase() === lowerId ||
        a.name?.toLowerCase() === lowerId
    );
    if (account) {
      return {
        id: account.id,
        name: account.fullName || account.name || 'Member',
        fullName: account.fullName || account.name || 'Member',
        avatar: account.avatarUrl || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        avatarUrl: account.avatarUrl || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        title: account.title || 'Community Member',
        location: account.location || 'Remote',
        rating: account.averageRating || 5.0,
        reviewsCount: account.totalReviews || 0,
        bio: account.bio || 'New member on Skill Swap Network.',
        teachingSkills: [{ name: 'Web Development', level: 'ADVANCED' }],
        learningGoals: [{ name: 'Conversational Spanish', targetLevel: 'BEGINNER' }],
      };
    }

    // Check matches, requests, active exchanges, messages, reviews, lessons, and admin directory
    const matches = getStored(STORAGE_KEYS.MATCHES, MOCK_MATCHES);
    const matchedEntry = matches.find(
      (m) => m.user?.id === cleanId || m.user?.name?.toLowerCase() === lowerId
    );
    if (matchedEntry?.user) {
      return {
        ...matchedEntry.user,
        bio: matchedEntry.bio || matchedEntry.user.bio || 'Active member on Skill Swap Network.',
        teachingSkills: [{ name: matchedEntry.teachesYou, level: 'ADVANCED' }],
        learningGoals: [{ name: matchedEntry.wantsFromYou, targetLevel: 'INTERMEDIATE' }],
        mutualMatch: true,
      };
    }

    const incoming = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);
    const outgoing = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    for (const req of [...incoming, ...outgoing]) {
      const person = req.sender || req.recipient || req.partner;
      if (person && (person.id === cleanId || person.name?.toLowerCase() === lowerId)) {
        return {
          id: person.id || cleanId,
          name: person.name || 'Community Member',
          avatar: person.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
          title: 'Skill Exchange Member',
          location: person.location || 'Remote',
          rating: person.rating || 4.9,
          reviewsCount: 12,
          bio: req.message || 'Active member exchanging skills on Skill Swap Network.',
          teachingSkills: [{ name: req.theyOffer || req.youWant || 'Skill Sharing', level: 'ADVANCED' }],
          learningGoals: [{ name: req.theyWant || req.youOffer || 'New Skills', targetLevel: 'INTERMEDIATE' }],
        };
      }
    }

    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const exchangeMatch = exchanges.find(
      (e) => e.partner?.id === cleanId || e.partner?.name?.toLowerCase() === lowerId
    );
    if (exchangeMatch?.partner) {
      return {
        id: exchangeMatch.partner.id || cleanId,
        name: exchangeMatch.partner.name,
        avatar: exchangeMatch.partner.avatar,
        title: 'Active Swap Partner',
        location: 'Remote',
        rating: 4.9,
        reviewsCount: 16,
        bio: exchangeMatch.notes || 'Active swap partner on Skill Swap Network.',
        teachingSkills: [{ name: exchangeMatch.skillYouLearn || 'Skill Sharing', level: 'ADVANCED' }],
        learningGoals: [{ name: exchangeMatch.skillYouTeach || 'New Skills', targetLevel: 'INTERMEDIATE' }],
      };
    }

    const conversations = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const convMatch = conversations.find(
      (c) => c.partner?.id === cleanId || c.partner?.name?.toLowerCase() === lowerId
    );
    if (convMatch?.partner) {
      return {
        id: convMatch.partner.id || cleanId,
        name: convMatch.partner.name,
        avatar: convMatch.partner.avatar,
        title: 'Community Member',
        location: 'Remote',
        rating: 4.9,
        reviewsCount: 14,
        bio: 'Active member participating in peer discussions and skill swaps.',
        teachingSkills: [{ name: 'Peer Mentoring', level: 'ADVANCED' }],
        learningGoals: [{ name: 'Cross-Disciplinary Skills', targetLevel: 'INTERMEDIATE' }],
      };
    }

    const reviews = getStored(STORAGE_KEYS.REVIEWS, MOCK_REVIEWS);
    const revMatch = reviews.find(
      (r) => r.authorId === cleanId || r.authorName?.toLowerCase() === lowerId
    );
    if (revMatch) {
      return {
        id: revMatch.authorId || cleanId,
        name: revMatch.authorName || 'Community Member',
        avatar: revMatch.authorAvatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        title: 'Verified Peer Reviewer',
        location: 'Remote',
        rating: revMatch.rating || 5.0,
        reviewsCount: 10,
        bio: 'Verified Skill Swap Network member who has completed peer learning sessions.',
        teachingSkills: [{ name: revMatch.skillTaught || 'Skill Sharing', level: 'ADVANCED' }],
        learningGoals: [{ name: 'Continuous Learning', targetLevel: 'INTERMEDIATE' }],
      };
    }

    const adminUsers = getStored(STORAGE_KEYS.ADMIN_USERS, MOCK_ADMIN_USERS);
    const adminMatch = adminUsers.find(
      (u) => u.id === cleanId || u.name?.toLowerCase() === lowerId
    );
    if (adminMatch) {
      return {
        id: adminMatch.id,
        name: adminMatch.name,
        avatar: adminMatch.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        title: adminMatch.status === 'BLOCKED' ? 'Account Restricted' : 'Community Member',
        location: 'Remote',
        rating: adminMatch.rating || 4.8,
        reviewsCount: adminMatch.swapsCount || 5,
        bio: `Member since ${adminMatch.joinedDate || '2026'} with ${adminMatch.skillsCount || 2} listed skills.`,
        teachingSkills: [{ name: 'Community Skills', level: 'ADVANCED' }],
        learningGoals: [{ name: 'Peer Learning', targetLevel: 'INTERMEDIATE' }],
      };
    }

    return {
      id: cleanId || userId,
      name: 'Community Member',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
      title: 'Active Skill Exchanger',
      location: 'Remote',
      rating: 5.0,
      reviewsCount: 12,
      bio: 'Lifelong learner actively participating in skill exchanges.',
      teachingSkills: [{ name: 'Web Development', level: 'ADVANCED' }],
      learningGoals: [{ name: 'Conversational French', targetLevel: 'BEGINNER' }],
    };
  },

  async getPartnerPublicProfile(userId) {
    return await this.getPublicProfile(userId);
  },
};

// -------------------------------------------------------------
// 4. Swap Request & Exchange Lifecycle Service
// -------------------------------------------------------------
export const swapService = {
  async getIncomingRequests() {
    const list = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);
    const currentUser = getStored(STORAGE_KEYS.USER, null);
    const userName = currentUser?.fullName || currentUser?.name || '';
    const firstName = userName ? (userName.split(' ')[0] || userName) : '';

    return list.map(req => ({
      ...req,
      message: req.message
        ? (firstName ? req.message.replace(/\bSarah\b/gi, firstName) : req.message.replace(/Hi Sarah!/gi, 'Hi!'))
        : req.message,
    }));
  },

  async getOutgoingRequests() {
    const list = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    // Ensure Carlos Rodriguez starts fresh if the old pre-seeded request existed in localStorage
    return list.filter(r => !(r.id === 'req_out_01' && (r.recipient?.id === 'usr_002' || r.recipient?.name === 'Carlos Rodriguez')));
  },

  async createProposal({ partner, youOffer, youWant, message, proposedSchedule }) {
    if (!youOffer || !youWant) {
      throw new Error('Please select both offered and requested skills.');
    }
    const outgoing = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    const newProposal = {
      id: `req_out_${Date.now()}`,
      recipient: {
        id: partner.id,
        name: partner.name,
        avatar: partner.avatar,
        location: partner.location,
        rating: partner.rating,
      },
      youOffer,
      youWant,
      proposedSchedule: proposedSchedule || '1 hour weekly',
      message: message || 'Hi! Would love to trade skills with you.',
      date: 'Just now',
      status: 'PENDING',
    };
    const updated = [newProposal, ...outgoing];
    setStored(STORAGE_KEYS.REQUESTS_OUTGOING, updated);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ssn_requests_updated'));
    }
    return newProposal;
  },

  async acceptRequest(requestId) {
    const incoming = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);
    const target = incoming.find(r => r.id === requestId);
    if (!target) throw new Error('Request not found');

    const updatedIncoming = incoming.map(r => r.id === requestId ? { ...r, status: 'ACCEPTED' } : r);
    setStored(STORAGE_KEYS.REQUESTS_INCOMING, updatedIncoming);

    // Also add to Active Exchanges
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const newExchange = {
      id: `exc_${Date.now()}`,
      partner: {
        id: target.sender.id,
        name: target.sender.name,
        avatar: target.sender.avatar,
        email: 'partner@skillswap.network',
      },
      skillYouTeach: target.theyWant,
      skillYouLearn: target.theyOffer,
      sessionsCompleted: 0,
      totalSessionsPlanned: 6,
      nextSession: 'To be scheduled in Lesson Schedule',
      status: 'ACTIVE',
      notes: `Agreement initiated via swap request on ${new Date().toLocaleDateString()}`,
    };
    setStored(STORAGE_KEYS.EXCHANGES, [newExchange, ...exchanges]);

    try {
      const notifications = getStored(STORAGE_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS);
      const senderName = target?.sender?.name;
      const updatedNotifs = notifications.map(n => {
        if (n.type === 'SWAP_REQUEST' && (!senderName || n.message?.includes(senderName) || n.link === '/app/requests')) {
          return { ...n, isRead: true };
        }
        return n;
      });
      setStored(STORAGE_KEYS.NOTIFICATIONS, updatedNotifs);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ssn_notifications_updated'));
        window.dispatchEvent(new Event('ssn_requests_updated'));
      }
    } catch {
      // storage safeguard
    }

    return true;
  },

  async declineRequest(requestId) {
    const incoming = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);
    const target = incoming.find(r => r.id === requestId);
    const updatedIncoming = incoming.map(r => r.id === requestId ? { ...r, status: 'DECLINED' } : r);
    setStored(STORAGE_KEYS.REQUESTS_INCOMING, updatedIncoming);

    try {
      const notifications = getStored(STORAGE_KEYS.NOTIFICATIONS, MOCK_NOTIFICATIONS);
      const senderName = target?.sender?.name;
      const updatedNotifs = notifications.map(n => {
        if (n.type === 'SWAP_REQUEST' && (!senderName || n.message?.includes(senderName) || n.link === '/app/requests')) {
          return { ...n, isRead: true };
        }
        return n;
      });
      setStored(STORAGE_KEYS.NOTIFICATIONS, updatedNotifs);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ssn_notifications_updated'));
        window.dispatchEvent(new Event('ssn_requests_updated'));
      }
    } catch {
      // storage safeguard
    }

    return true;
  },

  async cancelRequest(requestId) {
    const outgoing = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    const updatedOutgoing = outgoing.map(r => r.id === requestId ? { ...r, status: 'CANCELLED' } : r);
    setStored(STORAGE_KEYS.REQUESTS_OUTGOING, updatedOutgoing);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ssn_requests_updated'));
    }
    return true;
  },

  async getActiveExchanges() {
    return getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
  },

  async completeExchange(exchangeId) {
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const updated = exchanges.map(e => e.id === exchangeId ? { ...e, status: 'COMPLETED', sessionsCompleted: e.totalSessionsPlanned } : e);
    setStored(STORAGE_KEYS.EXCHANGES, updated);
    return true;
  },
};

export const MOCK_FRIENDS = [
  {
    id: 'usr_002',
    name: 'Carlos Rodriguez',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
    title: 'Conversational Spanish (Native)',
    status: 'Friend',
  },
  {
    id: 'usr_003',
    name: 'Elena Rostova',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
    title: 'Classical Piano & Music Theory',
    status: 'Friend',
  },
];

// -------------------------------------------------------------
// 5. Messaging Service
// -------------------------------------------------------------
export const messageService = {
  async canMessagePartner(partnerId, partnerName) {
    if (!partnerId && !partnerName) return false;

    // 1. Check if they are in friends list
    const friends = getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
    const isFriend = friends.some(f =>
      (partnerId && (f.id === partnerId || f.id === `usr_${partnerId}`)) ||
      (partnerName && f.name.toLowerCase() === partnerName.toLowerCase())
    );
    if (isFriend) return true;

    // 2. Check active exchanges
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const isExchangePartner = exchanges.some(e =>
      (partnerId && (e.partner?.id === partnerId || e.id === partnerId)) ||
      (partnerName && e.partner?.name?.toLowerCase() === partnerName.toLowerCase())
    );
    if (isExchangePartner) return true;

    // 3. Check accepted outgoing swap requests
    const outgoing = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    const isAcceptedOutgoing = outgoing.some(r =>
      r.status === 'ACCEPTED' && (
        (partnerId && (r.recipient?.id === partnerId || r.partner?.id === partnerId)) ||
        (partnerName && (r.recipient?.name?.toLowerCase() === partnerName.toLowerCase() || r.partner?.name?.toLowerCase() === partnerName.toLowerCase()))
      )
    );
    if (isAcceptedOutgoing) return true;

    // 4. Check accepted incoming swap requests
    const incoming = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);
    const isAcceptedIncoming = incoming.some(r =>
      r.status === 'ACCEPTED' && (
        (partnerId && (r.sender?.id === partnerId || r.partner?.id === partnerId)) ||
        (partnerName && (r.sender?.name?.toLowerCase() === partnerName.toLowerCase() || r.partner?.name?.toLowerCase() === partnerName.toLowerCase()))
      )
    );
    return isAcceptedIncoming;
  },

  async getEligibleChatPartners() {
    const friends = getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const outgoing = getStored(STORAGE_KEYS.REQUESTS_OUTGOING, MOCK_EXCHANGE_REQUESTS.outgoing);
    const incoming = getStored(STORAGE_KEYS.REQUESTS_INCOMING, MOCK_EXCHANGE_REQUESTS.incoming);

    const eligibleMap = new Map();

    // Friends
    friends.forEach(f => {
      const key = f.id || f.name.toLowerCase();
      eligibleMap.set(key, {
        id: f.id,
        name: f.name,
        avatar: f.avatar,
        title: f.title || 'Friend',
        relationship: 'Friend',
      });
    });

    // Active exchange partners
    exchanges.forEach(e => {
      if (e.partner) {
        const key = e.partner.id || e.partner.name.toLowerCase();
        eligibleMap.set(key, {
          id: e.partner.id,
          name: e.partner.name,
          avatar: e.partner.avatar,
          title: `Active Swap (${e.skillYouLearn || 'Skill Exchange'})`,
          relationship: 'Accepted Swap Partner',
        });
      }
    });

    // Accepted outgoing
    outgoing.filter(r => r.status === 'ACCEPTED').forEach(r => {
      const p = r.recipient || r.partner;
      if (p) {
        const key = p.id || p.name.toLowerCase();
        eligibleMap.set(key, {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          title: `Accepted Swap (${r.youWant || 'Swap'})`,
          relationship: 'Accepted Swap Partner',
        });
      }
    });

    // Accepted incoming
    incoming.filter(r => r.status === 'ACCEPTED').forEach(r => {
      const p = r.sender || r.partner;
      if (p) {
        const key = p.id || p.name.toLowerCase();
        eligibleMap.set(key, {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          title: `Accepted Swap (${r.theyOffer || 'Swap'})`,
          relationship: 'Accepted Swap Partner',
        });
      }
    });

    return Array.from(eligibleMap.values());
  },

  async getConversations() {
    const list = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const currentUser = getStored(STORAGE_KEYS.USER, null);
    const userName = currentUser?.fullName || currentUser?.name || '';
    const firstName = userName ? (userName.split(' ')[0] || userName) : '';

    return list.map(c => ({
      ...c,
      thread: c.thread.map(m => ({
        ...m,
        sender: m.isSelf ? (firstName || 'You') : m.sender,
        text: m.text
          ? (firstName ? m.text.replace(/\bSarah\b/gi, firstName) : m.text.replace(/(¡Hola|Hi) Sarah!/gi, '$1!'))
          : m.text,
      })),
    }));
  },

  async sendMessage(partnerId, text, partnerInfo = null) {
    if (!text.trim()) return null;
    const canMessage = await this.canMessagePartner(partnerId, partnerInfo?.name);
    if (!canMessage) {
      throw new Error('Direct messaging is only permitted with accepted swap partners and friends.');
    }
    const conversations = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const currentUser = getStored(STORAGE_KEYS.USER, null);
    const senderName = currentUser?.fullName?.split(' ')[0] || currentUser?.name?.split(' ')[0] || 'You';

    const newMsg = {
      id: `t_${Date.now()}`,
      sender: senderName,
      text: text.trim(),
      time: 'Just now',
      isSelf: true,
    };

    let found = false;
    const updated = conversations.map(c => {
      if (c.partner?.id === partnerId || c.id === partnerId) {
        found = true;
        return {
          ...c,
          thread: [...(c.thread || []), newMsg],
        };
      }
      return c;
    });

    if (!found) {
      const newConv = {
        id: `msg_${Date.now()}`,
        partner: partnerInfo || {
          id: partnerId,
          name: 'Community Member',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
          status: 'Online',
        },
        thread: [newMsg],
      };
      updated.unshift(newConv);
    }

    setStored(STORAGE_KEYS.MESSAGES, updated);
    return newMsg;
  },

  async deleteMessage(partnerId, messageId) {
    const conversations = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const updated = conversations.map(c => {
      if (c.partner.id === partnerId || c.id === partnerId) {
        return {
          ...c,
          thread: c.thread.filter(m => m.id !== messageId),
        };
      }
      return c;
    });
    setStored(STORAGE_KEYS.MESSAGES, updated);
    return true;
  },

  async deleteConversation(partnerId) {
    const conversations = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const updated = conversations.filter(c => c.partner.id !== partnerId && c.id !== partnerId);
    setStored(STORAGE_KEYS.MESSAGES, updated);
    return true;
  },

  async clearConversation(partnerId) {
    const conversations = getStored(STORAGE_KEYS.MESSAGES, MOCK_MESSAGES);
    const updated = conversations.map(c => {
      if (c.partner.id === partnerId || c.id === partnerId) {
        return {
          ...c,
          thread: [],
        };
      }
      return c;
    });
    setStored(STORAGE_KEYS.MESSAGES, updated);
    return true;
  },
};

// -------------------------------------------------------------
// 5.1 Friends Service
// -------------------------------------------------------------
export const friendService = {
  async getFriends() {
    return getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
  },

  async addFriend(partner) {
    if (!partner) return false;
    const friends = getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
    const partnerId = partner.id;
    const partnerName = partner.name || partner.fullName;
    const exists = friends.some(f =>
      (partnerId && f.id === partnerId) ||
      (partnerName && f.name.toLowerCase() === partnerName.toLowerCase())
    );
    if (!exists) {
      const newFriend = {
        id: partnerId || `fr_${Date.now()}`,
        name: partnerName || 'Community Member',
        avatar: partner.avatar || partner.avatarUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
        title: partner.title || partner.teaches || 'Community Friend',
        status: 'Friend',
      };
      setStored(STORAGE_KEYS.FRIENDS, [newFriend, ...friends]);
    }
    return true;
  },

  async removeFriend(partnerId) {
    const friends = getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
    const updated = friends.filter(f => f.id !== partnerId && f.name !== partnerId);
    setStored(STORAGE_KEYS.FRIENDS, updated);
    return true;
  },

  async isFriend(partnerId, partnerName = '') {
    const friends = getStored(STORAGE_KEYS.FRIENDS, MOCK_FRIENDS);
    return friends.some(f =>
      (partnerId && f.id === partnerId) ||
      (partnerName && f.name.toLowerCase() === partnerName.toLowerCase())
    );
  },
};

// -------------------------------------------------------------
// 6. Scheduling Service
// -------------------------------------------------------------
export const scheduleService = {
  async getLessons() {
    return getStored(STORAGE_KEYS.LESSONS, MOCK_SCHEDULED_LESSONS);
  },

  async scheduleLesson(lessonData) {
    if (!lessonData.topic || !lessonData.dateTime) {
      throw new Error('Topic and Date/Time are required.');
    }
    const lessons = getStored(STORAGE_KEYS.LESSONS, MOCK_SCHEDULED_LESSONS);
    const created = {
      id: `les_${Date.now()}`,
      partnerName: lessonData.partnerName || 'Carlos Rodriguez',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
      topic: lessonData.topic,
      type: lessonData.type || 'TEACHING',
      dateTime: lessonData.dateTime,
      status: 'UPCOMING',
      meetingLink: lessonData.meetingLink || 'https://meet.jit.si/skillswap-session',
    };
    const updated = [created, ...lessons];
    setStored(STORAGE_KEYS.LESSONS, updated);
    return created;
  },
};

// -------------------------------------------------------------
// 7. Review & Feedback Service
// -------------------------------------------------------------
export const reviewService = {
  async getReviews(partnerId) {
    const list = getStored(STORAGE_KEYS.REVIEWS, MOCK_REVIEWS);
    const currentUser = getStored(STORAGE_KEYS.USER, null);
    const currentId = currentUser?.id;
    const currentName = currentUser?.fullName || currentUser?.name || '';
    const currentAvatar = currentUser?.avatarUrl || currentUser?.avatar || '';

    const filtered = partnerId
      ? list.filter((r) => r.partnerId === partnerId)
      : list;

    return filtered.map((r) => {
      if (currentId && r.authorId && r.authorId === currentId) {
        return {
          ...r,
          authorAvatar: currentAvatar || r.authorAvatar,
          authorName: currentName || r.authorName,
        };
      }
      return r;
    });
  },

  async submitReview({ partner, partnerId, exchangeId, skill, rating, comment }) {
    if (!comment || !comment.trim()) {
      throw new Error('Please write a feedback comment.');
    }

    const currentUser = getStored(STORAGE_KEYS.USER, MOCK_CURRENT_USER);
    const authorId = currentUser?.id || MOCK_CURRENT_USER.id;
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);

    const targetPartnerId = typeof partner === 'object' ? partner?.id : partnerId;
    const targetPartnerName = (typeof partner === 'object' ? partner?.name : partner)?.trim().toLowerCase();

    // Find a COMPLETED exchange between the current user and the target partner
    const completedExchange = exchanges.find((e) => {
      if (e.status !== 'COMPLETED') return false;
      if (exchangeId && e.id !== exchangeId) return false;

      // If the exchange explicitly records a userId/initiatorId, require current user to be one of the two participants
      const ownerId = e.userId || e.initiatorId;
      if (ownerId && ownerId !== authorId && e.partner?.id !== authorId) {
        return false;
      }

      const otherPartyId = ownerId && e.partner?.id === authorId ? ownerId : e.partner?.id;
      const otherPartyName = e.partner?.name?.trim().toLowerCase();

      if (targetPartnerId && otherPartyId === targetPartnerId) return true;
      if (targetPartnerName && otherPartyName === targetPartnerName) return true;
      return Boolean(exchangeId && !targetPartnerId && !targetPartnerName);
    });

    if (!completedExchange) {
      throw new Error('You can only submit a review after completing a skill exchange with this partner.');
    }

    const resolvedExchangeId = completedExchange.id;
    const ownerId = completedExchange.userId || completedExchange.initiatorId;
    const resolvedPartnerId = targetPartnerId || (ownerId && completedExchange.partner?.id === authorId ? ownerId : completedExchange.partner?.id);

    const reviews = getStored(STORAGE_KEYS.REVIEWS, MOCK_REVIEWS);
    const duplicate = reviews.some(
      (r) => r.authorId === authorId && r.exchangeId === resolvedExchangeId
    );
    if (duplicate) {
      throw new Error('You have already submitted a review for this completed exchange.');
    }

    const authorName = currentUser?.fullName || currentUser?.name || 'Skill Swap Member';
    const authorAvatar = currentUser?.avatarUrl || currentUser?.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80';

    const newReview = {
      id: nextId('rev'),
      authorId,
      partnerId: resolvedPartnerId,
      exchangeId: resolvedExchangeId,
      authorName,
      authorAvatar,
      skillTaught: skill || completedExchange.skillYouLearn || 'Conversational Spanish',
      rating: Number(rating) || 5,
      date: 'Today',
      comment: comment.trim(),
    };
    const updated = [newReview, ...reviews];
    setStored(STORAGE_KEYS.REVIEWS, updated);
    return newReview;
  },
};

// -------------------------------------------------------------
// 8. Admin Service
// -------------------------------------------------------------
export const adminService = {
  async getStats() {
    const users = getStored(STORAGE_KEYS.ADMIN_USERS, MOCK_ADMIN_USERS);
    const exchanges = getStored(STORAGE_KEYS.EXCHANGES, MOCK_ACTIVE_EXCHANGES);
    const reports = getStored(STORAGE_KEYS.ADMIN_REPORTS, MOCK_ADMIN_REPORTS);
    const reviews = getStored(STORAGE_KEYS.REVIEWS, MOCK_REVIEWS);

    const totalUsers = users.length;
    const blockedUsers = users.filter((u) => u.status === 'BLOCKED').length;
    const activeSwapsThisMonth = exchanges.filter((e) => e.status === 'ACTIVE').length;
    const completedSwapsTotal = exchanges.filter((e) => e.status === 'COMPLETED').length;
    const pendingReports = reports.filter((r) => r.status === 'PENDING').length;
    const resolvedReports = reports.filter((r) => r.status === 'RESOLVED').length;
    const disputeResolutionRate = reports.length > 0
      ? `${((resolvedReports / reports.length) * 100).toFixed(1)}%`
      : '100.0%';
    const averageRating = reviews.length > 0
      ? Number(
          (reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length).toFixed(2)
        )
      : 0;

    return {
      totalUsers,
      activeSwapsThisMonth,
      completedSwapsTotal,
      pendingReports,
      disputeResolutionRate,
      blockedUsers,
      averageRating,
    };
  },

  async getUsers(search = '') {
    const list = getStored(STORAGE_KEYS.ADMIN_USERS, MOCK_ADMIN_USERS);
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  },

  async toggleUserBlock(userId) {
    const list = getStored(STORAGE_KEYS.ADMIN_USERS, MOCK_ADMIN_USERS);
    const updated = list.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          status: u.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE',
        };
      }
      return u;
    });
    setStored(STORAGE_KEYS.ADMIN_USERS, updated);
    return updated.find(u => u.id === userId);
  },

  async getReports() {
    return getStored(STORAGE_KEYS.ADMIN_REPORTS, MOCK_ADMIN_REPORTS);
  },

  async resolveReport(reportId, action) {
    const list = getStored(STORAGE_KEYS.ADMIN_REPORTS, MOCK_ADMIN_REPORTS);
    const updated = list.map(r => r.id === reportId ? { ...r, status: 'RESOLVED', actionTaken: action } : r);
    setStored(STORAGE_KEYS.ADMIN_REPORTS, updated);
    return true;
  },
};

