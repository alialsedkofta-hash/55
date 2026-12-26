import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Navigation,
  Trash2,
  ClipboardList,
  MapPin,
} from 'lucide-react';
import type { BidRequest, BidStatus, TradeInfo } from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';

interface RequestsViewProps {
  bids: BidRequest[];
  trades: TradeInfo[];
  onOpenBidSheet: (bid: BidRequest) => void;
  onWithdrawBid: (bidId: string) => void;
  onAcceptBid: (bidId: string) => void;
  onCompleteBid: (bidId: string) => void;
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

export function RequestsView({
  bids,
  trades,
  onOpenBidSheet,
  onWithdrawBid,
  onAcceptBid,
  onCompleteBid,
  onTrackOnMap,
  onGoToJobs,
}: RequestsViewProps) {
  const [filter, setFilter] = useState<'all' | BidStatus>('all');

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
                    <>
                      <button
                        type="button"
                        onClick={() => onCompleteBid(bid.id)}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-success text-on-success font-body font-bold text-[13px] hover:opacity-95 transition-opacity cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>تم الإنجاز والتحويل للمحفظة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrackOnMap(bid.jobId)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[13px] cursor-pointer whitespace-nowrap"
                      >
                        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>تتبع على الخريطة</span>
                      </button>
                    </>
                  )}

                  {bid.status === 'completed' && (
                    <span className="font-body text-[13px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      تم تسليم العمل وإضافة {formatCurrencyEGP(bid.offeredAmount)} إلى المحفظة.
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
    </div>
  );
}
