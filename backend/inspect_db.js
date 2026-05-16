const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true }
  });
  console.log('--- Users ---');
  console.log(JSON.stringify(users, null, 2));

  const tests = await prisma.test.findMany({
    include: { questions: true }
  });
  console.log('\n--- Tests ---');
  console.log(JSON.stringify(tests, null, 2));

  await prisma.$disconnect();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
