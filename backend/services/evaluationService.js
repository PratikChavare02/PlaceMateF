const { PrismaClient } = require('@prisma/client');
const { submitToJudge } = require('./judgeService');

const prisma = new PrismaClient();

const evaluateAttempt = async (attemptId) => {
  try {
    const attempt = await prisma.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        test: {
          include: { questions: true }
        },
        questionAttempts: {
          include: { question: true }
        }
      }
    });

    if (!attempt) return;

    let totalScore = 0;
    let codingScore = 0;
    let aptiScore = 0;

    // Calculate Master Max Scores from the full test definition
    const questions = attempt.test.questions || [];
    const maxCodingScore = questions.filter(q => q.type === 'CODING').reduce((sum, q) => sum + q.marks, 0);
    const maxAptiScore = questions.filter(q => q.type === 'APTITUDE').reduce((sum, q) => sum + q.marks, 0);
    const maxScore = Math.max(maxCodingScore + maxAptiScore, 1);

    for (const qAttempt of attempt.questionAttempts) {
      if (qAttempt.question.type === 'APTITUDE') {
        // Simple string match for aptitude
        if (qAttempt.selectedOption === qAttempt.question.correctAnswer) {
          qAttempt.marksObtained = qAttempt.question.marks;
        } else {
          qAttempt.marksObtained = 0;
        }
        aptiScore += qAttempt.marksObtained;
        maxAptiScore += qAttempt.question.marks;
      } else if (qAttempt.question.type === 'CODING') {
        // Coding evaluation using Judge0
        let testCases = qAttempt.question.hiddenTestCases || [];
        
        // Fallback to sample cases if hidden ones are missing
        if (testCases.length === 0 || (testCases.length === 1 && !testCases[0].input && !testCases[0].output)) {
           testCases = qAttempt.question.sampleTestCases || [];
        }

        let passedCases = 0;

        // Set status to PROCESSING
        await prisma.questionAttempt.update({
          where: { id: qAttempt.id },
          data: { status: 'PROCESSING' }
        });

        try {
          // If no test cases at all, give full marks if student submitted code
          if (testCases.length === 0) {
            passedCases = 1;
            testCases = [{}]; 
          } else {
            for (const testCase of testCases) {
                const result = await submitToJudge(
                  qAttempt.code,
                  parseInt(qAttempt.language),
                  testCase.input,
                  testCase.output
                );

                if (result.status?.id === 3) { // 3 = Accepted
                  passedCases++;
                }
            }
          }

          // Partial scoring based on test cases passed
          const score = (passedCases / testCases.length) * qAttempt.question.marks;
          qAttempt.marksObtained = Math.round(score);
          qAttempt.status = 'COMPLETED';
        } catch (error) {
          console.error(`Evaluation failed for question ${qAttempt.questionId}:`, error);
          qAttempt.status = 'FAILED';
          qAttempt.marksObtained = 0;
        }
        codingScore += qAttempt.marksObtained;
      }

      // Update question attempt results
      await prisma.questionAttempt.update({
        where: { id: qAttempt.id },
        data: {
          marksObtained: qAttempt.marksObtained,
          status: qAttempt.status
        }
      });

      totalScore += qAttempt.marksObtained;
    }

    // Finalize test attempt score
    await prisma.testAttempt.update({
      where: { id: attemptId },
      data: {
        totalScore,
        status: 'EVALUATED',
        evaluatedAt: new Date()
      }
    });

    // Rating Calculation (Bounded Solo-Elo Formulation)
    const test = attempt.test;
    const actualScore = totalScore / maxScore; // 0.0 to 1.0
    
    // K-factor determines volatility of rating changes
    const K = 400; 
    
    const user = await prisma.user.findUnique({ where: { id: attempt.userId }});
    if (!user) return;
    
    let newCoding = user.codingRating;
    let newApti = user.aptitudeRating;
    
    console.log(`Evaluating Attempt: ${attemptId} | User: ${user.name}`);
    console.log(`Scores -> Total: ${totalScore}/${maxScore} | Coding: ${codingScore}/${maxCodingScore} | Apti: ${aptiScore}/${maxAptiScore}`);

    if (test.type === 'CODING' && maxCodingScore > 0) {
       const expectedScore = newCoding / 6000;
       const ratingChange = Math.round(K * (actualScore - expectedScore));
       newCoding = Math.max(0, Math.min(6000, newCoding + ratingChange));
    } else if (test.type === 'APTITUDE' && maxAptiScore > 0) {
       const expectedScore = newApti / 6000;
       const ratingChange = Math.round(K * (actualScore - expectedScore));
       newApti = Math.max(0, Math.min(6000, newApti + ratingChange));
    } else if (test.type === 'COMBINED') {
       // Only update segments that exist in the test
       if (maxCodingScore > 0) {
         const expectedCodingScore = newCoding / 6000;
         const actualCodingScore = codingScore / maxCodingScore;
         const ratingChangeCoding = Math.round((K/2) * (actualCodingScore - expectedCodingScore));
         newCoding = Math.max(0, Math.min(6000, newCoding + ratingChangeCoding));
       }
       
       if (maxAptiScore > 0) {
         const expectedAptiScore = newApti / 6000;
         const actualAptiScore = aptiScore / maxAptiScore;
         const ratingChangeApti = Math.round((K/2) * (actualAptiScore - expectedAptiScore));
         newApti = Math.max(0, Math.min(6000, newApti + ratingChangeApti));
       }
    }
    
    // Combined rating always updates based on total performance
    const expectedCombinedScore = user.combinedRating / 6000;
    const combinedRatingChange = Math.round(K * (actualScore - expectedCombinedScore));
    const newCombined = Math.max(0, Math.min(6000, user.combinedRating + combinedRatingChange));

    console.log(`Ratings -> New Coding: ${newCoding} | New Apti: ${newApti} | New Combined: ${newCombined}`);

    // Persist new ratings
    await prisma.user.update({
      where: { id: user.id },
      data: {
        codingRating: newCoding,
        aptitudeRating: newApti,
        combinedRating: newCombined
      }
    });

    await prisma.ratingHistory.create({
      data: {
        userId: user.id,
        testId: test.id,
        codingRating: newCoding,
        aptitudeRating: newApti,
        combinedRating: newCombined
      }
    });

    console.log(`Evaluation completed for attempt ${attemptId}. Total Score: ${totalScore}`);
  } catch (error) {
    console.error('Critical Evaluation Error:', error);
  }
};

module.exports = { evaluateAttempt };
