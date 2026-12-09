import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7 removes the "prisma" key from package.json, so project
// configuration lives here. The dotenv import is required because the CLI
// does not load .env automatically when a config file is present.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
});
