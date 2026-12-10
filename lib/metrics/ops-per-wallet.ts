/**
 * Pure helper for the Operations per Active Wallet productivity KPI (#585).
 */

export type OpsPerActiveWalletResult =
  | {
      available: true;
      value: number;
    }
  | {
      available: false;
      value: null;
      reason: string;
    };

export function computeOpsPerActiveWallet(
  totalOps: number | null | undefined,
  activeWallets: number | null | undefined,
): OpsPerActiveWalletResult {
  if (
    typeof totalOps !== "number" ||
    !Number.isFinite(totalOps) ||
    totalOps < 0 ||
    typeof activeWallets !== "number" ||
    !Number.isFinite(activeWallets) ||
    activeWallets < 0
  ) {
    return {
      available: false,
      value: null,
      reason: "Operations or active wallet count unavailable.",
    };
  }

  if (activeWallets === 0) {
    return {
      available: false,
      value: null,
      reason: "Active wallet count is zero.",
    };
  }

  const ratio = totalOps / activeWallets;
  if (!Number.isFinite(ratio)) {
    return {
      available: false,
      value: null,
      reason: "Operations per active wallet ratio could not be computed.",
    };
  }

  return {
    available: true,
    value: ratio,
  };
}

export function formatOpsPerActiveWallet(value: number): string {
  if (!Number.isFinite(value)) return "Unavailable";
  if (value === 0) return "0.0 ops/wallet";
  return `${value.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: value >= 100 ? 1 : 2,
  })} ops/wallet`;
}
