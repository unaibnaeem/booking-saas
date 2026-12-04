import Link from "next/link";

import type { InvoiceSummary } from "@/features/billing/types";

type InvoiceHistoryProps = {
  invoices: InvoiceSummary[];
  historyHref?: string;
};

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function getInvoiceStatus(status: string, isCredit: boolean) {
  if (isCredit && status === "paid") {
    return {
      label: "Plan adjustment credit",
      className: "bg-accent-soft text-accent",
    };
  }

  switch (status) {
    case "paid":
      return {
        label: "Paid",
        className: "bg-success/10 text-success",
      };

    case "open":
      return {
        label: "Open",
        className: "bg-warning/10 text-warning",
      };

    case "draft":
      return {
        label: "Draft",
        className: "bg-surface-muted text-muted-foreground",
      };

    case "void":
      return {
        label: "Void",
        className: "bg-surface-muted text-muted-foreground",
      };

    case "uncollectible":
      return {
        label: "Uncollectible",
        className: "bg-danger/10 text-danger",
      };

    default:
      return {
        label: status.replaceAll("_", " "),
        className: "bg-surface-muted text-muted-foreground",
      };
  }
}

export function InvoiceHistory({ invoices, historyHref }: InvoiceHistoryProps) {
  return (
    <section className="border-border bg-surface overflow-hidden rounded-2xl border">
      <div className="border-border flex flex-col gap-3 border-b px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div>
          <h2 className="text-foreground text-lg font-semibold">
            Invoice history
          </h2>

          <p className="text-muted-foreground mt-1 text-sm">
            View your invoices, plan adjustments, and payment receipts.
          </p>
        </div>

        {historyHref && (
          <Link
            href={historyHref}
            scroll={true}
            className="text-primary hover:text-accent inline-flex w-fit shrink-0 items-center text-sm font-semibold transition-colors hover:underline"
          >
            View all history
            <span aria-hidden="true" className="ml-1">
              →
            </span>
          </Link>
        )}
      </div>

      {invoices.length === 0 ? (
        <div className="px-5 py-14 text-center sm:px-7">
          <div className="bg-accent-soft text-primary mx-auto flex size-12 items-center justify-center rounded-xl">
            <span className="text-lg font-semibold" aria-hidden="true">
              $
            </span>
          </div>

          <h3 className="text-foreground mt-4 text-sm font-semibold">
            No invoices yet
          </h3>

          <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm leading-6">
            Your invoices and payment receipts will appear here after your first
            billing event.
          </p>
        </div>
      ) : (
        <div className="divide-border divide-y">
          {invoices.map((invoice) => {
            const isCredit = invoice.total < 0 && invoice.status === "paid";

            const status = getInvoiceStatus(invoice.status, isCredit);

            const displayAmount = isCredit
              ? invoice.total
              : invoice.status === "paid"
                ? invoice.amountPaid
                : invoice.total;

            const invoiceDate = invoice.issuedAt ?? invoice.createdAt;
            const invoiceLabel = invoice.number ?? "Invoice";

            return (
              <article
                key={invoice.id}
                className="grid gap-4 px-5 py-5 sm:px-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-foreground text-sm font-semibold">
                      {invoiceLabel}
                    </h3>

                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${status.className}`}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <span>Issued {formatDate(invoiceDate)}</span>

                    {isCredit && (
                      <span className="text-accent">
                        Credit applied {formatDate(invoice.paidAt)}
                      </span>
                    )}

                    {!isCredit && invoice.status === "paid" && (
                      <span>Paid {formatDate(invoice.paidAt)}</span>
                    )}

                    {invoice.status === "open" && invoice.dueAt && (
                      <span className="text-warning">
                        Due {formatDate(invoice.dueAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 md:justify-end">
                  <div className="md:text-right">
                    <p className="text-foreground text-base font-semibold tabular-nums">
                      {formatCurrency(displayAmount, invoice.currency)}
                    </p>

                    {invoice.status === "open" && (
                      <p className="text-muted-foreground mt-1 text-xs">
                        {formatCurrency(
                          invoice.amountRemaining,
                          invoice.currency,
                        )}{" "}
                        remaining
                      </p>
                    )}
                  </div>

                  {(invoice.hostedInvoiceUrl || invoice.invoicePdf) && (
                    <div className="flex items-center gap-2">
                      {invoice.hostedInvoiceUrl && (
                        <a
                          href={invoice.hostedInvoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View invoice ${invoiceLabel}`}
                          className="border-border bg-surface text-foreground hover:border-sage hover:bg-surface-muted focus-visible:ring-primary inline-flex h-9 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          View
                        </a>
                      )}

                      {invoice.invoicePdf && (
                        <a
                          href={invoice.invoicePdf}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`View PDF for invoice ${invoiceLabel}`}
                          className="border-border bg-surface text-foreground hover:border-sage hover:bg-surface-muted focus-visible:ring-primary inline-flex h-9 items-center justify-center rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          PDF
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
