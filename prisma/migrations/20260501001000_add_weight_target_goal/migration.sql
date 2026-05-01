-- AlterTable
ALTER TABLE "HydrationProfile"
ADD COLUMN "targetWeight" DOUBLE PRECISION,
ADD COLUMN "targetWeightKg" DOUBLE PRECISION,
ADD COLUMN "targetWeightUnit" "WeightUnit" NOT NULL DEFAULT 'KG',
ADD COLUMN "targetStartWeightKg" DOUBLE PRECISION,
ADD COLUMN "targetWeightSetAt" TIMESTAMP(3);
