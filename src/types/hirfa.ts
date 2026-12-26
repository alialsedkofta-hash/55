export type TabId = 'jobs' | 'requests' | 'map' | 'wallet' | 'settings';

export type TradeId = string;

export type WorkType = 'all' | 'daily' | 'contract';

export type BidStatus = 'pending' | 'accepted' | 'completed' | 'rejected';

export type PayoutMethod = 'vodafone_cash' | 'instapay' | 'bank_transfer';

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
}

export interface WalletTransaction {
  id: string;
  type: 'earning' | 'withdrawal';
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending';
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
