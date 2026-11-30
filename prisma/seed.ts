import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { parseSeedInput } from "./seed-input";

async function main() {
  const { email, password } = parseSeedInput(process.env);
  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(password);
    await prisma.superAdminUser.upsert({
      where: { email },
      create: { email, passwordHash },
      update: { passwordHash, sessionVersion: { increment: 1 } },
    });
    console.log("Super admin seeded.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Seed failed");
  process.exit(1);
});
