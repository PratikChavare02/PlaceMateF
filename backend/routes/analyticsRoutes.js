const express = require('express');
const { generateLeaderboard, getStudentAnalytics, getAdminAnalytics, getGlobalLeaderboard } = require('../controllers/leaderboardController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/test/:testId', generateLeaderboard);
router.get('/student', getStudentAnalytics);
router.get('/admin', restrictTo('ADMIN'), getAdminAnalytics);
router.get('/global-leaderboard', getGlobalLeaderboard);

module.exports = router;
