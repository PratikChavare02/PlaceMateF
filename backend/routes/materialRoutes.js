const express = require('express');
const multer = require('multer');
const { uploadMaterial, getAllMaterials, deleteMaterial } = require('../controllers/materialController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

const router = express.Router();

// Multer storage configuration (Memory Storage)
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

router.use(protect);

router.post('/', restrictTo('ADMIN'), upload.single('file'), uploadMaterial);
router.get('/', getAllMaterials);
router.delete('/:id', restrictTo('ADMIN'), deleteMaterial);

module.exports = router;
