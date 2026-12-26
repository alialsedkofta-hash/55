import type {
  BillingCycle,
  SubscriptionPaymentMethod,
  SubscriptionPlan,
  SubscriptionRecord,
  SubscriptionStatus,
} from '../types/hirfa';

export const PLAN_LABELS: Record<SubscriptionPlan, string> = {
  free: 'باقة مجانية',
  basic: 'باقة أساسية',
  pro: 'باقة احترافية',
  commission_only: 'بالعمولة فقط',
};

export const STATUS_META: Record<
  SubscriptionStatus,
  { label: string; className: string }
> = {
  active: {
    label: 'نشط',
    className: 'bg-success text-on-success',
  },
  trial: {
    label: 'تجريبي',
    className:
      'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container',
  },
  pending_payment: {
    label: 'بانتظار السداد',
    className:
      'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
  },
  expired: {
    label: 'منتهي',
    className:
      'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant',
  },
  suspended: {
    label: 'موقوف',
    className:
      'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
  },
};

export const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: 'شهري',
  quarterly: 'ربع سنوي (3 شهور)',
  yearly: 'سنوي',
  per_job: 'لكل عمل مكتمل',
};

export const SUB_PAYMENT_LABELS: Record<SubscriptionPaymentMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي',
  cash: 'نقداً',
  wallet_deduction: 'خصم من المحفظة',
  free: 'مجاني',
};

export function buildDefaultSubscription(userId: string): SubscriptionRecord {
  return {
    userId,
    plan: 'commission_only',
    status: 'trial',
    billingCycle: 'per_job',
    priceEgp: 0,
    startDate: '',
    endDate: '',
    paymentMethod: 'free',
    paymentRef: '',
    notes: '',
    hasDoc: false,
  };
}

export function formatDateAr(ms: number): string {
  if (!ms) return 'غير مسجّل';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export function getDaysRemaining(endDate: string): {
  label: string;
  expired: boolean;
} | null {
  if (!endDate) return null;
  const parsed = Date.parse(`${endDate}T23:59:59`);
  if (!Number.isFinite(parsed)) return null;
  const diffDays = Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays > 0) {
    return { label: `متبقي ${diffDays} يوم`, expired: false };
  }
  if (diffDays === 0) {
    return { label: 'ينتهي اليوم', expired: false };
  }
  return { label: `منتهي منذ ${Math.abs(diffDays)} يوم`, expired: true };
}

export function addDaysToIsoDate(baseDate: string, days: number): string {
  const start = baseDate && Number.isFinite(Date.parse(baseDate))
    ? new Date(`${baseDate}T12:00:00`)
    : new Date();
  start.setDate(start.getDate() + days);
  return start.toISOString().slice(0, 10);
}

export function escapeCsvCell(raw: string | number): string {
  let str = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
