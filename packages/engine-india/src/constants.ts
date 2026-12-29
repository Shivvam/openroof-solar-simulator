import raw from "../../../ref/constants.json" with { type: "json" };

export const CONSTANTS = raw;
export const STEPS_PER_DAY = 96;
export const DAYS = 365;
export const TOTAL_STEPS = STEPS_PER_DAY * DAYS; // 35,040
export const STEP_H = 0.25;
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
export const AVG_MONTH_DAYS = 30.4167;
export const INDIA_TZ_OFFSET_MIN = 330; // IST UTC+05:30

export type ModuleW = 400 | 540 | 550 | 600 | 610;
export const GLASS_SQM: Record<string, number> = {
  "400": 1.95, // fallback estimate when ref/constants.json has null (marked unverified)
  "540": CONSTANTS.sizing.glassSqm["540"],
  "550": CONSTANTS.sizing.glassSqm["550"],
  "600": CONSTANTS.sizing.glassSqm["600"],
  "610": CONSTANTS.sizing.glassSqm["610"],
};
