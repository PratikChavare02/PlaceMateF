const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');
const { evaluateAttempt } = require('../services/evaluationService');
const { submitToJudge } = require('../services/judgeService');

const prisma = new PrismaClient();

const startAttempt = async (req, res) => {
  try {
    const { testId } = req.body;
    const userId = req.user.userId;
    console.log(`Starting attempt for TestID: ${testId}, UserID: ${userId}`);

    const test = await prisma.test.findUnique({ where: { id: testId } });
    if (!test) return sendError(res, `Test with ID ${testId} not found`, 404);

    // ❗ Access Control: Time validation
    const now = new Date();
    if (now < test.startTime) return sendError(res, "Test has not started yet", 403);
    if (now > test.endTime) return sendError(res, "Test has already ended", 403);

    // ❗ Attempt Control: ONE active attempt
    const existingAttempt = await prisma.testAttempt.findUnique({
      where: { userId_testId: { userId, testId } }
    });

    if (existingAttempt) {
      if (existingAttempt.status === 'SUBMITTED' || existingAttempt.status === 'EVALUATED') {
        return sendError(res, "Test already submitted", 403);
      }
      return sendResponse(res, true, "Resuming attempt", existingAttempt);
    }

    try {
      const attempt = await prisma.testAttempt.create({
        data: {
          userId,
          testId,
          status: 'ONGOING',
          startTime: now
        }
      });
      return sendResponse(res, true, "Attempt started", attempt, 201);
    } catch (createError) {
      if (createError.code === 'P2002') {
        // Race condition: another request created it just now
        const lastSecondAttempt = await prisma.testAttempt.findUnique({
          where: { userId_testId: { userId, testId } }
        });
        return sendResponse(res, true, "Resuming attempt", lastSecondAttempt);
      }
      throw createError; // Re-throw if it's not a P2002
    }
  } catch (error) {
    console.error("DEBUG - startAttempt error:", error);
    return sendError(res, error.message || "Internal Server Error");
  }
};

const autosave = async (req, res) => {
  try {
    const { attemptId, questionId, selectedOption, code, language } = req.body;

    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: { test: true }
    });

    if (!attempt || attempt.status !== 'ONGOING') {
      return sendError(res, "Attempt not active or invalid", 403);
    }

    // ❗ Late Submission Block
    const now = new Date();
    if (now > attempt.test.endTime) {
      return sendError(res, "Test time expired. Cannot save.", 403);
    }

    await prisma.questionAttempt.upsert({
      where: {
        attemptId_questionId: { attemptId, questionId }
      },
      update: { selectedOption, code, language },
      create: {
        attemptId,
        questionId,
        selectedOption,
        code,
        language
      }
    });

    return sendResponse(res, true, "Progress saved");
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const submitAttempt = async (req, res) => {
  try {
    const { attemptId } = req.body;

    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: { test: true }
    });

    if (!attempt || attempt.status !== 'ONGOING') {
      return sendError(res, "Invalid attempt", 400);
    }

    const now = new Date();
    const timeTaken = Math.floor((now - attempt.startTime) / 1000);

    const updatedAttempt = await prisma.testAttempt.update({
      where: { id: attemptId },
      data: {
        status: 'SUBMITTED',
        submittedAt: now,
        timeTaken
      }
    });

    // ❗ Trigger Evaluation Logic (Aptitude + Judge0)
    evaluateAttempt(attemptId); // Run in background

    return sendResponse(res, true, "Test submitted successfully", updatedAttempt);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const getMyAttempts = async (req, res) => {
  try {
    const userId = req.user.userId;
    const attempts = await prisma.testAttempt.findMany({
      where: { userId },
      include: { test: true }
    });
    return sendResponse(res, true, "Attempts fetched successfully", attempts);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

const runCode = async (req, res) => {
  try {
    const { code, language, questionId } = req.body;

    const question = await prisma.question.findUnique({
      where: { id: questionId }
    });

    if (!question || question.type !== 'CODING') {
      return sendError(res, "Invalid question", 400);
    }

    const testCases = question.sampleTestCases || [];
    if (testCases.length === 0) {
      return sendError(res, "No sample test cases available", 400);
    }

    const results = [];
    for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        const result = await submitToJudge(code, parseInt(language), tc.input, tc.output);
        
        let status = 'Unknown';
        if (result.status?.id === 3) status = 'Passed';
        else if (result.status?.id === 4) status = 'Failed';
        else if (result.status?.id > 4) status = 'Error';

        results.push({
            case: i + 1,
            input: tc.input,
            expectedOutput: tc.output,
            actualOutput: result.stdout || result.stderr || result.compile_output || '',
            status
        });
    }

    return sendResponse(res, true, "Code executed", results);

  } catch (error) {
    console.error("Execution error:", error.message);
    return sendError(res, error.message, 500);
  }
};

module.exports = { startAttempt, autosave, submitAttempt, getMyAttempts, runCode };
