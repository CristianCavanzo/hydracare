export type BiologicalSex = "MALE" | "FEMALE" | "PREFER_NOT_TO_SAY";
export type Gender = "MASCULINE" | "FEMININE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
export type ActivityLevel = "LOW" | "MEDIUM" | "HIGH";
export type HydrationLogSource = "QUICK_ADD" | "CUSTOM" | "MANUAL";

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
};
