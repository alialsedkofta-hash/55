import { useState } from 'react';
import {
  Zap,
  Navigation,
  Clock,
  Check,
  ShieldCheck,
  Star,
  ChevronDown,
  ChevronUp,
  Bookmark,
  Share2,
  Pencil,
  MapPin,
} from 'lucide-react';
import type { BidRequest, Job } from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';

interface JobCardProps {
  job: Job;
  tradeLabel: string;
  existingBid?: BidRequest;
  matchesPreferences: boolean;
  isSaved: boolean;
  onToggleSave: (jobId: string) => void;
  onShare: (job: Job) => void;
  onEdit: (job: Job) => void;
  onTrackOnMap: (job: Job) => void;
  onOpenApply: (job: Job) => void;
  onOpenDetailsSheet: (job: Job) => void;
}

export function JobCard({
  job,
  tradeLabel,
  existingBid,
  matchesPreferences,
  isSaved,
  onToggleSave,
  onShare,
  onEdit,
  onTrackOnMap,
  onOpenApply,
  onOpenDetailsSheet,
}: JobCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3 transition-colors duration-150">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-medium text-[12px]">
              {tradeLabel}
            </span>

            {job.urgent && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-tertiary dark:bg-dark-tertiary-container text-light-on-tertiary dark:text-dark-on-tertiary-container font-body font-medium text-[12px]">
                <Zap className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>عاجل اليوم</span>
              </span>
            )}

            {job.verifiedClient && !job.urgent && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-body font-medium text-[12px]">
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                <span>عميل موثق</span>
              </span>
            )}

            {job.contractBadge && !job.urgent && !job.verifiedClient && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-body font-medium text-[12px]">
                مقاولة
              </span>
            )}

            {!matchesPreferences && (
              <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                · خارج النطاق المحدد
              </span>
            )}
          </div>

          <h2 className="font-title font-semibold text-[18px] leading-[26px] text-light-on-surface dark:text-dark-on-surface text-balance">
            <button
              type="button"
              onClick={() => onOpenDetailsSheet(job)}
              className="text-right hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer focus:outline-none focus-visible:underline"
            >
              {job.title}
            </button>
          </h2>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className="font-title font-semibold text-[16px] leading-[24px] text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap">
            {job.price !== null ? formatCurrencyEGP(job.price) : 'بعد المعاينة'}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleSave(job.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ الفرصة'}
              className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => onShare(job)}
              aria-label="مشاركة الفرصة"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onTrackOnMap(job)}
              aria-label="عرض الموقع على الخريطة"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onEdit(job)}
              aria-label="تعديل الوظيفة"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span className="inline-flex items-center gap-1 font-body text-[14px]">
          <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            {job.district} · {job.distanceKm} كم
          </span>
        </span>
        <span className="inline-flex items-center gap-1 font-body text-[14px]">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{job.postedAgo}</span>
        </span>
      </div>

      {/* Expandable Details */}
      {expanded && (
        <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5 animate-fade-in">
          <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {job.description}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-[13px] font-body text-light-on-surface dark:text-dark-on-surface">
            <div className="flex items-center justify-between sm:justify-start gap-2 bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[10px] px-3 py-2">
              <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                العميل:
              </dt>
              <dd className="font-medium inline-flex items-center gap-1.5">
                <span>{job.clientName}</span>
                <span className="inline-flex items-center gap-0.5 text-warning tabular-nums text-[12px]">
                  <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                  {job.clientRating.toFixed(1)}
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between sm:justify-start gap-2 bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[10px] px-3 py-2">
              <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                النظام:
              </dt>
              <dd className="font-medium">
                {job.workType === 'contract' ? 'مقاولة' : 'يومية'} · مدة تقديرية{' '}
                {job.estimatedDays} {job.estimatedDays === 1 ? 'يوم' : 'أيام'}
              </dd>
            </div>

            <div className="sm:col-span-2 flex flex-col gap-0.5 bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[10px] px-3 py-2">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                ملاحظات المعاينة والخامات:
              </span>
              <span className="font-medium">
                {job.inspectionNote} — {job.materialsNote}
              </span>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => onOpenDetailsSheet(job)}
            className="self-start font-body font-bold text-[13px] text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
          >
            عرض ورقة العمل الكاملة ←
          </button>
        </div>
      )}

      <footer className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant mt-auto">
        {existingBid ? (
          <button
            type="button"
            onClick={() => onOpenApply(job)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[14px] hover:opacity-90 transition-opacity duration-150 cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              تم إرسال العرض ({formatCurrencyEGP(existingBid.offeredAmount)})
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenApply(job)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors duration-150 cursor-pointer whitespace-nowrap"
          >
            <span>قدّم عرضك</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 min-h-[44px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[14px] hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'إخفاء' : 'التفاصيل'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
        </button>
      </footer>
    </article>
  );
}
