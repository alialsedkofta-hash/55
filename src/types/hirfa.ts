export type TabId = 'jobs' | 'requests' | 'map' | 'wallet' | 'settings';

export type TradeId = string;

export type WorkType = 'all' | 'daily' | 'contract';

export type BidStatus = 'pending' | 'accepted' | 'completed' | 'rejected';

export type PayoutMethod = 'vodafone_cash' | 'instapay' | 'bank_transfer';

export type FeePaymentStatus = 'pending_settlement' | 'paid' | 'waived';

export type FeePaymentMethod =
  | 'wallet_deduction'
  | 'vodafone_cash'
  | 'instapay'
  | 'cash';

export interface TradeInfo {
  id: TradeId;
  label: string;
  shortLabel: string;
  isCustom?: boolean;
}

export interface Job {
  id: string;
  trade: TradeId;
  title: string;
  price: number | null;
  workType: 'daily' | 'contract';
  district: string;
  distanceKm: number;
  postedAgo: string;
  urgent?: boolean;
  verifiedClient?: boolean;
  contractBadge?: boolean;
  description: string;
  clientName: string;
  clientRating: number;
  inspectionNote: string;
  materialsNote: string;
  estimatedDays: number;
  searchKeywords: string;
}

export interface BidRequest {
  id: string;
  jobId: string;
  jobTitle: string;
  trade: TradeId;
  district: string;
  clientName: string;
  offeredAmount: number;
  estimatedStart: string;
  note: string;
  status: BidStatus;
  createdAt: string;
  feePercent?: number;
  feeAmount?: number;
  netAmount?: number;
}

export interface WalletTransaction {
  id: string;
  type: 'earning' | 'fee' | 'withdrawal';
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending';
}

export interface PlatformFeeRecord {
  id: string;
  userId: string;
  craftsmanName: string;
  bidId: string;
  jobTitle: string;
  grossAmount: number;
  feePercent: number;
  feeAmount: number;
  netAmount: number;
  paymentStatus: FeePaymentStatus;
  paymentMethod: FeePaymentMethod;
  settledNote: string;
  createdAtLabel?: string;
}

export interface PlatformConfig {
  feePercent: number;
  paymentInstructions: string;
  adminName?: string;
  adminPhone?: string;
  adminVodafoneCash?: string;
}

export type SubscriptionPlan = 'free' | 'basic' | 'pro' | 'commission_only';

export type SubscriptionStatus =
  | 'active'
  | 'trial'
  | 'pending_payment'
  | 'expired'
  | 'suspended';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly' | 'per_job';

export type SubscriptionPaymentMethod =
  | 'vodafone_cash'
  | 'instapay'
  | 'cash'
  | 'wallet_deduction'
  | 'free';

export interface SubscriberProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  vodafoneCashNumber: string;
  vodafoneCashEnabled: boolean;
  role: string;
  primaryTrade: string;
  availableToday: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SubscriptionRecord {
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  priceEgp: number;
  startDate: string;
  endDate: string;
  paymentMethod: SubscriptionPaymentMethod;
  paymentRef: string;
  notes: string;
  updatedAtMs?: number;
  hasDoc?: boolean;
}

export interface AppSettings {
  selectedTrades: TradeId[];
  radiusKm: number;
  areas: string[];
  workType: WorkType;
  minDailyRate: number;
  urgentAlerts: boolean;
  pricedOnly: boolean;
  availableToday: boolean;
  darkMode: boolean;
  vodafoneCashNumber: string;
  vodafoneCashEnabled: boolean;
}
