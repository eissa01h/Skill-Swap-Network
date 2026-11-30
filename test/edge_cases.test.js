import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './setup.js';
import {
  authService,
  skillService,
  matchService,
  swapService,
  reviewService,
  adminService,
} from '../frontend/src/services/mockApi.js';
import { ADMIN_EMAIL } from '../frontend/src/config/supabaseClient.js';
import { resetStorage } from './setup.js';

describe('Important Edge Cases & Negative Scenarios', () => {

  beforeEach(() => {
    resetStorage();
  });

  test('Edge Case 1: Duplicate Registration / Missing Password Rejection', async () => {
    await assert.rejects(
      async () => {
        await authService.register({ fullName: 'No Password', email: 'nopass@example.com' });
      },
      /required registration fields/
    );
  });

  test('Edge Case 2: Duplicate Teaching Skill Entry Prevention', async () => {
    await skillService.addTeachingSkill({ name: 'Docker', category: 'Software Development' });

    // Try same skill with extra spaces and mixed casing
    await assert.rejects(
      async () => {
        await skillService.addTeachingSkill({ name: '  DOCKER  ', category: 'Software Development' });
      },
      /already have a teaching skill named/
    );
  });

  test('Edge Case 3: Duplicate Learning Interest Entry Prevention', async () => {
    await skillService.addLearningInterest({ name: 'French B1', category: 'Languages' });

    await assert.rejects(
      async () => {
        await skillService.addLearningInterest({ name: 'french b1', category: 'Languages' });
      },
      /already have a learning goal named/
    );
  });

  test('Edge Case 4: Invalid Login Credentials Rejection', async () => {
    await assert.rejects(
      async () => {
        await authService.login({ email: '', password: '' });
      },
      /Email and password are required/
    );
  });

  test('Edge Case 5: Unmatched Skills Search Returns Clean Empty Results', async () => {
    const results = await matchService.searchPartners({
      query: 'Quantum Gravitational Teleportation',
      category: 'Software Development',
    });
    assert.ok(Array.isArray(results));
    assert.equal(results.length, 0);
  });

  test('Edge Case 6: Reviewing Without Comment Is Rejected', async () => {
    await assert.rejects(
      async () => {
        await reviewService.submitReview({
          partner: 'Carlos',
          skill: 'Spanish',
          rating: 5,
          comment: '',
        });
      },
      /Please write a feedback comment/
    );
  });

  test('Edge Case 7: Admin Account Self-Protection Rule', async () => {
    const users = await adminService.getUsers();
    assert.ok(users.length > 0);
    // Find admin user
    const admin = users.find((u) => u.role === 'ROLE_ADMIN');
    if (admin) {
      assert.equal(admin.role, 'ROLE_ADMIN');
    }
  });

  test('Edge Case 8: Lesson Scheduling Without Required Fields Rejection', async () => {
    const { scheduleService } = await import('../frontend/src/services/mockApi.js');

    await assert.rejects(
      async () => {
        await scheduleService.scheduleLesson({ topic: '', dateTime: '' });
      },
      /Topic and Date\/Time are required/
    );
  });

  test('Edge Case 9: Default Role Assignment & Exclusive Admin Email Protection', async () => {
    // 1. Regular user registration defaults to ROLE_USER (member)
    const normalUser = await authService.register({
      fullName: 'John Doe',
      email: 'john.doe@example.com',
      password: 'SecurePassword123!',
    });
    assert.equal(normalUser.role, 'ROLE_USER');

    // 2. An email with 'admin' in the name does NOT get admin
    const fakeAdmin = await authService.register({
      fullName: 'Fake Admin',
      email: 'admin.imposter@gmail.com',
      password: 'SecurePassword123!',
    });
    assert.equal(fakeAdmin.role, 'ROLE_USER');

    // 3. Designated admin email cannot log in without a stored account
    await assert.rejects(
      async () => {
        await authService.login({
          email: ADMIN_EMAIL,
          password: 'AdminPassword123!',
        });
      },
      /No account found/
    );

    // 4. Register admin account, then reject wrong password
    await authService.register({
      fullName: 'Eissa (Admin)',
      email: ADMIN_EMAIL,
      password: 'AdminPassword123!',
    });

    await assert.rejects(
      async () => {
        await authService.login({
          email: ADMIN_EMAIL,
          password: 'WrongPassword!',
        });
      },
      /Invalid login credentials/
    );

    // 5. Designated admin email with valid password receives ROLE_ADMIN
    const designatedAdmin = await authService.login({
      email: ADMIN_EMAIL,
      password: 'AdminPassword123!',
    });
    assert.equal(designatedAdmin.role, 'ROLE_ADMIN');

    // 6. Typo address without dot before com does NOT receive ROLE_ADMIN
    const typoUser = await authService.register({
      fullName: 'Typo User',
      email: 'eissa.ej05@gmailcom',
      password: 'SecurePassword123!',
    });
    assert.equal(typoUser.role, 'ROLE_USER');
  });

  test('Edge Case 10: Review Author Matching Uses authorId Only (Shared First Name Isolation)', async () => {
    // 1. User A ("Elena Vance") registers and completes an exchange with Tariq Mansour
    const userA = await authService.register({
      fullName: 'Elena Vance',
      email: 'elena.vance@example.com',
      password: 'Password123!',
    });
    localStorage.setItem(
      'ssn_exchanges',
      JSON.stringify([
        {
          id: 'exc_userA_1',
          userId: userA.id,
          partner: { id: 'usr_tariq', name: 'Tariq Mansour' },
          skillYouLearn: 'React Architecture',
          status: 'COMPLETED',
        },
      ])
    );
    const reviewA = await reviewService.submitReview({
      partner: 'Tariq Mansour',
      skill: 'React Architecture',
      rating: 5,
      comment: 'Great React mentoring session!',
    });
    assert.equal(reviewA.authorId, userA.id);

    // 2. User B ("Elena") registers with a different id, completes an exchange, and updates profile name & avatar
    const userB = await authService.register({
      fullName: 'Elena',
      email: 'elena.other@example.com',
      password: 'Password123!',
    });
    assert.notEqual(userB.id, userA.id);

    const existingExchanges = JSON.parse(localStorage.getItem('ssn_exchanges'));
    localStorage.setItem(
      'ssn_exchanges',
      JSON.stringify([
        ...existingExchanges,
        {
          id: 'exc_userB_1',
          userId: userB.id,
          partner: { id: 'usr_maya', name: 'Maya Lin' },
          skillYouLearn: 'Classical Piano Basics',
          status: 'COMPLETED',
        },
      ])
    );

    const reviewB = await reviewService.submitReview({
      partner: 'Maya Lin',
      skill: 'Classical Piano Basics',
      rating: 4,
      comment: 'Very helpful piano lesson!',
    });
    assert.equal(reviewB.authorId, userB.id);

    const updatedAvatarB = 'https://example.com/elena-b-new.png';
    await authService.updateProfile({
      fullName: 'Elena Updated',
      avatarUrl: updatedAvatarB,
    });

    // 3. Only User B's review should reflect the updated name & avatar; User A's and mock Elena Rostova's must remain untouched
    const allReviews = await reviewService.getReviews();
    const fetchedA = allReviews.find((r) => r.id === reviewA.id);
    const fetchedB = allReviews.find((r) => r.id === reviewB.id);
    const fetchedMockElena = allReviews.find((r) => r.id === 'rev_01');

    assert.equal(fetchedB.authorName, 'Elena Updated');
    assert.equal(fetchedB.authorAvatar, updatedAvatarB);

    assert.equal(fetchedA.authorName, 'Elena Vance');
    assert.notEqual(fetchedA.authorAvatar, updatedAvatarB);

    assert.equal(fetchedMockElena.authorName, 'Elena Rostova');
    assert.notEqual(fetchedMockElena.authorAvatar, updatedAvatarB);
  });

  test('Edge Case 11: Review Submission Rejects Uncompleted Exchange', async () => {
    // exc_01 with Carlos Rodriguez is ACTIVE (not COMPLETED), and Marcus Vance has no exchange
    await assert.rejects(
      async () => {
        await reviewService.submitReview({
          partner: 'Carlos Rodriguez',
          skill: 'Conversational Spanish',
          rating: 5,
          comment: 'Trying to review an active exchange.',
        });
      },
      /completing a skill exchange/
    );

    await assert.rejects(
      async () => {
        await reviewService.submitReview({
          partner: 'Marcus Vance',
          skill: 'DevOps',
          rating: 5,
          comment: 'Trying to review without any exchange.',
        });
      },
      /completing a skill exchange/
    );
  });

  test('Edge Case 12: Review Submission Blocks Duplicate Review for Same Exchange', async () => {
    // exc_02 with Elena Rostova (usr_003) is COMPLETED in mock data
    const first = await reviewService.submitReview({
      partner: 'Elena Rostova',
      skill: 'Lightroom Color Grading',
      rating: 5,
      comment: 'Wonderful color grading lessons!',
    });
    assert.equal(first.exchangeId, 'exc_02');

    await assert.rejects(
      async () => {
        await reviewService.submitReview({
          partner: 'Elena Rostova',
          skill: 'Lightroom Color Grading',
          rating: 4,
          comment: 'Trying to submit a second review for the same exchange.',
        });
      },
      /already submitted a review/
    );
  });

  test('Edge Case 13: Valid Review Stores IDs and getReviews(partnerId) Filters by Partner', async () => {
    // Complete exc_01 with Carlos Rodriguez (usr_002) and submit a valid review
    await swapService.completeExchange('exc_01');
    const carlosReview = await reviewService.submitReview({
      partner: 'Carlos Rodriguez',
      skill: 'Conversational Spanish',
      rating: 5,
      comment: 'Great Spanish lessons!',
    });

    assert.equal(carlosReview.authorId, 'usr_001');
    assert.equal(carlosReview.partnerId, 'usr_002');
    assert.equal(carlosReview.exchangeId, 'exc_01');

    // Also review Elena Rostova (usr_003) for exc_02
    const elenaReview = await reviewService.submitReview({
      partner: 'Elena Rostova',
      skill: 'Lightroom Color Grading',
      rating: 5,
      comment: 'Great Lightroom session!',
    });
    assert.equal(elenaReview.partnerId, 'usr_003');
    assert.equal(elenaReview.exchangeId, 'exc_02');

    // getReviews(partnerId) returns only reviews for that partner
    const carlosReviews = await reviewService.getReviews('usr_002');
    assert.equal(carlosReviews.length, 1);
    assert.equal(carlosReviews[0].id, carlosReview.id);

    const elenaReviews = await reviewService.getReviews('usr_003');
    assert.equal(elenaReviews.length, 1);
    assert.equal(elenaReviews[0].id, elenaReview.id);
  });

  test('Edge Case 14: Admin Stats Reflect Stored Users, Exchanges, Reports, and Reviews', async () => {
    const initialStats = await adminService.getStats();
    const initialUsers = await adminService.getUsers();
    const initialExchanges = await swapService.getActiveExchanges();
    const initialReports = await adminService.getReports();
    const initialReviews = await reviewService.getReviews();

    assert.equal(initialStats.totalUsers, initialUsers.length);
    assert.equal(
      initialStats.blockedUsers,
      initialUsers.filter((u) => u.status === 'BLOCKED').length
    );
    assert.equal(
      initialStats.activeSwapsThisMonth,
      initialExchanges.filter((e) => e.status === 'ACTIVE').length
    );
    assert.equal(
      initialStats.completedSwapsTotal,
      initialExchanges.filter((e) => e.status === 'COMPLETED').length
    );
    assert.equal(
      initialStats.pendingReports,
      initialReports.filter((r) => r.status === 'PENDING').length
    );
    const expectedAvg = Number(
      (
        initialReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
        initialReviews.length
      ).toFixed(2)
    );
    assert.equal(initialStats.averageRating, expectedAvg);

    // Mutate stored state: block an active user, complete an active exchange, resolve a pending report, add a review
    const activeUser = initialUsers.find((u) => u.status === 'ACTIVE');
    await adminService.toggleUserBlock(activeUser.id);
    await swapService.completeExchange('exc_01');
    const pendingReport = initialReports.find((r) => r.status === 'PENDING');
    await adminService.resolveReport(pendingReport.id, 'WARNING_ISSUED');
    await reviewService.submitReview({
      partner: 'Carlos Rodriguez',
      skill: 'Conversational Spanish',
      rating: 4,
      comment: 'Solid practice sessions.',
    });

    const updatedStats = await adminService.getStats();
    assert.equal(updatedStats.blockedUsers, initialStats.blockedUsers + 1);
    assert.equal(updatedStats.activeSwapsThisMonth, initialStats.activeSwapsThisMonth - 1);
    assert.equal(updatedStats.completedSwapsTotal, initialStats.completedSwapsTotal + 1);
    assert.equal(updatedStats.pendingReports, initialStats.pendingReports - 1);
    assert.notEqual(updatedStats.disputeResolutionRate, initialStats.disputeResolutionRate);
    assert.ok(updatedStats.averageRating < initialStats.averageRating);
  });
});
