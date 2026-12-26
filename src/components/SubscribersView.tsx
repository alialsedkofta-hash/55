import { useMemo, useState, type FormEvent } from 'react';
import {
  Users,
  Search,
  Download,
  Copy,
  Check,
  Edit3,
  Phone,
  Mail,
  Smartphone,
  Calendar,
  Briefcase,
  X,
  Save,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import type {
  BillingCycle,
  PlatformFeeRecord,
  SubscriberProfile,
  SubscriptionPaymentMethod,
  SubscriptionPlan,
  SubscriptionRecord,
  SubscriptionStatus,
  TradeInfo,
} from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';
import {
  CYCLE_LABELS,
  PLAN_LABELS,
  STATUS_META,
  SUB_PAYMENT_LABELS,
  addDaysToIsoDate,
  buildDefaultSubscription,
  escapeCsvCell,
  formatDateAr,
  getDaysRemaining,
} from '../utils/subscription';

interface SubscribersViewProps {
  subscribers: SubscriberProfile[];
  subscriptions: SubscriptionRecord[];
  fees: PlatformFeeRecord[];
  trades: TradeInfo[];
  adminEmail: string;
  onSaveSubscription: (
    payload: Omit<SubscriptionRecord, 'updatedAtMs' | 'hasDoc'>,
    isNew: boolean
  ) => Promise<void>;
}

type FilterId = 'all' | SubscriptionStatus | 'available';

const FILTER_TABS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'active', label: 'نشط' },
  { id: 'trial', label: 'تجريبي' },
  { id: 'pending_payment', label: 'بانتظار السداد' },
  { id: 'expired', label: 'منتهي' },
  { id: 'suspended', label: 'موقوف' },
  { id: 'available', label: 'متاح الآن' },
];

export function SubscribersView({
  subscribers,
  subscriptions,
  fees,
  trades,
  adminEmail,
  onSaveSubscription,
}: SubscribersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    profile: SubscriberProfile;
    sub: SubscriptionRecord;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal form state
  const [plan, setPlan] = useState<SubscriptionPlan>('commission_only');
  const [status, setStatus] = useState<SubscriptionStatus>('trial');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('per_job');
  const [priceEgp, setPriceEgp] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<SubscriptionPaymentMethod>('free');
  const [paymentRef, setPaymentRef] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const tradeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    trades.forEach((t) => map.set(t.id, t.shortLabel));
    return map;
  }, [trades]);

  const enriched = useMemo(() => {
    const subMap = new Map<string, SubscriptionRecord>();
    subscriptions.forEach((s) => subMap.set(s.userId, s));

    const feeMap = new Map<
      string,
      { jobs: number; gross: number; paidFee: number; pendingFee: number }
    >();
    fees.forEach((f) => {
      const prev = feeMap.get(f.userId) ?? {
        jobs: 0,
        gross: 0,
        paidFee: 0,
        pendingFee: 0,
      };
      prev.jobs += 1;
      prev.gross += f.grossAmount;
      if (f.paymentStatus === 'paid') prev.paidFee += f.feeAmount;
      if (f.paymentStatus === 'pending_settlement')
        prev.pendingFee += f.feeAmount;
      feeMap.set(f.userId, prev);
    });

    return subscribers.map((profile) => {
      const sub = subMap.get(profile.uid) ?? buildDefaultSubscription(profile.uid);
      const feeStats = feeMap.get(profile.uid) ?? {
        jobs: 0,
        gross: 0,
        paidFee: 0,
        pendingFee: 0,
      };
      const tradeLabel =
        tradeLabelMap.get(profile.primaryTrade) ??
        (profile.primaryTrade === 'general' ? 'عام' : profile.primaryTrade);
      return { profile, sub, feeStats, tradeLabel };
    });
  }, [subscribers, subscriptions, fees, tradeLabelMap]);

  const kpis = useMemo(() => {
    let active = 0;
    let trial = 0;
    let pending = 0;
    let expiredOrSuspended = 0;
    let subscriptionRevenue = 0;
    let totalPendingFees = 0;
    let totalPaidFees = 0;

    enriched.forEach(({ sub, feeStats }) => {
      if (sub.status === 'active') {
        active += 1;
        subscriptionRevenue += sub.priceEgp;
      } else if (sub.status === 'trial') {
        trial += 1;
      } else if (sub.status === 'pending_payment') {
        pending += 1;
      } else {
        expiredOrSuspended += 1;
      }
      totalPendingFees += feeStats.pendingFee;
      totalPaidFees += feeStats.paidFee;
    });

    return {
      total: enriched.length,
      active,
      trial,
      pending,
      expiredOrSuspended,
      subscriptionRevenue,
      totalPendingFees,
      totalPaidFees,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ profile, sub, tradeLabel }) => {
      if (filter === 'available' && !profile.availableToday) return false;
      if (
        filter !== 'all' &&
        filter !== 'available' &&
        sub.status !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        profile.displayName.toLowerCase().includes(q) ||
        profile.email.toLowerCase().includes(q) ||
        profile.phone.toLowerCase().includes(q) ||
        profile.vodafoneCashNumber.toLowerCase().includes(q) ||
        tradeLabel.toLowerCase().includes(q) ||
        sub.paymentRef.toLowerCase().includes(q)
      );
    });
  }, [enriched, filter, search]);

  const handleCopy = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(
      () => setCopiedKey((prev) => (prev === key ? null : prev)),
      2000
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'الاسم',
      'البريد الإلكتروني',
      'رقم الهاتف',
      'فودافون كاش',
      'المهنة',
      'متاح اليوم',
      'الباقة',
      'حالة الاشتراك',
      'دورة السداد',
      'قيمة الاشتراك (ج.م)',
      'تاريخ البداية',
      'تاريخ الانتهاء',
      'طريقة السداد',
      'مرجع السداد',
      'عدد الأعمال المكتملة',
      'رسوم محصّلة (ج.م)',
      'رسوم مستحقة (ج.م)',
      'تاريخ الانضمام',
      'ملاحظات المدير',
    ];
    const rows = filtered.map(({ profile, sub, feeStats, tradeLabel }) => [
      profile.displayName,
      profile.email,
      profile.phone,
      profile.vodafoneCashNumber,
      tradeLabel,
      profile.availableToday ? 'نعم' : 'لا',
      PLAN_LABELS[sub.plan],
      STATUS_META[sub.status].label,
      CYCLE_LABELS[sub.billingCycle],
      sub.priceEgp,
      sub.startDate,
      sub.endDate,
      SUB_PAYMENT_LABELS[sub.paymentMethod],
      sub.paymentRef,
      feeStats.jobs,
      feeStats.paidFee,
      feeStats.pendingFee,
      formatDateAr(profile.createdAtMs),
      sub.notes,
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((line) => line.map(escapeCsvCell).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `hirfa-subscribers-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openEditModal = (
    profile: SubscriberProfile,
    sub: SubscriptionRecord
  ) => {
    setEditing({ profile, sub });
    setPlan(sub.plan);
    setStatus(sub.status);
    setBillingCycle(sub.billingCycle);
    setPriceEgp(String(sub.priceEgp));
    setStartDate(sub.startDate || new Date().toISOString().slice(0, 10));
    setEndDate(sub.endDate || '');
    setPaymentMethod(sub.paymentMethod);
    setPaymentRef(sub.paymentRef);
    setNotes(sub.notes);
    setFormError('');
  };

  const handleSubmitEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const price = Number(priceEgp);
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      setFormError('قيمة الاشتراك يجب أن تكون بين 0 و 100,000 ج.م');
      return;
    }
    setSaving(true);
    try {
      await onSaveSubscription(
        {
          userId: editing.profile.uid,
          plan,
          status,
          billingCycle,
          priceEgp: Math.round(price),
          startDate: startDate.slice(0, 20),
          endDate: endDate.slice(0, 20),
          paymentMethod,
          paymentRef: paymentRef.trim().slice(0, 200),
          notes: notes.trim().slice(0, 400),
        },
        !editing.sub.hasDoc
      );
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Summary Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-1">
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            إجمالي المشتركين
          </span>
          <span className="font-headline font-bold text-[26px] text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {kpis.total}
          </span>
          <span className="font-body text-[11px] text-light-primary dark:text-dark-primary">
            نشط: {kpis.active} · تجريبي: {kpis.trial}
          </span>
        </div>

        <div className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-1">
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            بانتظار السداد / منتهي
          </span>
          <span className="font-headline font-bold text-[26px] text-warning tabular-nums">
            {kpis.pending + kpis.expiredOrSuspended}
          </span>
          <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            انتظار: {kpis.pending} · منتهي/موقوف: {kpis.expiredOrSuspended}
          </span>
        </div>

        <div className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-1">
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            قيمة الاشتراكات النشطة
          </span>
          <span className="font-headline font-bold text-[22px] text-success tabular-nums">
            {formatCurrencyEGP(kpis.subscriptionRevenue)}
          </span>
          <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            إجمالي الباقات النشطة حالياً
          </span>
        </div>

        <div className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-1">
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            رسوم الأعمال (محصّل / مستحق)
          </span>
          <span className="font-headline font-bold text-[20px] text-light-primary dark:text-dark-primary tabular-nums">
            {formatCurrencyEGP(kpis.totalPaidFees)}
          </span>
          <span className="font-body text-[11px] text-light-tertiary dark:text-dark-tertiary tabular-nums">
            مستحق للتحصيل: {formatCurrencyEGP(kpis.totalPendingFees)}
          </span>
        </div>
      </section>

      {/* Search & Export Toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو البريد أو رقم الهاتف أو فودافون كاش أو المهنة..."
            className="w-full pr-10 pl-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
          />
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>تصدير كشف CSV</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div
        role="tablist"
        aria-label="تصفية المشتركين حسب حالة الاشتراك"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 px-3.5 py-2 min-h-[38px] rounded-full font-body text-[12px] font-bold cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Subscribers List */}
      {filtered.length === 0 ? (
        <div className="rounded-[16px] p-10 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-2">
          <Users
            className="w-10 h-10 text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-70"
            aria-hidden="true"
          />
          <p className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
            لا يوجد مشتركون مطابقون للبحث
          </p>
          <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            سيظهر هنا كل حرفي يسجّل الدخول بحساب Google تلقائياً مع كامل تفاصيل حسابه واشتراكه.
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {filtered.map(({ profile, sub, feeStats, tradeLabel }) => {
            const statusMeta = STATUS_META[sub.status];
            const remaining = getDaysRemaining(sub.endDate);
            const isPlatformAdmin = profile.email === adminEmail;

            return (
              <article
                key={profile.uid}
                className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3"
              >
                {/* Header */}
                <header className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body font-bold text-[11px] ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body font-medium text-[11px]">
                        {PLAN_LABELS[sub.plan]}
                      </span>
                      {isPlatformAdmin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-primary/15 text-light-primary dark:text-dark-primary font-body font-bold text-[11px]">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          مدير
                        </span>
                      )}
                    </div>
                    <h3 className="font-title font-bold text-[16px] text-light-on-surface dark:text-dark-on-surface truncate">
                      {profile.displayName}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap text-[12px] font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                        {tradeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            profile.availableToday
                              ? 'bg-success'
                              : 'bg-light-outline dark:bg-dark-outline'
                          }`}
                        />
                        {profile.availableToday ? 'متاح اليوم' : 'غير متاح'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(profile, sub)}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[12px] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>تعديل الاشتراك</span>
                  </button>
                </header>

                {/* Contact Info */}
                <div className="rounded-[12px] p-3 bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-1.5 text-[12px] font-body">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 min-w-0 text-light-on-surface dark:text-dark-on-surface">
                      <Mail className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
                      <span className="truncate">{profile.email}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(`mail-${profile.uid}`, profile.email)
                      }
                      aria-label="نسخ البريد الإلكتروني"
                      className="p-1 text-light-primary dark:text-dark-primary cursor-pointer shrink-0"
                    >
                      {copiedKey === `mail-${profile.uid}` ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-light-on-surface dark:text-dark-on-surface">
                      <Phone className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
                      <span>
                        الهاتف:{' '}
                        {profile.phone ? (
                          <strong dir="ltr" className="tabular-nums">
                            {profile.phone}
                          </strong>
                        ) : (
                          <span className="opacity-70">لم يُضَف بعد</span>
                        )}
                      </span>
                    </span>
                    {profile.phone && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(`ph-${profile.uid}`, profile.phone)
                        }
                        aria-label="نسخ رقم الهاتف"
                        className="p-1 text-light-primary dark:text-dark-primary cursor-pointer shrink-0"
                      >
                        {copiedKey === `ph-${profile.uid}` ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-light-on-surface dark:text-dark-on-surface">
                      <Smartphone className="w-3.5 h-3.5 text-light-tertiary dark:text-dark-tertiary shrink-0" aria-hidden="true" />
                      <span>
                        فودافون كاش:{' '}
                        {profile.vodafoneCashNumber ? (
                          <strong dir="ltr" className="tabular-nums">
                            {profile.vodafoneCashNumber}
                          </strong>
                        ) : (
                          <span className="opacity-70">غير مسجّل</span>
                        )}
                        {profile.vodafoneCashNumber && (
                          <span className="text-[11px] opacity-80">
                            {' '}
                            ({profile.vodafoneCashEnabled ? 'مفعّل' : 'موقوف'})
                          </span>
                        )}
                      </span>
                    </span>
                    {profile.vodafoneCashNumber && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            `vf-${profile.uid}`,
                            profile.vodafoneCashNumber
                          )
                        }
                        aria-label="نسخ رقم فودافون كاش"
                        className="p-1 text-light-primary dark:text-dark-primary cursor-pointer shrink-0"
                      >
                        {copiedKey === `vf-${profile.uid}` ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Subscription Full Details */}
                <div className="grid grid-cols-2 gap-2 text-[12px] font-body">
                  <div className="rounded-[10px] p-2.5 border border-light-outline-variant/70 dark:border-dark-outline-variant flex flex-col gap-0.5">
                    <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      دورة وقيمة الاشتراك
                    </span>
                    <span className="font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatCurrencyEGP(sub.priceEgp)} ·{' '}
                      {CYCLE_LABELS[sub.billingCycle]}
                    </span>
                  </div>
                  <div className="rounded-[10px] p-2.5 border border-light-outline-variant/70 dark:border-dark-outline-variant flex flex-col gap-0.5">
                    <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      طريقة السداد
                    </span>
                    <span className="font-bold text-light-on-surface dark:text-dark-on-surface">
                      {SUB_PAYMENT_LABELS[sub.paymentMethod]}
                    </span>
                  </div>
                  <div className="rounded-[10px] p-2.5 border border-light-outline-variant/70 dark:border-dark-outline-variant flex flex-col gap-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <Calendar className="w-3 h-3" aria-hidden="true" />
                      بداية / نهاية الاشتراك
                    </span>
                    <span className="font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {sub.startDate || '—'} ← {sub.endDate || '—'}
                    </span>
                    {remaining && (
                      <span
                        className={`text-[11px] font-bold ${
                          remaining.expired
                            ? 'text-light-error dark:text-dark-error'
                            : 'text-success'
                        }`}
                      >
                        {remaining.label}
                      </span>
                    )}
                  </div>
                  <div className="rounded-[10px] p-2.5 border border-light-outline-variant/70 dark:border-dark-outline-variant flex flex-col gap-0.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      الانضمام / آخر نشاط
                    </span>
                    <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                      {formatDateAr(profile.createdAtMs)}
                    </span>
                    <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      تحديث: {formatDateAr(profile.updatedAtMs)}
                    </span>
                  </div>
                </div>

                {(sub.paymentRef || sub.notes) && (
                  <div className="text-[12px] font-body rounded-[10px] px-3 py-2 bg-light-secondary-container/30 dark:bg-dark-secondary-container/20 flex flex-col gap-0.5">
                    {sub.paymentRef && (
                      <span>
                        <strong>مرجع السداد:</strong> {sub.paymentRef}
                      </span>
                    )}
                    {sub.notes && (
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <strong>ملاحظات:</strong> {sub.notes}
                      </span>
                    )}
                  </div>
                )}

                {/* Jobs & Fees Footer */}
                <footer className="pt-2.5 mt-auto border-t border-light-outline-variant/70 dark:border-dark-outline-variant flex items-center justify-between gap-2 flex-wrap text-[12px] font-body tabular-nums">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    الأعمال المكتملة: <strong>{feeStats.jobs}</strong> (
                    {formatCurrencyEGP(feeStats.gross)})
                  </span>
                  <span className="text-light-on-surface dark:text-dark-on-surface">
                    محصّل: <strong className="text-success">{formatCurrencyEGP(feeStats.paidFee)}</strong>{' '}
                    · مستحق:{' '}
                    <strong className="text-light-tertiary dark:text-dark-tertiary">
                      {formatCurrencyEGP(feeStats.pendingFee)}
                    </strong>
                  </span>
                </footer>
              </article>
            );
          })}
        </section>
      )}

      {/* Edit Subscription Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-sub-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
            onClick={() => setEditing(null)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleSubmitEdit}
            className="relative z-10 w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up p-5 flex flex-col gap-3.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h2
                  id="edit-sub-title"
                  className="font-headline font-bold text-[18px] text-light-on-surface dark:text-dark-on-surface"
                >
                  تفاصيل اشتراك: {editing.profile.displayName}
                </h2>
                <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {editing.profile.email}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="إغلاق نافذة تعديل الاشتراك"
                className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">الباقة</span>
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                >
                  {(Object.keys(PLAN_LABELS) as SubscriptionPlan[]).map((k) => (
                    <option key={k} value={k}>
                      {PLAN_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  حالة الاشتراك
                </span>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as SubscriptionStatus)
                  }
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                >
                  {(Object.keys(STATUS_META) as SubscriptionStatus[]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {STATUS_META[k].label}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  دورة السداد
                </span>
                <select
                  value={billingCycle}
                  onChange={(e) =>
                    setBillingCycle(e.target.value as BillingCycle)
                  }
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                >
                  {(Object.keys(CYCLE_LABELS) as BillingCycle[]).map((k) => (
                    <option key={k} value={k}>
                      {CYCLE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  قيمة الاشتراك (ج.م)
                </span>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={priceEgp}
                  onChange={(e) => setPriceEgp(e.target.value)}
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  تاريخ البداية
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  تاريخ الانتهاء
                </span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                />
              </label>
            </div>

            {/* Quick Extend Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                تمديد سريع:
              </span>
              {[
                { label: '+30 يوم', days: 30 },
                { label: '+90 يوم', days: 90 },
                { label: '+سنة', days: 365 },
              ].map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() =>
                    setEndDate(addDaysToIsoDate(endDate || startDate, opt.days))
                  }
                  className="px-2.5 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[11px] cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  طريقة السداد
                </span>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as SubscriptionPaymentMethod
                    )
                  }
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                >
                  {(
                    Object.keys(
                      SUB_PAYMENT_LABELS
                    ) as SubscriptionPaymentMethod[]
                  ).map((k) => (
                    <option key={k} value={k}>
                      {SUB_PAYMENT_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px]">
                  مرجع / رقم عملية السداد
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="مثال: تحويل فودافون كاش 010..."
                  className="px-3 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[12px]">
                ملاحظات المدير
              </span>
              <textarea
                rows={2}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي ملاحظات حول الاتفاق أو موعد التجديد..."
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] resize-none"
              />
            </label>

            {formError && (
              <p className="font-body text-[12px] text-light-error dark:text-dark-error">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[46px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ تفاصيل الاشتراك'}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-3 min-h-[46px] rounded-[12px] border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
