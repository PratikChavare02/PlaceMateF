const { PrismaClient } = require('@prisma/client');
const { sendResponse, sendError } = require('../utils/responseHandler');

const prisma = new PrismaClient();

const generateLeaderboard = async (req, res) => {
  try {
    const { testId } = req.params;

    const test = await prisma.test.findUnique({
      where: { id: testId },
      include: {
        testAttempts: {
          where: { status: 'EVALUATED' },
          orderBy: [
            { totalScore: 'desc' },
            { timeTaken: 'asc' }
          ]
        }
      }
    });

    if (!test) return sendError(res, "Test not found", 404);

    // ❗ Leaderboard Timing Enforcement
    const now = new Date();
    if (now <= test.endTime && req.user.role !== 'ADMIN') {
      return sendError(res, "Leaderboard will be available after the test ends", 403);
    }



    // Generate or fetch existing
    const leaderboard = test.testAttempts.map((attempt, index) => ({
      rank: index + 1,
      userId: attempt.userId,
      score: attempt.totalScore,
      timeTaken: attempt.timeTaken
    }));

    // In a production app, we'd save this to the Leaderboard table
    // For now, we'll return the calculated ranks
    return sendResponse(res, true, "Leaderboard fetched", leaderboard);
  } catch (error) {
    console.error(error);
    return sendError(res, "Internal Server Error");
  }
};

const getStudentAnalytics = async (req, res) => {
  try {
    const userId = req.user.userId;
    const attempts = await prisma.testAttempt.findMany({
      where: { userId, status: 'EVALUATED' },
      include: { test: true }
    });

    // Calculate real metrics
    const totalScore = attempts.reduce((acc, curr) => acc + curr.totalScore, 0);
    const avgScore = attempts.length > 0 ? (totalScore / attempts.length).toFixed(1) : 0;
    
    const testAptitudeSolved = await prisma.questionAttempt.count({
      where: {
        testAttempt: { userId },
        marksObtained: { gt: 0 },
        question: { type: 'APTITUDE' }
      }
    });

    const testCodingSolved = await prisma.questionAttempt.count({
      where: {
        testAttempt: { userId },
        marksObtained: { gt: 0 },
        question: { type: 'CODING' }
      }
    });

    const practiceAptitudeSolved = await prisma.practiceSolve.count({
      where: { userId, question: { type: 'APTITUDE' } }
    });

    const practiceCodingSolved = await prisma.practiceSolve.count({
      where: { userId, question: { type: 'CODING' } }
    });

    const aptitudeSolved = testAptitudeSolved + practiceAptitudeSolved;
    const codingSolved = testCodingSolved + practiceCodingSolved;
    const totalQuestionsSolved = aptitudeSolved + codingSolved;

    const totalPracticeTimeSeconds = attempts.reduce((acc, curr) => acc + (curr.timeTaken || 0), 0);
    const totalPracticeTimeHours = (totalPracticeTimeSeconds / 3600).toFixed(1);

    // Calculate accuracy: (Correct Questions / Total Attempted Questions) * 100
    const totalAttemptedQuestions = await prisma.questionAttempt.count({
      where: { testAttempt: { userId } }
    });
    const accuracy = totalAttemptedQuestions > 0 
      ? Math.round((totalQuestionsSolved / totalAttemptedQuestions) * 100) 
      : 0;

    const ratingHistory = await prisma.ratingHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: { test: true }
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });

    const metrics = {
      totalTests: attempts.length,
      avgScore,
      accuracy: `${accuracy}%`,
      practiceTime: `${totalPracticeTimeHours}h`,
      questionsSolved: totalQuestionsSolved,
      aptitudeSolved,
      codingSolved,
      codingRating: user.codingRating,
      aptitudeRating: user.aptitudeRating,
      combinedRating: user.combinedRating,
      performanceData: attempts.map(a => ({
        test: a.test.title,
        score: a.totalScore
      })),
      ratingHistory: ratingHistory.map(rh => ({
        test: rh.test.title,
        codingRating: rh.codingRating,
        aptitudeRating: rh.aptitudeRating,
        combinedRating: rh.combinedRating,
        date: rh.createdAt
      }))
    };

    return sendResponse(res, true, "Analytics fetched", metrics);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

const getAdminAnalytics = async (req, res) => {
  try {
    const attempts = await prisma.testAttempt.findMany({
      where: { status: 'EVALUATED' },
      include: { test: true, user: true }
    });

    const metrics = {
      totalAttempts: attempts.length,
      averageSystemScore: attempts.reduce((acc, curr) => acc + curr.totalScore, 0) / (attempts.length || 1),
      topPerformers: attempts
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 5)
        .map(a => ({ name: a.user.name, score: a.totalScore, test: a.test.title }))
    };

    return sendResponse(res, true, "Admin analytics fetched", metrics);
  } catch (error) {
    return sendError(res, "Internal Server Error");
  }
};

const getGlobalLeaderboard = async (req, res) => {
  try {
    const students = await prisma.user.findMany({
      where: { role: 'STUDENT' },
      select: {
        id: true,
        name: true,
        codingRating: true,
        aptitudeRating: true,
        combinedRating: true,
        createdAt: true
      }
    });

    const leaderboard = students.map(student => ({
      ...student,
      overallScore: student.codingRating + student.aptitudeRating + student.combinedRating
    }));

    leaderboard.sort((a, b) => {
      if (b.overallScore !== a.overallScore) {
        return b.overallScore - a.overallScore;
      }
      return new Date(a.createdAt) - new Date(b.createdAt); // older accounts win tie-breakers
    });

    const rankedLeaderboard = leaderboard.map((student, index) => ({
      rank: index + 1,
      ...student
    }));

    return sendResponse(res, true, "Global leaderboard fetched", rankedLeaderboard);
  } catch (error) {
    console.error("Error fetching global leaderboard:", error);
    return sendError(res, "Internal Server Error");
  }
};

module.exports = { generateLeaderboard, getStudentAnalytics, getAdminAnalytics, getGlobalLeaderboard };
