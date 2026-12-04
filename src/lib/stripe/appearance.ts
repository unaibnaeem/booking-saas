import type { Appearance } from "@stripe/stripe-js";

export const stripeAppearance: Appearance = {
  theme: "stripe",
  labels: "above",

  variables: {
    // Brand
    colorPrimary: "#244c3c",
    colorBackground: "#ffffff",

    // Typography
    colorText: "#24352b",
    colorTextSecondary: "#69766d",
    colorTextPlaceholder: "#69766d",
    fontFamily: '"DM Sans Variable", system-ui, sans-serif',
    fontSizeBase: "16px",

    // Feedback
    colorDanger: "#b94a48",
    colorSuccess: "#287a51",
    colorWarning: "#a66a16",

    // Inputs and spacing
    spacingUnit: "4px",
    borderRadius: "8px",
    inputColorBorder: "#e3e5dc",
    inputFocusColorBorder: "#527a61",
    inputBoxShadow: "none",
    inputFocusBoxShadow: "0 0 0 3px rgba(82, 122, 97, 0.16)",
    labelColorText: "#69766d",
  },
};
