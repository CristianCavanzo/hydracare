-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'OTHER');

-- CreateEnum
CREATE TYPE "MealConfidence" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "WeightUnit" AS ENUM ('KG', 'LB');

-- CreateEnum
CREATE TYPE "CreatineFrequency" AS ENUM ('DAILY');

-- CreateEnum
CREATE TYPE "CreatineLogStatus" AS ENUM ('PENDING', 'TAKEN', 'SKIPPED', 'DELAYED');

-- CreateEnum
CREATE TYPE "ReminderKind" AS ENUM ('WATER', 'CREATINE');

-- CreateEnum
CREATE TYPE "ReminderEventStatus" AS ENUM ('SENT', 'CONFIRMED', 'DELAYED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "PendingHabitType" AS ENUM ('WATER', 'CREATINE');

-- CreateEnum
CREATE TYPE "PendingHabitStatus" AS ENUM ('PENDING', 'COMPLETED_LATE', 'SKIPPED');

-- CreateTable
CREATE TABLE "MealLog" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "mealName" TEXT NOT NULL,
    "mealType" "MealType" NOT NULL DEFAULT 'OTHER',
    "description" TEXT NOT NULL,
    "estimatedCalories" INTEGER NOT NULL,
    "proteinGrams" DOUBLE PRECISION NOT NULL,
    "carbsGrams" DOUBLE PRECISION NOT NULL,
    "fatGrams" DOUBLE PRECISION NOT NULL,
    "confidence" "MealConfidence" NOT NULL DEFAULT 'MEDIUM',
    "assumptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "recommendation" TEXT,
    "userNotes" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "localDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeightLog" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "unit" "WeightUnit" NOT NULL DEFAULT 'KG',
    "weightKg" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "localDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeightLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatineConfig" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "reminderTime" TEXT NOT NULL DEFAULT '09:00',
    "doseText" TEXT,
    "frequency" "CreatineFrequency" NOT NULL DEFAULT 'DAILY',
    "notes" TEXT,
    "lastReminderSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatineConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatineLog" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "status" "CreatineLogStatus" NOT NULL DEFAULT 'TAKEN',
    "doseText" TEXT,
    "note" TEXT,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "localDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatineLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderEvent" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "kind" "ReminderKind" NOT NULL,
    "status" "ReminderEventStatus" NOT NULL DEFAULT 'SENT',
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3),
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "localDate" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReminderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingHabit" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "reminderEventId" TEXT,
    "type" "PendingHabitType" NOT NULL,
    "status" "PendingHabitStatus" NOT NULL DEFAULT 'PENDING',
    "originalReminderAt" TIMESTAMP(3) NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "localDate" TEXT NOT NULL,
    "note" TEXT,
    "lastNudgedAt" TIMESTAMP(3),
    "nudgeCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingHabit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyActivity" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "localDate" TEXT NOT NULL,
    "hasWater" BOOLEAN NOT NULL DEFAULT false,
    "hasMeal" BOOLEAN NOT NULL DEFAULT false,
    "hasWeight" BOOLEAN NOT NULL DEFAULT false,
    "hasCreatine" BOOLEAN NOT NULL DEFAULT false,
    "healthyActionsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MealLog_profileId_localDate_idx" ON "MealLog"("profileId", "localDate");

-- CreateIndex
CREATE INDEX "MealLog_profileId_loggedAt_idx" ON "MealLog"("profileId", "loggedAt");

-- CreateIndex
CREATE INDEX "WeightLog_profileId_localDate_idx" ON "WeightLog"("profileId", "localDate");

-- CreateIndex
CREATE INDEX "WeightLog_profileId_loggedAt_idx" ON "WeightLog"("profileId", "loggedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CreatineConfig_profileId_key" ON "CreatineConfig"("profileId");

-- CreateIndex
CREATE INDEX "CreatineConfig_enabled_idx" ON "CreatineConfig"("enabled");

-- CreateIndex
CREATE INDEX "CreatineLog_profileId_localDate_idx" ON "CreatineLog"("profileId", "localDate");

-- CreateIndex
CREATE INDEX "CreatineLog_profileId_loggedAt_idx" ON "CreatineLog"("profileId", "loggedAt");

-- CreateIndex
CREATE INDEX "ReminderEvent_profileId_kind_localDate_idx" ON "ReminderEvent"("profileId", "kind", "localDate");

-- CreateIndex
CREATE INDEX "ReminderEvent_profileId_scheduledAt_idx" ON "ReminderEvent"("profileId", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "PendingHabit_reminderEventId_key" ON "PendingHabit"("reminderEventId");

-- CreateIndex
CREATE INDEX "PendingHabit_profileId_status_dueAt_idx" ON "PendingHabit"("profileId", "status", "dueAt");

-- CreateIndex
CREATE INDEX "PendingHabit_profileId_localDate_idx" ON "PendingHabit"("profileId", "localDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyActivity_profileId_localDate_key" ON "DailyActivity"("profileId", "localDate");

-- CreateIndex
CREATE INDEX "DailyActivity_profileId_localDate_idx" ON "DailyActivity"("profileId", "localDate");

-- AddForeignKey
ALTER TABLE "MealLog" ADD CONSTRAINT "MealLog_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeightLog" ADD CONSTRAINT "WeightLog_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatineConfig" ADD CONSTRAINT "CreatineConfig_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatineLog" ADD CONSTRAINT "CreatineLog_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderEvent" ADD CONSTRAINT "ReminderEvent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingHabit" ADD CONSTRAINT "PendingHabit_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingHabit" ADD CONSTRAINT "PendingHabit_reminderEventId_fkey" FOREIGN KEY ("reminderEventId") REFERENCES "ReminderEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyActivity" ADD CONSTRAINT "DailyActivity_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "HydrationProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
