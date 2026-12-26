import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Navigation,
  Trash2,
  ClipboardList,
  MapPin,
  Percent,
  X,
  Copy,
  Check,
} from 'lucide-react';
import type {
  BidRequest,
  BidStatus,
  FeePaymentMethod,
  TradeInfo,
} from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';

interface RequestsViewProps {
  bids: BidRequest[];
  trades: TradeInfo[];
  feePercent: number;
  adminName?: string;
  adminPhone?: string;
  adminVodafoneCash?: string;
  onOpenBidSheet: (bid: BidRequest) => void;
  onWithdrawBid: (bidId: string) => void;
  onAcceptBid: (bidId: string) => void;
  onCompleteBid: (
    bidId: string,
    paymentMethod: FeePaymentMethod,
    settledNote: string
  ) => void;
  onTrackOnMap: (jobId: string) => void;
  onGoToJobs: () => void;
}

const STATUS_TABS: { id: 'all' | BidStatus; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'pending', label: 'قيد الانتظار' },
  { id: 'accepted', label: 'مقبولة' },
  { id: 'completed', label: 'مكتملة' },
];

const STATUS_META: Record<
  BidStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'قيد الانتظار',
    className:
      'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant',
  },
  accepted: {
    label: 'مقبول · قيد التنفيذ',
    className:
      'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container',
  },
  completed: {
    label: 'مكتمل ومضاف للمحفظة',
    className: 'bg-success text-on-success',
  },
  rejected: {
    label: 'مرفوض',
    className:
      'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
  },
};

const FEE_METHODS: { id: FeePaymentMethod; label: string }[] = [
  { id: 'wallet_deduction', label: 'خصم من المحفظة' },
  { id: 'vodafone_cash', label: 'فودافون كاش' },
  { id: 'instapay', label: 'إنستا باي' },
  { id: 'cash', label: 'نقداً' },
];

export function RequestsView({
  bids,
  trades,
  feePercent,
  adminName,
  adminPhone,
  adminVodafoneCash,
  onOpenBidSheet,
  onWithdrawBid,
  onAcceptBid,
  onCompleteBid,
  onTrackOnMap,
  onGoToJobs,
}: RequestsViewProps) {
  const [filter, setFilter] = useState<'all' | BidStatus>('all');
  const [completingBid, setCompletingBid] = useState<BidRequest | null>(null);
  const [feeMethod, setFeeMethod] =
    useState<FeePaymentMethod>('wallet_deduction');
  const [feeNote, setFeeNote] = useState('');
  const [copiedVf, setCopiedVf] = useState(false);

  const handleCopyVf = async (value: string) => {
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
    setCopiedVf(true);
    window.setTimeout(() => setCopiedVf(false), 2000);
  };

  const counts = useMemo(() => {
    return {
      all: bids.length,
      pending: bids.filter((b) => b.status === 'pending').length,
      accepted: bids.filter((b) => b.status === 'accepted').length,
      completed: bids.filter((b) => b.status === 'completed').length,
    };
  }, [bids]);

  const filteredBids = useMemo(() => {
    if (filter === 'all') return bids;
    return bids.filter((b) => b.status === filter);
  }, [bids, filter]);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline font-bold text-[24px] leading-[32px] text-light-on-surface dark:text-dark-on-surface">
          طلباتي وعروضي
        </h1>
        <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          تابع حالة العروض التي أرسلتها للعملاء وأكد إتمام الأعمال لتحويل المستحقات لمحفظتك.
        </p>
      </section>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="تصفية الطلبات حسب الحالة"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {STATUS_TABS.map((tab) => {
          const active = filter === tab.id;
          const count = counts[tab.id as keyof typeof counts] ?? 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full font-body font-medium text-[13px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <span>{tab.label}</span>
              <span className="tabular-nums opacity-85">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Bids List */}
      {filteredBids.length > 0 ? (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {filteredBids.map((bid) => {
            const tradeLabel =
              trades.find((t) => t.id === bid.trade)?.shortLabel ?? bid.trade;
            const meta = STATUS_META[bid.status];
            return (
              <article
                key={bid.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3"
              >
                <header className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body font-medium text-[12px]">
                        {tradeLabel}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body font-medium text-[12px] ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <h2 className="font-title font-semibold text-[17px] leading-snug text-light-on-surface dark:text-dark-on-surface">
                      <button
                        type="button"
                        onClick={() => onOpenBidSheet(bid)}
                        className="text-right hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer focus:outline-none focus-visible:underline"
                      >
                        {bid.jobTitle}
                      </button>
                    </h2>
                  </div>

                  <span className="font-title font-semibold text-[16px] text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap shrink-0">
                    {formatCurrencyEGP(bid.offeredAmount)}
                  </span>
                </header>

                <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>{bid.clientName}</span>
                  <span className="inline-flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    {bid.district}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {bid.createdAt}
                  </span>
                </div>

                <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[12px] px-3.5 py-2.5">
                  {bid.note}
                </p>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant mt-auto flex-wrap">
                  {bid.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAcceptBid(bid.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[13px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>تأكيد موافقة العميل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrackOnMap(bid.jobId)}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2.5 min-h-[42px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[13px] cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>الخريطة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onWithdrawBid(bid.id)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] hover:bg-light-error-container/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>سحب العرض</span>
                      </button>
                    </>
                  )}

                  {bid.status === 'accepted' && (
                    <div className="w-full flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-[12px] font-body">
                        <span className="inline-flex items-center gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          <Percent className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                          <span>رسوم الخدمة ({feePercent}%): {formatCurrencyEGP(Math.round((bid.offeredAmount * feePercent) / 100))}</span>
                        </span>
                        <span className="font-bold text-light-primary dark:text-dark-primary tabular-nums">
                          الصافي: {formatCurrencyEGP(bid.offeredAmount - Math.round((bid.offeredAmount * feePercent) / 100))}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingBid(bid);
                            setFeeMethod('wallet_deduction');
                            setFeeNote('');
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-success text-on-success font-body font-bold text-[13px] hover:opacity-95 transition-opacity cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>إنجاز العمل وتحصيل الرسوم</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTrackOnMap(bid.jobId)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[13px] cursor-pointer whitespace-nowrap"
                        >
                          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>تتبع على الخريطة</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {bid.status === 'completed' && (
                    <span className="font-body text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {bid.feeAmount !== undefined && bid.netAmount !== undefined
                        ? `تم التسليم · الصافي للمحفظة ${formatCurrencyEGP(bid.netAmount)} (رسوم المنصة: ${formatCurrencyEGP(bid.feeAmount)}).`
                        : `تم تسليم العمل وإضافة ${formatCurrencyEGP(bid.offeredAmount)} إلى المحفظة.`}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="flex flex-col items-center text-center gap-3 py-10 px-5 rounded-[16px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          <ClipboardList
            className="w-10 h-10 text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <p className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              لا توجد طلبات في هذا القسم حالياً
            </p>
            <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              تصفّح الفرص المتاحة وقدّم عرضك للبدء فوراً.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToJobs}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] cursor-pointer"
          >
            استعراض الفرص
          </button>
        </div>
      )}

      {/* Completion & Fee Collection Confirmation Modal */}
      {completingBid && (() => {
        const feeAmount = Math.round(
          (completingBid.offeredAmount * feePercent) / 100
        );
        const netAmount = completingBid.offeredAmount - feeAmount;
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="complete-fee-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
              onClick={() => setCompletingBid(null)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full sm:max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <h2
                    id="complete-fee-title"
                    className="font-headline font-bold text-[18px] text-light-on-surface dark:text-dark-on-surface"
                  >
                    تأكيد إنجاز العمل وتحصيل الرسوم
                  </h2>
                  <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {completingBid.jobTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCompletingBid(null)}
                  aria-label="إغلاق نافذة التأكيد"
                  className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-[14px] p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-2 font-body text-[14px]">
                <div className="flex items-center justify-between">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    إجمالي قيمة العمل
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatCurrencyEGP(completingBid.offeredAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-light-tertiary dark:text-dark-tertiary">
                  <span>رسوم المنصة ({feePercent}%)</span>
                  <span className="font-bold tabular-nums">
                    - {formatCurrencyEGP(feeAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-bold text-[16px]">
                  <span>صافي المستحق لمحفظتك</span>
                  <span className="tabular-nums">
                    {formatCurrencyEGP(netAmount)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                  طريقة تسوية رسوم المنصة
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {FEE_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFeeMethod(m.id)}
                      className={`py-2 px-3 min-h-[40px] rounded-[10px] font-body text-[12px] font-bold cursor-pointer ${
                        feeMethod === m.id
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-body font-bold text-[12px] text-light-on-surface dark:text-dark-on-surface">
                  رقم مرجع التحويل أو ملاحظة (اختياري)
                </span>
                <input
                  type="text"
                  maxLength={200}
                  value={feeNote}
                  onChange={(e) => setFeeNote(e.target.value)}
                  placeholder="مثال: تم التحويل من رقم 010XXXXXXXX"
                  className="px-3.5 py-2.5 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
                />
              </label>

              {(adminName || adminPhone || adminVodafoneCash) && (
                <div className="rounded-[12px] p-3 bg-light-secondary-container/40 dark:bg-dark-secondary-container/25 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5 font-body text-[12px]">
                  <span className="font-bold text-light-on-surface dark:text-dark-on-surface">
                    بيانات مدير المنصة لسداد الرسوم:
                  </span>
                  {adminName && (
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      الاسم: <strong className="text-light-on-surface dark:text-dark-on-surface">{adminName}</strong>
                    </span>
                  )}
                  {adminPhone && (
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      الهاتف:{' '}
                      <strong dir="ltr" className="text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {adminPhone}
                      </strong>
                    </span>
                  )}
                  {adminVodafoneCash && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        فودافون كاش:{' '}
                        <strong dir="ltr" className="text-light-primary dark:text-dark-primary tabular-nums">
                          {adminVodafoneCash}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyVf(adminVodafoneCash)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-bold text-[11px] cursor-pointer"
                      >
                        {copiedVf ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>نسخ الرقم</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                تُسجَّل الرسوم بحالة «مستحقة للتحصيل» وتُخصم من سجل المحفظة الداخلي، ثم يؤكد مدير المنصة الاستلام.
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCompleteBid(completingBid.id, feeMethod, feeNote.trim());
                    setCompletingBid(null);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[46px] rounded-[12px] bg-success text-on-success font-body font-bold text-[14px] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>تأكيد الإنجاز وتسجيل الرسوم</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompletingBid(null)}
                  className="px-4 py-3 min-h-[46px] rounded-[12px] border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
