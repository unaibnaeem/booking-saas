export type PaymentMethodSummary = {
  type: string;
  card: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  } | null;
};

export type SubscriptionSummary = {
  planCode: string;
  status: string;
  currency: string;
  billingInterval: string;
  quantity: number;

  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;

  cancelAtPeriodEnd: boolean;
  cancelAt: string | null;
  canceledAt: string | null;
  endedAt: string | null;
};

export type InvoiceSummary = {
  id: string;
  stripeInvoiceId: string;
  number: string | null;
  status: string;
  currency: string;

  total: number;
  amountPaid: number;
  amountRemaining: number;

  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;

  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;

  createdAt: string;
};

export type BillingOverview = {
  stripeCustomerId: string | null;
  paymentMethod: PaymentMethodSummary | null;
  subscription: SubscriptionSummary | null;
  invoices: InvoiceSummary[];
};
