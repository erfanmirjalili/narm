-- Retire the CRAB companion species: existing crab companions become cats.
UPDATE "Pet" SET "species" = 'CAT' WHERE "species" = 'CRAB';
UPDATE "ResultShare" SET "petSpecies" = 'CAT' WHERE "petSpecies" = 'CRAB';
DELETE FROM "PetReaction" WHERE "species" = 'CRAB';

-- PostgreSQL cannot drop a value from an enum in place, so rebuild the type.
ALTER TABLE "Pet" ALTER COLUMN "species" DROP DEFAULT;

ALTER TYPE "PetSpecies" RENAME TO "PetSpecies_old";
CREATE TYPE "PetSpecies" AS ENUM ('DOG', 'CAT');

ALTER TABLE "Pet"
  ALTER COLUMN "species" TYPE "PetSpecies"
  USING ("species"::text::"PetSpecies");
ALTER TABLE "Pet" ALTER COLUMN "species" SET DEFAULT 'DOG';

ALTER TABLE "PetReaction"
  ALTER COLUMN "species" TYPE "PetSpecies"
  USING ("species"::text::"PetSpecies");

ALTER TABLE "ResultShare"
  ALTER COLUMN "petSpecies" TYPE "PetSpecies"
  USING ("petSpecies"::text::"PetSpecies");

DROP TYPE "PetSpecies_old";
