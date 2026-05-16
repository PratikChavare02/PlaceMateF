const express = require('express');
const { startAttempt, autosave, submitAttempt, getMyAttempts, runCode } = require('../controllers/attemptController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getMyAttempts);
router.post('/start', startAttempt);
router.post('/autosave', autosave);
router.post('/submit', submitAttempt);
router.post('/run-code', runCode);

module.exports = router;
