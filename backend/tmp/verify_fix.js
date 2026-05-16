const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    // Get a student user to associate with the experience
    const student = await prisma.user.findFirst({ where: { role: 'STUDENT' } });
    if (!student) {
      console.log('No student found to test with.');
      return;
    }

    console.log(`Found student: ${student.name} (${student.id})`);

    // Attempt to create an experience (simulating the controller)
    // Note: In the controller we fixed it to use req.user.userId
    // We also updated schema.prisma with @default(uuid()) and @updatedAt
    const experience = await prisma.experience.create({
      data: {
        userId: student.id,
        companyName: "Test Company",
        codingQuestions: 2,
        aptiQuestions: 10,
        description: "Test description for verification.",
        status: 'APPROVED'
      }
    });

    console.log('Experience created successfully:', experience);

    // Cleanup
    await prisma.experience.delete({ where: { id: experience.id } });
    console.log('Test experience deleted clean.');
    
  } catch (error) {
    console.error('Verification failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
