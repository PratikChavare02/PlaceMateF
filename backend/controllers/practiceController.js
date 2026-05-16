const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

const recordPracticeSolve = async (req, res) => {
  try {
    const { questionId } = req.body;
    const userId = req.user.userId;

    if (!questionId) return sendError(res, "Question ID is required", 400);

    const solve = await prisma.practiceSolve.upsert({
      where: {
        userId_questionId: { userId, questionId }
      },
      update: {}, // No change if exists
      create: { userId, questionId }
    });

    return sendResponse(res, true, "Practice solve recorded", solve);
  } catch (error) {
    console.error("Error recording practice solve:", error);
    return sendError(res, "Internal Server Error");
  }
};

module.exports = { recordPracticeSolve };
