export type ReferrerType = "SHOP" | "CUSTOMER";

export interface ReferralParty {
  id?: string;
  name?: string;
}

export interface ReferralRecord {
  id: string;
  referrer_type?: string;
  referrer_id?: string;
  referee_id?: string;
  referral_code?: string;
  source?: string;
  created_at?: string;
  referee?: ReferralParty | null;
  referrer_user?: ReferralParty | null;
  referrer_shop?: ReferralParty | null;
}
