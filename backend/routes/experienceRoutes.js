const express = require('express');
const { createExperience, getAllExperiences } = require('../controllers/experienceController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect); // All experience routes require login

router.post('/', createExperience);
router.get('/', getAllExperiences);

module.exports = router;
