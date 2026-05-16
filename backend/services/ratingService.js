const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const updateRatingsForTest = async (testId) => {
  try {
    const attempts = await prisma.testAttempt.findMany({
      where: { testId, status: 'EVALUATED' },
      include: { user: true }
    });

    if (attempts.length === 0) return;

    // Calculate average score for the test
    const avgScore = attempts.reduce((acc, a) => acc + a.totalScore, 0) / attempts.length;

    // K-factor for rating adjustment
    const K = 2; 

    for (const attempt of attempts) {
      const scoreDiff = attempt.totalScore - avgScore;
      
      // Simple rating adjustment logic
      // If above average, rating increases. If below, it decreases.
      const ratingChange = Math.round(scoreDiff * K); 
      const newRating = Math.max(0, attempt.user.rating + ratingChange);

      // Update User Rating
      await prisma.user.update({
        where: { id: attempt.userId },
        data: { rating: newRating }
      });

      // Log Rating History
      await prisma.ratingHistory.create({
        data: {
          userId: attempt.userId,
          testId: testId,
          rating: newRating
        }
      });
    }

    console.log(`Ratings updated for test: ${testId}`);
  } catch (error) {
    console.error(`Error updating ratings for test ${testId}:`, error);
  }
};

module.exports = { updateRatingsForTest };
