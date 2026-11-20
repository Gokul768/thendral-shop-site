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


