/**
 * UI-Only Finance Preview Defaults
 *
 * IMPORTANT NOTE:
 * These values are temporary UI preview defaults and estimates used when
 * authoritative pricing or penalty rules are not yet provided by the backend API.
 * They are NOT authoritative backend financial values.
 * Real order, catalog, and ledger data must always be preferred whenever available.
 */

export const PREVIEW_FINANCE_DEFAULTS = {
  /**
   * Estimated platform commission fee used for earnings preview breakdown
   * when service-level breakdown is not returned by the API.
   */
  PLATFORM_FEE: 10,

  /**
   * Estimated Doorstep Delivery surcharge used for preview when delivery
   * fee is not provided as a discrete itemized field.
   */
  DELIVERY_FEE: 40,

  /**
   * Baseline estimated shop cancellation penalty assessment shown as a preview estimate
   * before formal Admin review and adjudication.
   */
  POLICY_PENALTY: 50,

  /**
   * Minimum shop wallet withdrawal balance threshold required to initiate a payout.
   */
  MIN_WITHDRAWAL: 100,
} as const;
