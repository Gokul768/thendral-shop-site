/**
 * Wallet, Transaction, and Bank Details Type Definitions
 * Aligned strictly with Swagger 2.0 API specifications.
 */

export interface ShopBankDetails {
  shop_id?: string;
  shop_name?: string;
  bank_account_holder_name?: string;
  bank_account_number?: string;
  bank_ifsc_code?: string;
  bank_name?: string;
  upi_id?: string;
  gpay_number?: string;
  wallet_amount?: number;
}

export interface UpdateShopBankDetailsDto {
  bank_account_holder_name?: string;
  bank_account_number?: string;
  bank_ifsc_code?: string;
  bank_name?: string;
  upi_id?: string;
  gpay_number?: string;
}

export interface ShopTransactionItem {
  id: string;
  shop_id: string;
  transaction_amount: number;
  transaction_type: "credit" | "debit" | string;
  log: string;
  created_at: string;
  created_by?: {
    id: string;
    name?: string;
  } | null;
}

export interface ShopTransactionsData {
  transactions: ShopTransactionItem[];
  total: number;
  date_range: {
    start_date: string;
    end_date: string;
  };
}

export interface ShopTransactionsApiResponse {
  success: boolean;
  message: string;
  data: ShopTransactionsData;
}

export interface PlatformConfig {
  default_delivery_charge?: number;
  default_platform_fee?: number;
  min_shop_wallet_balance?: number;
  shop_cancel_penalty?: number;
}

export interface ShopPayoutItem {
  id: string;
  amount: number;
  status: "pending" | "completed" | "rejected" | string;
  created_at: string;
  settled_at: string | null;
  settled_reference: string | null;
  rejection_reason: string | null;
  log?: string | null;
}

/** GET /v2/shop/wallet `data`. */
export interface ShopWalletOverview {
  shop_id: string;
  shop_name: string;
  wallet_amount: number;
  min_wallet_balance: number;
  withdrawable_amount: number;
  is_payout_configured: boolean;
  payout_preference: string;
  bank_details: ShopBankDetails;
  recent_payouts?: ShopPayoutItem[];
}

export type ShopPayoutMode = "upi" | "bank_transfer";

/** POST /v2/shop/wallet/payout-request body. */
export interface ShopPayoutRequest {
  amount: number;
  payout_mode: ShopPayoutMode;
  notes?: string;
}

/** POST /v2/shop/wallet/payout-request success `data`. */
export interface ShopPayoutResult {
  payout_reference: string;
  amount: number;
  payout_mode: string;
  destination: string;
  payout_status: string;
  remaining_wallet_amount: number;
  transaction_id: string;
}

/** POST /v2/shop/wallet/topup/initiate success `data`. */
export interface ShopWalletTopupInitiated {
  merchant_order_id: string;
  amount: number;
  checkout_url: string;
  shop_id: string;
}

/** POST /v2/shop/wallet/topup/check-status success `data`. */
export interface ShopWalletTopupStatus {
  payment_status: string;
  merchant_order_id: string;
  credited_amount: number | null;
  wallet_amount: number | null;
  transaction_id: string;
}


