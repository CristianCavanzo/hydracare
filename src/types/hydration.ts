export type BiologicalSex = "MALE" | "FEMALE" | "PREFER_NOT_TO_SAY";
export type Gender = "MASCULINE" | "FEMININE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
export type ActivityLevel = "LOW" | "MEDIUM" | "HIGH";
export type HydrationLogSource = "QUICK_ADD" | "CUSTOM" | "MANUAL";
export type MealType = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "OTHER";
export type MealConfidence = "LOW" | "MEDIUM" | "HIGH";
export type WeightUnit = "KG" | "LB";
export type CreatineLogStatus = "PENDING" | "TAKEN" | "SKIPPED" | "DELAYED";
export type PendingHabitType = "WATER" | "CREATINE";
export type PendingHabitStatus = "PENDING" | "COMPLETED_LATE" | "SKIPPED";

export type ProfilePayload = {
  profileId?: string;
  name?: string | null;
  weightKg: number;
  biologicalSex?: BiologicalSex;
  gender?: Gender;
  activityLevel?: ActivityLevel;
  glassSizeMl?: number;
  customGlassSizeMl?: number | null;
  reminderStartTime?: string;
  reminderEndTime?: string;
  reminderIntervalMinutes?: number;
  allowRemindersAfterGoal?: boolean;
  remindersEnabled?: boolean;
  timezone?: string;
  manualDailyGoalMl?: number | null;
};

export type MealEstimateJson = {
  mealName: string;
  description: string;
  estimatedCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidence: "low" | "medium" | "high";
  assumptions: string[];
  recommendation: string;
};

export type MealPayload = {
  mealName: string;
  mealType: MealType;
  description: string;
  estimatedCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  confidence: MealConfidence;
  assumptions: string[];
  recommendation?: string | null;
  userNotes?: string | null;
  loggedAt?: string;
};

export type WeightPayload = {
  weight: number;
  unit: WeightUnit;
  note?: string | null;
  loggedAt?: string;
};

export type WeightTargetPayload = {
  targetWeight: number;
  unit: WeightUnit;
};

export type CreatineConfigPayload = {
  enabled: boolean;
  reminderTime: string;
  doseText?: string | null;
  frequency?: "DAILY";
  notes?: string | null;
};

export type CreatineLogPayload = {
  status: Extract<CreatineLogStatus, "TAKEN" | "SKIPPED" | "DELAYED">;
  doseText?: string | null;
  note?: string | null;
  loggedAt?: string;
};

export type PendingHabitUpdatePayload = {
  id: string;
  status: "COMPLETED_LATE" | "SKIPPED";
  note?: string | null;
};

export type CreatineConfigView = {
  enabled: boolean;
  reminderTime: string;
  doseText: string | null;
  frequency: "DAILY";
  notes: string | null;
};

export type HealthSyncAction =
  | { id: string; type: "hydration:add"; payload: { amountMl: number; source?: HydrationLogSource }; createdAt: string }
  | { id: string; type: "meal:add"; payload: MealPayload; createdAt: string }
  | { id: string; type: "weight:add"; payload: WeightPayload; createdAt: string }
  | { id: string; type: "creatine-config:update"; payload: CreatineConfigPayload; createdAt: string }
  | { id: string; type: "creatine-log:add"; payload: CreatineLogPayload; createdAt: string }
  | { id: string; type: "pending:update"; payload: PendingHabitUpdatePayload; createdAt: string };

export type DashboardResponse = {
  profile: {
    id: string;
    name: string | null;
    weightKg: number;
    activeDailyGoalMl: number;
    glassSizeMl: number;
    reminderStartTime: string;
    reminderEndTime: string;
    reminderIntervalMinutes: number;
    remindersEnabled: boolean;
    timezone: string;
    activePushDevices: number;
    creatineConfig: CreatineConfigView | null;
  };
  summary: {
    goalMl: number;
    consumedTodayMl: number;
    remainingMl: number;
    percentage: number;
    status: "LOW_CONSUMPTION" | "GOOD_RHYTHM" | "GOAL_REACHED";
    nextReminder: string;
    disclaimer: string;
  };
  todayLogs: Array<{
    id: string;
    amountMl: number;
    loggedAt: string;
    source: HydrationLogSource;
  }>;
  weekly: Array<{
    label: string;
    date: string;
    totalMl: number;
  }>;
  health: {
    mealsToday: Array<{
      id: string;
      mealName: string;
      mealType: MealType;
      description: string;
      estimatedCalories: number;
      proteinGrams: number;
      carbsGrams: number;
      fatGrams: number;
      confidence: MealConfidence;
      assumptions: string[];
      recommendation: string | null;
      userNotes: string | null;
      loggedAt: string;
      localDate: string;
    }>;
    recentMeals: Array<{
      id: string;
      mealName: string;
      mealType: MealType;
      estimatedCalories: number;
      proteinGrams: number;
      loggedAt: string;
      localDate: string;
    }>;
    weight: {
      latest: { id: string; weight: number; unit: WeightUnit; weightKg: number; note: string | null; loggedAt: string; localDate: string } | null;
      previous: { weightKg: number; loggedAt: string; localDate: string } | null;
      changeKg: number | null;
      weeklyTrendKg: number | null;
      target: {
        targetWeight: number;
        targetWeightKg: number;
        targetWeightUnit: WeightUnit;
        targetStartWeightKg: number;
        targetSetAt: string | null;
        currentWeightKg: number | null;
        remainingKg: number | null;
        totalGoalKg: number | null;
        progressPercentage: number | null;
        direction: "LOSE" | "GAIN" | "MAINTAIN" | null;
        estimatedWeeks: number | null;
        statusLabel: string;
      } | null;
      history: Array<{ id: string; weight: number; unit: WeightUnit; weightKg: number; note: string | null; loggedAt: string; localDate: string }>;
    };
    creatine: {
      config: CreatineConfigView | null;
      todayLog: { id: string; status: CreatineLogStatus; doseText: string | null; note: string | null; loggedAt: string; localDate: string } | null;
      weekly: Array<{ id: string; status: CreatineLogStatus; loggedAt: string; localDate: string }>;
    };
    pendingHabits: Array<{
      id: string;
      type: PendingHabitType;
      status: PendingHabitStatus;
      originalReminderAt: string;
      dueAt: string;
      completedAt: string | null;
      localDate: string;
      note: string | null;
    }>;
    streak: {
      current: number;
      best: number;
      message: string;
    };
    weeklyActivity: Array<{
      date: string;
      label: string;
      waterMl: number;
      mealsCount: number;
      hasWeight: boolean;
      creatineStatus: CreatineLogStatus | null;
      completedHabits: number;
    }>;
    weeklyReport: {
      caloriesAverage: number;
      proteinAverage: number;
      carbsAverage: number;
      fatAverage: number;
      waterCompletedAlerts: number;
      waterDelayedAlerts: number;
      waterSkippedAlerts: number;
      creatineTaken: number;
      creatineDelayed: number;
      creatineSkipped: number;
      notes: string[];
    };
  };
};
