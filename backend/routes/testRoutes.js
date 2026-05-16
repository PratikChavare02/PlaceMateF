const express = require('express');
const { createTest, getAllTests, getTestById, deleteTest, getPracticeQuestions, getQuestionById, getTestAnalytics } = require('../controllers/testController');
const { recordPracticeSolve } = require('../controllers/practiceController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect); // All test routes require login

router.get('/practice', getPracticeQuestions);
router.get('/question/:id', getQuestionById);
router.post('/practice-solve', recordPracticeSolve);
router.post('/', restrictTo('ADMIN'), createTest);
router.get('/', getAllTests);
router.get('/:id', getTestById);
router.delete('/:id', restrictTo('ADMIN'), deleteTest);
router.get('/:id/analytics', restrictTo('ADMIN'), getTestAnalytics);

module.exports = router;
