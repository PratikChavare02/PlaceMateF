const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

const createExperience = async (req, res) => {
  try {
    const { companyName, codingQuestions, aptiQuestions, description } = req.body;
    const userId = req.user.userId; // From authMiddleware

    if (!companyName || !description) {
      return sendError(res, "Company name and description are required", 400);
    }

    const experience = await prisma.experience.create({
      data: {
        userId,
        companyName,
        codingQuestions: parseInt(codingQuestions) || 0,
        aptiQuestions: parseInt(aptiQuestions) || 0,
        description,
        status: 'APPROVED' // Auto-approved as requested
      },
      include: {
        user: {
          select: {
            name: true
          }
        }
      }
    });

    return sendResponse(res, true, "Experience shared successfully", experience, 201);
  } catch (error) {
    console.error('Create Experience Error:', error);
    return sendError(res, "Internal Server Error during creation");
  }
};

const getAllExperiences = async (req, res) => {
  try {
    const experiences = await prisma.experience.findMany({
      where: {
        status: 'APPROVED'
      },
      include: {
        user: {
          select: {
            name: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return sendResponse(res, true, "Experiences fetched successfully", experiences);
  } catch (error) {
    console.error('Fetch Experiences Error:', error);
    return sendError(res, "Internal Server Error");
  }
};

module.exports = {
  createExperience,
  getAllExperiences
};
