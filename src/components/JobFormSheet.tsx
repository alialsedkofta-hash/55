import { useState, useEffect, type FormEvent } from 'react';
import { X, CheckCircle2, Trash2 } from 'lucide-react';
import type { Job, TradeInfo } from '../types/hirfa';

interface JobFormSheetProps {
  open: boolean;
  editingJob: Job | null;
  trades: TradeInfo[];
  onClose: () => void;
  onSave: (job: Job, isNew: boolean) => void;
  onDelete: (jobId: string) => void;
}

export function JobFormSheet({
  open,
  editingJob,
  trades,
  onClose,
  onSave,
  onDelete,
}: JobFormSheetProps) {
  const [title, setTitle] = useState('');
  const [trade, setTrade] = useState(trades[0]?.id ?? 'plumbing');
  const [district, setDistrict] = useState('المعادي');
  const [distanceKm, setDistanceKm] = useState('5');
  const [price, setPrice] = useState('');
  const [workType, setWorkType] = useState<'daily' | 'contract'>('contract');
  const [estimatedDays, setEstimatedDays] = useState('1');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [inspectionNote, setInspectionNote] = useState('');
  const [materialsNote, setMaterialsNote] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [verifiedClient, setVerifiedClient] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    setError('');
    if (editingJob) {
      setTitle(editingJob.title);
      setTrade(editingJob.trade);
      setDistrict(editingJob.district);
      setDistanceKm(String(editingJob.distanceKm));
      setPrice(editingJob.price !== null ? String(editingJob.price) : '');
      setWorkType(editingJob.workType);
      setEstimatedDays(String(editingJob.estimatedDays));
      setClientName(editingJob.clientName);
      setDescription(editingJob.description);
      setInspectionNote(editingJob.inspectionNote);
      setMaterialsNote(editingJob.materialsNote);
      setUrgent(Boolean(editingJob.urgent));
      setVerifiedClient(Boolean(editingJob.verifiedClient));
    } else {
      setTitle('');
      setTrade(trades[0]?.id ?? 'plumbing');
      setDistrict('المعادي');
      setDistanceKm('4');
      setPrice('');
      setWorkType('contract');
      setEstimatedDays('1');
      setClientName('');
      setDescription('');
      setInspectionNote('المعاينة متاحة خلال اليوم');
      setMaterialsNote('بالاتفاق بعد المعاينة');
      setUrgent(false);
      setVerifiedClient(false);
    }
  }, [open, editingJob, trades]);

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('يرجى إدخال عنوان الوظيفة');
      return;
    }
    if (!district.trim()) {
      setError('يرجى إدخال اسم المنطقة');
      return;
    }
    const parsedPrice = price.trim() === '' ? null : Math.max(0, Number(price));
    if (parsedPrice !== null && Number.isNaN(parsedPrice)) {
      setError('يرجى إدخال سعر صحيح أو تركه فارغاً');
      return;
    }
    const parsedDistance = Math.max(0.5, Number(distanceKm) || 1);
    const parsedDays = Math.max(1, Math.round(Number(estimatedDays) || 1));
    const tradeLabel = trades.find((t) => t.id === trade)?.label ?? trade;

    const job: Job = {
      id: editingJob ? editingJob.id : `job-custom-${Date.now()}`,
      trade,
      title: title.trim(),
      price: parsedPrice !== null ? Math.round(parsedPrice) : null,
      workType,
      district: district.trim(),
      distanceKm: Number(parsedDistance.toFixed(1)),
      postedAgo: editingJob ? editingJob.postedAgo : 'الآن',
      urgent,
      verifiedClient,
      contractBadge: workType === 'contract' && !urgent && !verifiedClient,
      description:
        description.trim() || 'تفاصيل العمل الكاملة تُراجع مع العميل عند المعاينة.',
      clientName: clientName.trim() || 'عميل مباشر',
      clientRating: editingJob ? editingJob.clientRating : 5.0,
      inspectionNote: inspectionNote.trim() || 'المعاينة بالتنسيق مع العميل',
      materialsNote: materialsNote.trim() || 'حسب الاتفاق',
      estimatedDays: parsedDays,
      searchKeywords: `${title} ${tradeLabel} ${district} ${description}`.toLowerCase(),
    };

    onSave(job, !editingJob);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 pt-3 pb-3 border-b border-light-outline-variant/70 dark:border-dark-outline-variant flex items-center justify-between gap-2">
          <h2
            id="job-form-title"
            className="font-headline font-bold text-[18px] text-light-on-surface dark:text-dark-on-surface"
          >
            {editingJob ? 'تعديل الوظيفة' : 'إضافة وظيفة جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الوظيفة"
            className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 overflow-y-auto flex-1 flex flex-col gap-3.5"
        >
          <label className="flex flex-col gap-1">
            <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
              عنوان الوظيفة *
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError('');
              }}
              placeholder="مثال: تركيب سخان كهربائي وصيانة خلاط"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                المهنة / التخصص
              </span>
              <select
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              >
                {trades.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                السعر التقديري (ج.م)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="اتركه فارغاً لـ (بعد المعاينة)"
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                المنطقة *
              </span>
              <input
                type="text"
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setError('');
                }}
                placeholder="مثال: مدينة نصر"
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                المسافة (كم)
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0.5}
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                نظام العمل
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setWorkType('daily')}
                  className={`py-2 rounded-[10px] font-body text-[13px] font-bold cursor-pointer ${
                    workType === 'daily'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  يومية
                </button>
                <button
                  type="button"
                  onClick={() => setWorkType('contract')}
                  className={`py-2 rounded-[10px] font-body text-[13px] font-bold cursor-pointer ${
                    workType === 'contract'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  مقاولة
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                المدة (أيام)
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={estimatedDays}
                onChange={(e) => setEstimatedDays(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
              اسم العميل
            </span>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="مثال: م. محمد حسن"
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
              وصف العمل
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب تفاصيل الشغل المطلوب..."
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] resize-none focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[12px] text-light-on-surface dark:text-dark-on-surface">
                ملاحظة المعاينة
              </span>
              <input
                type="text"
                value={inspectionNote}
                onChange={(e) => setInspectionNote(e.target.value)}
                className="w-full px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body font-bold text-[12px] text-light-on-surface dark:text-dark-on-surface">
                ملاحظة الخامات
              </span>
              <input
                type="text"
                value={materialsNote}
                onChange={(e) => setMaterialsNote(e.target.value)}
                className="w-full px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px]"
              />
            </label>
          </div>

          <div className="flex items-center gap-4 pt-1 flex-wrap">
            <label className="inline-flex items-center gap-2 font-body text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={urgent}
                onChange={(e) => setUrgent(e.target.checked)}
                className="w-4 h-4 accent-light-tertiary rounded"
              />
              <span>طلب عاجل اليوم</span>
            </label>
            <label className="inline-flex items-center gap-2 font-body text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedClient}
                onChange={(e) => setVerifiedClient(e.target.checked)}
                className="w-4 h-4 accent-light-primary rounded"
              />
              <span>عميل موثق</span>
            </label>
          </div>

          {error && (
            <p className="font-body text-[12px] text-light-error dark:text-dark-error">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[15px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{editingJob ? 'حفظ التعديلات' : 'إضافة الوظيفة'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 min-h-[48px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[14px] cursor-pointer"
            >
              إلغاء
            </button>
          </div>

          {editingJob && (
            <div className="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-light-error dark:text-dark-error font-body font-bold text-[13px] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>حذف هذه الوظيفة</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <span className="font-body text-[12px] text-light-error dark:text-dark-error flex-1">
                    تأكيد حذف الوظيفة نهائياً؟
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingJob.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-[10px] bg-light-error text-light-on-error font-body font-bold text-[12px] cursor-pointer"
                  >
                    نعم، احذف
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low font-body font-bold text-[12px] cursor-pointer"
                  >
                    تراجع
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
