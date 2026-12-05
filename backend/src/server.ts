import "dotenv/config";
import { app, prisma } from "./app";

const port = Number(process.env.PORT || 5000);

async function startServer() {
  try {
    await prisma.$connect();
    await prisma.$queryRaw`SELECT 1`;
    console.log("TeamFlow database connection: OK");
  } catch (error) {
    console.error("TeamFlow could not connect to PostgreSQL. Check DATABASE_URL.", error);
    process.exit(1);
  }

  const server = app.listen(port, "0.0.0.0", () => {
    console.log(`TeamFlow API running on port ${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received; closing TeamFlow API`);
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

void startServer();
