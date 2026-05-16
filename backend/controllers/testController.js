const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

const createTest = async (req, res) => {
  try {
    const { title, type, startTime, endTime, duration, aptitudeDuration, perQuestionTime, questions } = req.body;

    const test = await prisma.test.create({
      data: {
        title,
        type,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        duration,
        aptitudeDuration,
        perQuestionTime,
        questions: {
          create: questions.map(q => ({
            type: q.type,
            description: q.description,
            options: q.options || null,
            correctAnswer: q.correctAnswer || null,
            sampleTestCases: q.sampleTestCases || null,
            hiddenTestCases: q.hiddenTestCases || null,
            marks: q.marks || 1,
            difficulty: q.difficulty || 'MEDIUM',
            tags: q.tags || '',
            duration: q.duration || null
          }))
        }
      },
      include: { questions: true }
    });

    return sendResponse(res, true, "Test created successfully", test, 201);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const getAllTests = async (req, res) => {
  try {
    const userId = req.user.userId;
    const tests = await prisma.test.findMany({
      orderBy: { startTime: 'desc' },
      include: {
        testAttempts: {
          where: { userId }
        }
      }
    });

    const testsWithAttemptStatus = tests.map(test => ({
      ...test,
      hasAttempted: test.testAttempts?.length > 0,
      testAttempts: undefined 
    }));

    return sendResponse(res, true, "Tests fetched successfully", testsWithAttemptStatus);
  } catch (error) {
    console.error("DEBUG - getAllTests error:", error);
    return sendError(res, error.message || "Internal Server Error");
  }
};

const getTestById = async (req, res) => {
  try {
    const { id } = req.params;
    const test = await prisma.test.findUnique({
      where: { id },
      include: { questions: true }
    });

    if (!test) {
      return sendError(res, "Test not found", 404);
    }

    // If student, remove correct answers and hidden test cases UNLESS it's a concluded test (Practice Mode)
    if (req.user.role === 'STUDENT') {
      const isConcluded = new Date() > new Date(test.endTime);
      if (!isConcluded) {
        test.questions = test.questions.map(q => {
          const { correctAnswer, hiddenTestCases, ...rest } = q;
          return rest;
        });
      }
    }


    return sendResponse(res, true, "Test fetched successfully", test);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

const deleteTest = async (req, res) => {
  try {
    const { id } = req.params;

    const test = await prisma.test.findUnique({ 
      where: { id }, 
      include: { questions: true } 
    });
    
    if (!test) return sendError(res, "Test not found", 404);

    // 1. Delete RatingHistory associated with this test (No Cascade in Schema)
    await prisma.ratingHistory.deleteMany({
      where: { testId: id }
    });

    // 2. Delete the Test itself (TestAttempts and Leaderboards will Cascade automatically)
    await prisma.test.delete({ where: { id } });

    // 3. Delete orphaned questions created for this test
    if (test.questions && test.questions.length > 0) {
      await prisma.question.deleteMany({
        where: { id: { in: test.questions.map(q => q.id) } }
      });
    }

    return sendResponse(res, true, "Test deleted successfully");
  } catch (error) {
    console.error("Delete Test Error:", error);
    return sendError(res, "Internal Server Error");
  }
};

const getPracticeQuestions = async (req, res) => {
  try {
    const now = new Date();
    const tests = await prisma.test.findMany({
      where: {
        endTime: { lt: now }
      },
      include: { questions: true }
    });

    const allQuestions = tests.flatMap(t => t.questions.map(q => ({
      ...q,
      testTitle: t.title
    })));

    return sendResponse(res, true, "Practice questions fetched", allQuestions);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const getQuestionById = async (req, res) => {
  try {
    const { id } = req.params;
    const question = await prisma.question.findUnique({
      where: { id }
    });

    if (!question) {
      return sendError(res, "Question not found", 404);
    }

    // Students shouldn't see hidden test cases even in practice, only sample ones are visible for execution
    if (req.user.role === 'STUDENT') {
      delete question.hiddenTestCases;
    }

    return sendResponse(res, true, "Question fetched successfully", question);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const getTestAnalytics = async (req, res) => {
  try {
    const { id } = req.params;

    const test = await prisma.test.findUnique({
      where: { id },
      include: {
        testAttempts: {
          include: { user: true }
        }
      }
    });

    if (!test) return sendError(res, "Test not found", 404);

    const allStudents = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      select: { id: true, name: true, email: true }
    });

    const attemptedUserIds = test.testAttempts.map(a => a.userId);

    const taken = test.testAttempts.map(a => ({
      userId: a.user.id,
      name: a.user.name,
      email: a.user.email,
      score: a.totalScore,
      status: a.status,
      timeTaken: a.timeTaken
    }));

    const remaining = allStudents.filter(s => !attemptedUserIds.includes(s.id));

    return sendResponse(res, true, "Test analytics fetched", {
      testTitle: test.title,
      taken,
      remaining
    });

  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

module.exports = { createTest, getAllTests, getTestById, deleteTest, getPracticeQuestions, getQuestionById, getTestAnalytics };
