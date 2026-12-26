import { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  LocateFixed,
  SearchX,
  Bookmark,
  Plus,
} from 'lucide-react';
import type { AppSettings, BidRequest, Job, TradeId, TradeInfo } from '../types/hirfa';
import { TradeIcon } from './TradeIcon';
import { JobCard } from './JobCard';
import {
  formatJobsCount,
  toArabicDigits,
} from '../utils/format';

interface JobsViewProps {
  jobs: Job[];
  trades: TradeInfo[];
  bids: BidRequest[];
  savedJobIds: string[];
  settings: AppSettings;
  onOpenSettings: () => void;
  onAddJob: () => void;
  onEditJob: (job: Job) => void;
  onToggleSave: (jobId: string) => void;
  onShare: (job: Job) => void;
  onTrackOnMap: (job: Job) => void;
  onOpenApply: (job: Job) => void;
  onOpenDetailsSheet: (job: Job) => void;
}

type SortOption = 'urgent' | 'nearest' | 'highest' | 'newest';

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'urgent', label: 'العاجل أولاً' },
  { id: 'nearest', label: 'الأقرب' },
  { id: 'highest', label: 'الأعلى سعراً' },
  { id: 'newest', label: 'الأحدث' },
];

export function JobsView({
  jobs,
  trades,
  bids,
  savedJobIds,
  settings,
  onOpenSettings,
  onAddJob,
  onEditJob,
  onToggleSave,
  onShare,
  onTrackOnMap,
  onOpenApply,
  onOpenDetailsSheet,
}: JobsViewProps) {
  const [query, setQuery] = useState('');
  const [activeTrade, setActiveTrade] = useState<TradeId | 'all'>('all');
  const [onlyMatching, setOnlyMatching] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('urgent');

  const bidByJobId = useMemo(() => {
    const map = new Map<string, BidRequest>();
    bids.forEach((b) => {
      if (b.status !== 'rejected') {
        map.set(b.jobId, b);
      }
    });
    return map;
  }, [bids]);

  const checkMatchesSettings = (job: Job) => {
    const inRadius = job.distanceKm <= settings.radiusKm;
    const tradeMatch =
      settings.selectedTrades.length === 0 ||
      settings.selectedTrades.includes(job.trade);
    const workTypeMatch =
      settings.workType === 'all' || job.workType === settings.workType;
    const priceMatch =
      (!settings.pricedOnly || job.price !== null) &&
      (job.price === null || job.price >= settings.minDailyRate);
    return inRadius && tradeMatch && workTypeMatch && priceMatch;
  };

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = jobs.filter((job) => {
      const tradeFilterMatch =
        activeTrade === 'all' || job.trade === activeTrade;
      const textMatch =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.district.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        job.searchKeywords.toLowerCase().includes(q);
      const settingsFilterMatch = !onlyMatching || checkMatchesSettings(job);
      const savedMatch = !onlySaved || savedJobIds.includes(job.id);
      return tradeFilterMatch && textMatch && settingsFilterMatch && savedMatch;
    });

    const sorted = [...list];
    if (sortBy === 'urgent') {
      sorted.sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)));
    } else if (sortBy === 'nearest') {
      sorted.sort((a, b) => a.distanceKm - b.distanceKm);
    } else if (sortBy === 'highest') {
      sorted.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    }
    return sorted;
  }, [jobs, query, activeTrade, onlyMatching, onlySaved, savedJobIds, sortBy, settings]);

  const matchingCount = useMemo(
    () => jobs.filter(checkMatchesSettings).length,
    [jobs, settings]
  );

  const filterChips: { id: TradeId | 'all'; label: string }[] = [
    { id: 'all', label: 'كل المهن' },
    ...trades.map((t) => ({ id: t.id, label: t.shortLabel })),
  ];

  return (
    <div className="flex flex-col gap-4 lg:gap-5">
      {/* Search + Setup Banner row on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Search & Filter Row */}
        <section
          aria-label="البحث عن فرص عمل"
          className="lg:col-span-7 flex items-center gap-2"
        >
          <label className="relative flex items-center flex-1">
            <span className="sr-only">ابحث عن شغل أو منطقة</span>
            <Search
              className="w-[18px] h-[18px] absolute right-3.5 text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن شغل: سباكة، المعادي، تكييف..."
              className="w-full pr-11 pl-4 py-3 min-h-[46px] rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </label>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="إعدادات البحث والمهن"
            className="inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-150 cursor-pointer"
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </section>

        {/* Active Setup Banner */}
        <section
          aria-label="ملخص إعدادات البرنامج"
          className="lg:col-span-5 flex items-center justify-between gap-3 px-4 py-3 rounded-[16px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <LocateFixed
              className="w-[18px] h-[18px] text-light-primary dark:text-dark-primary shrink-0"
              aria-hidden="true"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-body font-medium text-[12px] text-light-on-surface dark:text-dark-on-surface truncate">
                نطاقك: {toArabicDigits(settings.radiusKm)} كم ·{' '}
                {toArabicDigits(settings.selectedTrades.length)}{' '}
                {settings.selectedTrades.length === 1 ? 'مهنة' : 'مهن'} مفعّلة
              </span>
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                الحد الأدنى لليومية: {settings.minDailyRate} ج.م
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-body font-bold text-[12px] text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            تعديل الإعداد
          </button>
        </section>
      </div>

      {/* Profession Filter Chips */}
      <section
        aria-label="تصفية حسب المهنة"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {filterChips.map((chip) => {
          const selected = activeTrade === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setActiveTrade(chip.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full font-body font-medium text-[13px] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                selected
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <TradeIcon
                trade={chip.id}
                className={`w-4 h-4 shrink-0 ${
                  selected
                    ? 'text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-primary dark:text-dark-primary'
                }`}
              />
              <span>{chip.label}</span>
            </button>
          );
        })}
      </section>

      {/* Feed Header & Sorting */}
      <div className="flex flex-col gap-2.5 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <h1 className="font-headline font-semibold text-[20px] leading-[28px] text-light-on-surface dark:text-dark-on-surface">
              فرص عمل قريبة منك
            </h1>
            <span className="font-body font-medium text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {formatJobsCount(filteredJobs.length)}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onAddJob}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[34px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-[12px] font-bold hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>إضافة وظيفة</span>
            </button>

            <button
              type="button"
              aria-pressed={onlySaved}
              onClick={() => setOnlySaved((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full font-body text-[12px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                onlySaved
                  ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${onlySaved ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span>المحفوظة</span>
              <span className="tabular-nums">({savedJobIds.length})</span>
            </button>

            <button
              type="button"
              aria-pressed={onlyMatching}
              onClick={() => setOnlyMatching((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full font-body text-[12px] font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                onlyMatching
                  ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-primary dark:border-dark-primary'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <span>مطابق لإعداداتي فقط</span>
              <span className="tabular-nums">({matchingCount})</span>
            </button>
          </div>
        </div>

        <div
          aria-label="ترتيب فرص العمل"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap shrink-0">
            ترتيب حسب:
          </span>
          {SORT_OPTIONS.map((option) => {
            const active = sortBy === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSortBy(option.id)}
                className={`shrink-0 px-3 py-1 min-h-[32px] rounded-full font-body text-[12px] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-bold'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Job Cards Grid (1 col mobile, 2 cols desktop) */}
      {filteredJobs.length > 0 ? (
        <section
          aria-label="قائمة فرص العمل"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
        >
          {filteredJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              tradeLabel={
                trades.find((t) => t.id === job.trade)?.shortLabel ?? job.trade
              }
              existingBid={bidByJobId.get(job.id)}
              matchesPreferences={checkMatchesSettings(job)}
              isSaved={savedJobIds.includes(job.id)}
              onToggleSave={onToggleSave}
              onShare={onShare}
              onEdit={onEditJob}
              onTrackOnMap={onTrackOnMap}
              onOpenApply={onOpenApply}
              onOpenDetailsSheet={onOpenDetailsSheet}
            />
          ))}
        </section>
      ) : (
        /* Empty State */
        <div className="flex flex-col items-center text-center gap-3 py-10 px-5 rounded-[16px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          <SearchX
            className="w-10 h-10 text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <p className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              لا توجد فرص مطابقة حالياً
            </p>
            <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              وسّع نطاق البحث أو فعّل مهن إضافية من إعدادات البرنامج
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-center pt-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] cursor-pointer"
            >
              فتح إعدادات البرنامج
            </button>
            {(query || activeTrade !== 'all' || onlyMatching || onlySaved) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveTrade('all');
                  setOnlyMatching(false);
                  setOnlySaved(false);
                }}
                className="inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[14px] cursor-pointer"
              >
                عرض كل الفرص
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
