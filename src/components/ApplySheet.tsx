import { useState, useEffect, useRef, type FormEvent, type PointerEvent } from 'react';
import {
  X,
  Navigation,
  Clock,
  Send,
  Star,
  ShieldCheck,
  Zap,
  Calendar,
  Package,
  Trash2,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import type { BidRequest, Job, TradeInfo } from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';

export type SheetTab = 'details' | 'bid';

interface ApplySheetProps {
  job: Job | null;
  trades: TradeInfo[];
  initialTab?: SheetTab;
  existingBid?: BidRequest;
  onClose: () => void;
  onSubmitBid: (payload: {
    job: Job;
    offeredAmount: number;
    estimatedStart: string;
    note: string;
  }) => void;
  onWithdrawBid: (bidId: string) => void;
  onTrackOnMap?: (job: Job) => void;
}

const START_OPTIONS = [
  'اليوم فوراً',
  'غداً صباحاً',
  'خلال يومين',
  'بداية الأسبوع القادم',
];

const QUICK_NOTES = [
  'معي كامل العدة وجاهز للتنفيذ',
  'متاح للمعاينة في الموعد المحدد',
  'خبرة عملية مع ضمان جودة الشغل',
];

export function ApplySheet({
  job,
  trades,
  initialTab = 'bid',
  existingBid,
  onClose,
  onSubmitBid,
  onWithdrawBid,
  onTrackOnMap,
}: ApplySheetProps) {
  const [activeTab, setActiveTab] = useState<SheetTab>(initialTab);
  const [amount, setAmount] = useState('');
  const [startOption, setStartOption] = useState(START_OPTIONS[1]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [dragY, setDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (job) {
      setActiveTab(initialTab);
      setAmount(
        existingBid
          ? String(existingBid.offeredAmount)
          : job.price !== null
          ? String(job.price)
          : '800'
      );
      setStartOption(
        existingBid?.estimatedStart ??
          (job.urgent ? START_OPTIONS[0] : START_OPTIONS[1])
      );
      setNote(existingBid?.note ?? '');
      setError('');
      setDragY(0);
    }
  }, [job, initialTab, existingBid]);

  useEffect(() => {
    if (!job) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [job, onClose]);

  if (!job) return null;

  const tradeLabel = trades.find((t) => t.id === job.trade)?.label ?? job.trade;

  const basePrice = job.price ?? 800;
  const presetBids = [
    {
      label: 'أقل 10%',
      value: Math.max(100, Math.round((basePrice * 0.9) / 50) * 50),
    },
    {
      label: job.price !== null ? 'نفس الميزانية' : 'تقديري 800',
      value: basePrice,
    },
    {
      label: 'أعلى 10%',
      value: Math.round((basePrice * 1.1) / 50) * 50,
    },
  ];

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current === null) return;
    const delta = e.clientY - dragStartRef.current;
    setDragY(delta > 0 ? delta : 0);
  };

  const handlePointerUp = () => {
    if (dragStartRef.current === null) return;
    if (dragY > 110) {
      onClose();
    } else {
      setDragY(0);
    }
    dragStartRef.current = null;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(amount);
    if (!parsed || parsed < 100) {
      setError('يرجى إدخال قيمة عرض صحيحة (100 ج.م على الأقل)');
      return;
    }
    onSubmitBid({
      job,
      offeredAmount: Math.round(parsed),
      estimatedStart: startOption,
      note:
        note.trim() ||
        'جاهز للمعاينة والتنفيذ مع توفير العدة الكاملة وضمان جودة الشغل.',
    });
  };

  const appendQuickNote = (snippet: string) => {
    setNote((prev) => {
      if (prev.includes(snippet)) return prev;
      return prev.trim() ? `${prev.trim()} · ${snippet}` : snippet;
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        style={
          dragY > 0
            ? { transform: `translateY(${dragY}px)`, transition: 'none' }
            : undefined
        }
        className="relative z-10 w-full sm:max-w-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Drag Handle Header */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="px-5 pt-3 pb-3 border-b border-light-outline-variant/70 dark:border-dark-outline-variant touch-none sm:touch-auto select-none"
        >
          <div
            aria-hidden="true"
            className="sm:hidden w-10 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mb-3 cursor-grab"
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body text-[11px] font-medium">
                  {tradeLabel}
                </span>
                {job.urgent && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-tertiary dark:bg-dark-tertiary-container text-light-on-tertiary dark:text-dark-on-tertiary-container font-body text-[11px] font-medium">
                    <Zap className="w-3 h-3 fill-current" aria-hidden="true" />
                    <span>عاجل</span>
                  </span>
                )}
                {job.verifiedClient && (
                  <span className="inline-flex items-center gap-1 font-body text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <ShieldCheck className="w-3 h-3 text-light-primary dark:text-dark-primary" aria-hidden="true" />
                    <span>عميل موثق</span>
                  </span>
                )}
              </div>

              <h2
                id="apply-sheet-title"
                className="font-headline font-bold text-[18px] leading-snug text-light-on-surface dark:text-dark-on-surface"
              >
                {job.title}
              </h2>

              <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    {job.district} · {job.distanceKm} كم
                  </span>
                </span>
                <span className="font-body font-bold text-light-primary dark:text-dark-primary tabular-nums">
                  {job.price !== null
                    ? formatCurrencyEGP(job.price)
                    : 'السعر بعد المعاينة'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق ورقة العمل السفلية"
              className="w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface flex items-center justify-center shrink-0 hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Segmented Tabs */}
          <div
            role="tablist"
            aria-label="أقسام ورقة الفرصة"
            className="grid grid-cols-2 gap-1 p-1 mt-3 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              onClick={() => setActiveTab('details')}
              className={`py-2 min-h-[38px] rounded-[9px] font-body text-[13px] font-bold transition-colors cursor-pointer ${
                activeTab === 'details'
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              تفاصيل الفرصة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bid'}
              onClick={() => setActiveTab('bid')}
              className={`py-2 min-h-[38px] rounded-[9px] font-body text-[13px] font-bold transition-colors cursor-pointer ${
                activeTab === 'bid'
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-xs'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {existingBid ? 'حالة عرضك' : 'تقديم العرض'}
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
          {activeTab === 'details' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <h3 className="font-title font-semibold text-[14px] text-light-on-surface dark:text-dark-on-surface">
                  وصف العمل المطلوب
                </h3>
                <p className="font-body text-[14px] leading-[24px] text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[12px] p-3.5">
                  {job.description}
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] font-body">
                <div className="flex flex-col gap-1 p-3 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    صاحب الطلب
                  </dt>
                  <dd className="font-bold text-light-on-surface dark:text-dark-on-surface flex items-center justify-between gap-2">
                    <span>{job.clientName}</span>
                    <span className="inline-flex items-center gap-0.5 text-warning tabular-nums text-[12px]">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      {job.clientRating.toFixed(1)}
                    </span>
                  </dd>
                </div>

                <div className="flex flex-col gap-1 p-3 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>النظام والمدة</span>
                  </dt>
                  <dd className="font-bold text-light-on-surface dark:text-dark-on-surface">
                    {job.workType === 'contract' ? 'مقاولة' : 'يومية'} ·{' '}
                    {job.estimatedDays}{' '}
                    {job.estimatedDays === 1 ? 'يوم' : 'أيام'} ({job.postedAgo})
                  </dd>
                </div>

                <div className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <Calendar
                    className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-[12px]">
                      موعد المعاينة والتنفيذ
                    </dt>
                    <dd className="font-medium text-light-on-surface dark:text-dark-on-surface">
                      {job.inspectionNote}
                    </dd>
                  </div>
                </div>

                <div className="sm:col-span-2 flex items-start gap-2.5 p-3 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low">
                  <Package
                    className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-[12px]">
                      حالة الخامات والمواد
                    </dt>
                    <dd className="font-medium text-light-on-surface dark:text-dark-on-surface">
                      {job.materialsNote}
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="pt-1 flex items-center gap-2">
                {existingBid ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('bid')}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-bold text-[15px] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      عرضك مُرسل ({formatCurrencyEGP(existingBid.offeredAmount)})
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('bid')}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[15px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>قدّم عرضك على هذه الفرصة</span>
                  </button>
                )}
                {onTrackOnMap && (
                  <button
                    type="button"
                    onClick={() => {
                      onTrackOnMap(job);
                      onClose();
                    }}
                    aria-label="عرض على الخريطة"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 min-h-[48px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>الخريطة</span>
                  </button>
                )}
              </div>
            </>
          ) : existingBid ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3 p-4 rounded-[16px] bg-light-secondary-container/70 dark:bg-dark-secondary-container/60 border border-light-outline-variant dark:border-dark-outline-variant">
                <CheckCircle2
                  className="w-6 h-6 text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <span className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
                    تم إرسال عرضك بنجاح
                  </span>
                  <span className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    قيمة العرض:{' '}
                    <strong className="tabular-nums text-light-on-surface dark:text-dark-on-surface">
                      {formatCurrencyEGP(existingBid.offeredAmount)}
                    </strong>{' '}
                    · موعد البدء: {existingBid.estimatedStart}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-1">
                <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  ملاحظتك المرسلة للعميل:
                </span>
                <p className="font-body text-[14px] text-light-on-surface dark:text-dark-on-surface">
                  {existingBid.note}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onWithdrawBid(existingBid.id);
                    onClose();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[14px] hover:bg-light-error-container/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>سحب العرض</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] cursor-pointer"
                >
                  حسناً
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="bid-amount-input"
                  className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface"
                >
                  قيمة عرضك (ج.م)
                </label>
                <input
                  id="bid-amount-input"
                  type="number"
                  inputMode="numeric"
                  min={100}
                  step={50}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setError('');
                  }}
                  placeholder="مثال: 3200"
                  className="w-full px-4 py-3 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[16px] tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
                />

                {/* Quick Bid Presets */}
                <div className="grid grid-cols-3 gap-2">
                  {presetBids.map((preset) => {
                    const selected = Number(amount) === preset.value;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setAmount(String(preset.value));
                          setError('');
                        }}
                        className={`py-2 px-2 rounded-[10px] font-body text-[12px] transition-colors cursor-pointer flex flex-col items-center gap-0.5 ${
                          selected
                            ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-primary dark:border-dark-primary font-bold'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                        }`}
                      >
                        <span>{preset.label}</span>
                        <span className="tabular-nums font-bold">
                          {preset.value.toLocaleString('en-US')}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <span className="font-body text-[12px] text-light-error dark:text-dark-error">
                    {error}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface">
                  موعد البدء المقترح
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {START_OPTIONS.map((opt) => {
                    const selected = startOption === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStartOption(opt)}
                        aria-pressed={selected}
                        className={`py-2.5 px-3 min-h-[42px] rounded-[12px] font-body text-[13px] font-medium transition-colors duration-150 cursor-pointer ${
                          selected
                            ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-primary dark:border-dark-primary font-bold'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="bid-note-input"
                  className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface"
                >
                  رسالة قصيرة للعميل (اختياري)
                </label>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {QUICK_NOTES.map((snippet) => (
                    <button
                      key={snippet}
                      type="button"
                      onClick={() => appendQuickNote(snippet)}
                      className="shrink-0 px-2.5 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant font-body text-[12px] hover:border-light-primary dark:hover:border-dark-primary hover:text-light-primary dark:hover:text-dark-primary transition-colors cursor-pointer whitespace-nowrap"
                    >
                      + {snippet}
                    </button>
                  ))}
                </div>
                <textarea
                  id="bid-note-input"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="مثال: خبرة 10 سنوات في التأسيس، جاهز للمعاينة بالعدة الكاملة..."
                  className="w-full px-4 py-3 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[15px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors duration-150 cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>إرسال العرض الآن</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-3 min-h-[48px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[14px] hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
