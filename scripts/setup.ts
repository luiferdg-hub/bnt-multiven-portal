import { ensureReady } from "../src/lib/setup";

ensureReady()
  .then(() => {
    console.log("Database is ready.");
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
