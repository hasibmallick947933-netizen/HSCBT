import fs from "node:fs";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

async function startLocalMongo() {
  const dbPath = path.join(process.cwd(), ".data", "mongo");
  fs.mkdirSync(dbPath, { recursive: true });

  const server = await MongoMemoryServer.create({
    instance: {
      port: 27017,
      dbName: "examgrid_cbt",
      dbPath,
      storageEngine: "wiredTiger",
    },
  });

  console.log(`[ExamGrid Local MongoDB] Running at ${server.getUri()}examgrid_cbt`);
  console.log(`[ExamGrid Local MongoDB] Persistent storage path: ${dbPath}`);

  const shutdown = async () => {
    await server.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

startLocalMongo().catch((err) => {
  console.error("[ExamGrid Local MongoDB] Failed to start:", err);
  process.exit(1);
});
