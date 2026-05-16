const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debug() {
  const lastAttempt = await prisma.testAttempt.findFirst({
    orderBy: { createdAt: 'desc' },
    include: {
      questionAttempts: {
        include: { question: true }
      }
    }
  });

  if (!lastAttempt) {
    console.log("No attempts found");
    return;
  }

  console.log("--- Last Attempt Debug ---");
  console.log(`ID: ${lastAttempt.id}`);
  console.log(`Status: ${lastAttempt.status}`);
  console.log(`Total Score: ${lastAttempt.totalScore}`);
  
  lastAttempt.questionAttempts.forEach((qa, i) => {
    console.log(`\n[Quest ${i+1}] Type: ${qa.question.type}`);
    console.log(`Student Answer: '${qa.selectedOption}'`);
    console.log(`Correct Answer: '${qa.question.correctAnswer}'`);
    console.log(`Match? ${qa.selectedOption === qa.question.correctAnswer}`);
    console.log(`Marks Obtained: ${qa.marksObtained}`);
  });

  process.exit(0);
}

debug();
