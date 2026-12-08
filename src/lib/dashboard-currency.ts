/** USD-labelled ledger presentation only; transfer assets and stored values remain unchanged. */
export const dashboardAmount = (amount: number) => amount.toLocaleString("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});