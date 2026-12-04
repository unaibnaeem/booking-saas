export type PlanDefinition = {
  code: string;
  name: string;
  description: string;
  amountCents: number;
  currency: "USD";
  interval: "month";

  limits: {
    teamMembers: number;
    activeResources: number;
    bookingsPerBillingPeriod: number;
  };

  features: readonly string[];
};

export const BOOKWISE_PLANS = {
  basic: {
    code: "basic",
    name: "Basic",
    description: "Essential booking management for small businesses.",
    amountCents: 1900,
    currency: "USD",
    interval: "month",

    limits: {
      teamMembers: 3,
      activeResources: 5,
      bookingsPerBillingPeriod: 100,
    },

    features: [
      "Up to 3 team members",
      "5 active bookable resources",
      "100 bookings per billing period",
      "Unlimited services",
      "Unlimited customers",
      "Core booking management",
    ],
  },

  pro: {
    code: "pro",
    name: "Pro",
    description: "More capacity for growing service businesses.",
    amountCents: 4900,
    currency: "USD",
    interval: "month",

    limits: {
      teamMembers: 10,
      activeResources: 20,
      bookingsPerBillingPeriod: 500,
    },

    features: [
      "Up to 10 team members",
      "20 active bookable resources",
      "500 bookings per billing period",
      "Unlimited services",
      "Unlimited customers",
      "Core booking management",
    ],
  },

  business: {
    code: "business",
    name: "Business",
    description: "Higher booking capacity for established teams.",
    amountCents: 9900,
    currency: "USD",
    interval: "month",

    limits: {
      teamMembers: 25,
      activeResources: 50,
      bookingsPerBillingPeriod: 2000,
    },

    features: [
      "Up to 25 team members",
      "50 active bookable resources",
      "2,000 bookings per billing period",
      "Unlimited services",
      "Unlimited customers",
      "Core booking management",
    ],
  },
} as const satisfies Record<string, PlanDefinition>;

export type PlanCode = keyof typeof BOOKWISE_PLANS;

export type BookwisePlan = (typeof BOOKWISE_PLANS)[PlanCode];

export function isPlanCode(value: string): value is PlanCode {
  return Object.prototype.hasOwnProperty.call(BOOKWISE_PLANS, value);
}

export function getPlan(planCode: PlanCode): BookwisePlan {
  return BOOKWISE_PLANS[planCode];
}
