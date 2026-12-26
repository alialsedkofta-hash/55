import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Phone, ShieldCheck, Save } from 'lucide-react';
import type { SubscriptionRecord } from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';
import {
  CYCLE_LABELS,
  PLAN_LABELS,
  STATUS_META,
  SUB_PAYMENT_LABELS,
  getDaysRemaining,
} from '../utils/subscription';

interface MySubscriptionCardProps {
  subscription: SubscriptionRecord | null;
  phone: string;
  onSavePhone: (phone: string) => Promise<void>;
}

export function MySubscriptionCard({
  subscription,
  phone,
  onSavePhone,
}: MySubscriptionCardProps) {
  const [draftPhone, setDraftPhone] = useState(phone);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    setDraftPhone(phone);
  }, [phone]);

  const statusMeta = subscription
    ? STATUS_META[subscription.status]
    : STATUS_META.trial;
  const remaining = subscription
    ? getDaysRemaining(subscription.endDate)
    : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    try {
      await onSavePhone(draftPhone.trim().slice(0, 20));
      setSavedOk(true);
      window.setTimeout(() => setSavedOk(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="تفاصيل اشتراكي ورقم التواصل"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-[11px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <h2 className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              تفاصيل اشتراكي
            </h2>
            <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {subscription
                ? `${PLAN_LABELS[subscription.plan]} · ${CYCLE_LABELS[subscription.billingCycle]}`
                : 'بالعمولة فقط (حساب تجريبي افتراضي)'}
            </span>
          </div>
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-body font-bold text-[11px] ${statusMeta.className}`}
        >
          {statusMeta.label}
        </span>
      </div>

      {subscription && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[12px] font-body">
          <div className="rounded-[10px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-0.5">
            <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              قيمة الاشتراك
            </span>
            <span className="font-bold tabular-nums">
              {formatCurrencyEGP(subscription.priceEgp)}
            </span>
          </div>
          <div className="rounded-[10px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-0.5">
            <span className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              طريقة السداد
            </span>
            <span className="font-bold">
              {SUB_PAYMENT_LABELS[subscription.paymentMethod]}
            </span>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-[10px] p-2.5 bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <Calendar className="w-3 h-3" aria-hidden="true" />
              تاريخ الانتهاء
            </span>
            <span className="font-bold tabular-nums">
              {subscription.endDate || 'مفتوح'}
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
        </div>
      )}

      {subscription?.notes && (
        <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[10px] px-3 py-2">
          ملاحظة الإدارة: {subscription.notes}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-end gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant"
      >
        <label className="flex-1 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1 font-body font-bold text-[12px] text-light-on-surface dark:text-dark-on-surface">
            <Phone className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
            رقم الهاتف للتواصل (يظهر لمدير المنصة)
          </span>
          <input
            type="tel"
            dir="ltr"
            inputMode="tel"
            maxLength={20}
            value={draftPhone}
            onChange={(e) => setDraftPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="px-3.5 py-2 rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] tabular-nums text-right"
          />
        </label>
        <button
          type="submit"
          disabled={saving}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[13px] disabled:opacity-60 cursor-pointer"
        >
          {savedOk ? (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>تم الحفظ</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الهاتف'}</span>
            </>
          )}
        </button>
      </form>
    </section>
  );
}
