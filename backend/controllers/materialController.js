const cloudinary = require('cloudinary').v2;
const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadMaterial = async (req, res) => {
  try {
    const { title, companyTag, type } = req.body;
    let cloudinaryUrl = req.body.url; // Use URL if provided directly

    // If file is uploaded, upload to Cloudinary
    if (req.file) {
      // Buffer to base64
      const fileBase64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      const result = await cloudinary.uploader.upload(fileBase64, {
        folder: 'placemate/materials',
        resource_type: 'auto',
      });
      cloudinaryUrl = result.secure_url;
    }

    if (!cloudinaryUrl) {
      return sendError(res, "Either a file or a URL is required", 400);
    }

    const material = await prisma.studyMaterial.create({
      data: {
        title,
        type: type || (req.file ? (req.file.mimetype.includes('pdf') ? 'PDF' : 'IMAGE') : 'URL'),
        cloudinaryUrl,
        companyTag,
      },
    });

    return sendResponse(res, true, "Material uploaded successfully", material, 201);
  } catch (error) {
    console.error('Cloudinary Upload Error:', error);
    return sendError(res, "Internal Server Error during upload");
  }
};

const getAllMaterials = async (req, res) => {
  try {
    const materials = await prisma.studyMaterial.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return sendResponse(res, true, "Materials fetched successfully", materials);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

const deleteMaterial = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.studyMaterial.delete({ where: { id } });
    return sendResponse(res, true, "Material deleted successfully");
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

module.exports = {
  uploadMaterial,
  getAllMaterials,
  deleteMaterial,
};
