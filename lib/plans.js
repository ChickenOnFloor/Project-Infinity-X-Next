// Public plan names map to the original MongoDB enum values so existing key
// inventory remains usable while the storefront and admin UI use the correct
// Month / 3 Months / Lifetime names.
export const PLAN_CATALOG = {
  month: {
    label: "Month",
    storagePlan: "weekly",
    envKey: "KELVIQ_PLAN_MONTH",
    chargePeriod: "ONE_TIME",
    flowAuthDurationDays: 30,
  },
  "three-month": {
    label: "3 Months",
    storagePlan: "monthly",
    envKey: "KELVIQ_PLAN_THREE_MONTHS",
    chargePeriod: "ONE_TIME",
    flowAuthDurationDays: 90,
  },
  lifetime: {
    label: "Lifetime",
    storagePlan: "lifetime",
    envKey: "KELVIQ_PLAN_LIFETIME",
    chargePeriod: "ONE_TIME",
    flowAuthDurationDays: null,
  },
};

export const PUBLIC_PLAN_IDS = Object.keys(PLAN_CATALOG);
