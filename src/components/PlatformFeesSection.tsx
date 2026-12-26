import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Percent,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Save,
  Info,
  Copy,
  Check,
  Phone,
  Smartphone,
  User,
} from 'lucide-react';
import type {
  FeePaymentMethod,
  FeePaymentStatus,
  PlatformConfig,
  PlatformFeeRecord,
} from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';

interface PlatformFeesSectionProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  platformConfig: PlatformConfig;
  fees: PlatformFeeRecord[];
  onSignIn: () => void;
  onUpdateConfig: (next: PlatformConfig) => Promise<void>;
  onUpdateFeeNote: (
    feeId: string,
    paymentMethod: FeePaymentMethod,
    settledNote: string
  ) => Promise<void>;
  onAdminSettleFee: (
    feeId: string,
    status: FeePaymentStatus,
    note: string
  ) => Promise<void>;
}

const FEE_METHOD_LABELS: Record<FeePaymentMethod, string> = {
  wallet_deduction: 'خصم من المحفظة',
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي',
  cash: 'نقداً',
};

const FEE_STATUS_META: Record<
  FeePaymentStatus,
  { label: string; className: string }
> = {
  pending_settlement: {
    label: 'مستحقة للتحصيل',
    className:
      'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
  },
  paid: {
    label: 'تم التحصيل',
    className: 'bg-success text-on-success',
  },
  waived: {
    label: 'معفاة',
    className:
      'bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant',
  },
};

export function PlatformFeesSection({
  isSignedIn,
  isAdmin,
  platformConfig,
  fees,
  onSignIn,
  onUpdateConfig,
  onUpdateFeeNote,
  onAdminSettleFee,
}: PlatformFeesSectionProps) {
  const [configPercent, setConfigPercent] = useState(
    String(platformConfig.feePercent)
  );
  const [configInstructions, setConfigInstructions] = useState(
    platformConfig.paymentInstructions
  );
  const [configAdminName, setConfigAdminName] = useState(
    platformConfig.adminName ?? ''
  );
  const [configAdminPhone, setConfigAdminPhone] = useState(
    platformConfig.adminPhone ?? ''
  );
  const [configAdminVodafone, setConfigAdminVodafone] = useState(
    platformConfig.adminVodafoneCash ?? ''
  );
  const [configError, setConfigError] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [editingFeeId, setEditingFeeId] = useState<string | null>(null);
  const [editMethod, setEditMethod] =
    useState<FeePaymentMethod>('vodafone_cash');
  const [editNote, setEditNote] = useState('');
  const [savingFeeId, setSavingFeeId] = useState<string | null>(null);

  useEffect(() => {
    setConfigPercent(String(platformConfig.feePercent));
    setConfigInstructions(platformConfig.paymentInstructions);
    setConfigAdminName(platformConfig.adminName ?? '');
    setConfigAdminPhone(platformConfig.adminPhone ?? '');
    setConfigAdminVodafone(platformConfig.adminVodafoneCash ?? '');
  }, [
    platformConfig.feePercent,
    platformConfig.paymentInstructions,
    platformConfig.adminName,
    platformConfig.adminPhone,
    platformConfig.adminVodafoneCash,
  ]);

  const totals = useMemo(() => {
    let pending = 0;
    let paid = 0;
    fees.forEach((f) => {
      if (f.paymentStatus === 'pending_settlement') pending += f.feeAmount;
      if (f.paymentStatus === 'paid') paid += f.feeAmount;
    });
    return { pending, paid };
  }, [fees]);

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
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const hasAdminContact = Boolean(
    platformConfig.adminName?.trim() ||
      platformConfig.adminPhone?.trim() ||
      platformConfig.adminVodafoneCash?.trim()
  );

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setConfigError('');
    const num = Number(configPercent);
    if (!Number.isFinite(num) || num < 0 || num > 30) {
      setConfigError('نسبة العمولة يجب أن تكون بين 0% و 30%.');
      return;
    }
    const cleanVodafone = configAdminVodafone.trim().replace(/\s+/g, '');
    if (cleanVodafone && !/^01[0125][0-9]{8}$/.test(cleanVodafone)) {
      setConfigError('رقم فودافون كاش يجب أن يكون 11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015.');
      return;
    }
    setSavingConfig(true);
    try {
      await onUpdateConfig({
        feePercent: Math.round(num * 10) / 10,
        paymentInstructions: configInstructions.trim().slice(0, 300),
        adminName: configAdminName.trim().slice(0, 100),
        adminPhone: configAdminPhone.trim().slice(0, 20),
        adminVodafoneCash: cleanVodafone.slice(0, 15),
      });
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <section
      aria-label="رسوم المنصة عند إتمام العمل"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <h2 className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              رسوم الخدمة عند إتمام العمل ({platformConfig.feePercent}%)
            </h2>
            <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {isAdmin
                ? 'عرض المدير: متابعة وتحصيل الرسوم من جميع الحرفيين'
                : 'تُحتسب تلقائياً عند تأكيد إنجاز أي عمل'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[12px] font-body">
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 font-bold tabular-nums">
            مستحقة: {formatCurrencyEGP(totals.pending)}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-bold tabular-nums">
            محصّلة: {formatCurrencyEGP(totals.paid)}
          </span>
        </div>
      </div>

      {/* Transparency note */}
      <div className="flex items-start gap-2 rounded-[12px] p-3 bg-light-surface-container-low dark:bg-dark-surface-container-low text-[12px] font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-light-primary dark:text-dark-primary" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <span>
            {platformConfig.paymentInstructions ||
              'يتم تسجيل الرسوم تلقائياً عند إتمام العمل، ويؤكد المدير تحصيلها بعد استلام المبلغ عبر فودافون كاش أو إنستا باي أو نقداً.'}
          </span>
          <span className="opacity-85">
            ملاحظة: هذا سجل تسوية داخلي للمتابعة ولا يخصم تلقائياً من حساب بنكي أو محفظة خارجية.
          </span>
        </div>
      </div>

      {/* Admin Contact & Fee Collection Card (visible to all signed-in craftsmen) */}
      {isSignedIn && hasAdminContact && (
        <div className="rounded-[14px] p-3.5 bg-light-secondary-container/35 dark:bg-dark-secondary-container/25 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
            <ShieldCheck
              className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0"
              aria-hidden="true"
            />
            <span>بيانات مدير المنصة للتواصل وسداد الرسوم</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {platformConfig.adminName && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
                <User
                  className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0"
                  aria-hidden="true"
                />
                <div className="flex flex-col min-w-0">
                  <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    الاسم
                  </span>
                  <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface truncate">
                    {platformConfig.adminName}
                  </span>
                </div>
              </div>
            )}

            {platformConfig.adminPhone && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-2 min-w-0">
                  <Phone
                    className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      رقم الهاتف
                    </span>
                    <span
                      dir="ltr"
                      className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface tabular-nums text-right truncate"
                    >
                      {platformConfig.adminPhone}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy('phone', platformConfig.adminPhone ?? '')}
                  aria-label="نسخ رقم الهاتف"
                  className="p-1.5 rounded-[8px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary cursor-pointer shrink-0"
                >
                  {copiedKey === 'phone' ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}

            {platformConfig.adminVodafoneCash && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="flex items-center gap-2 min-w-0">
                  <Smartphone
                    className="w-4 h-4 text-light-tertiary dark:text-dark-tertiary shrink-0"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      فودافون كاش
                    </span>
                    <span
                      dir="ltr"
                      className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface tabular-nums text-right truncate"
                    >
                      {platformConfig.adminVodafoneCash}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy('vf', platformConfig.adminVodafoneCash ?? '')
                  }
                  aria-label="نسخ رقم فودافون كاش"
                  className="p-1.5 rounded-[8px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary cursor-pointer shrink-0"
                >
                  {copiedKey === 'vf' ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Commission & Contact Config Form */}
      {isAdmin && (
        <form
          onSubmit={handleSaveConfig}
          className="rounded-[14px] p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-3"
        >
          <div className="flex items-center gap-1.5 font-body font-bold text-[13px] text-light-primary dark:text-dark-primary">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>بيانات مدير المنصة ونسبة الرسوم (خاص بالمدير)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                الاسم
              </span>
              <input
                type="text"
                maxLength={100}
                value={configAdminName}
                onChange={(e) => setConfigAdminName(e.target.value)}
                placeholder="مثال: علي نصر"
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-body focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                رقم الهاتف
              </span>
              <input
                type="tel"
                dir="ltr"
                inputMode="tel"
                maxLength={20}
                value={configAdminPhone}
                onChange={(e) => setConfigAdminPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-body tabular-nums text-right focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                رقم فودافون كاش
              </span>
              <input
                type="tel"
                dir="ltr"
                inputMode="tel"
                maxLength={15}
                value={configAdminVodafone}
                onChange={(e) => {
                  setConfigAdminVodafone(e.target.value);
                  setConfigError('');
                }}
                placeholder="010XXXXXXXX"
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-body tabular-nums text-right focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                نسبة العمولة (0–30%)
              </span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={configPercent}
                onChange={(e) => {
                  setConfigPercent(e.target.value);
                  setConfigError('');
                }}
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[14px] font-body tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                تعليمات السداد التي تظهر للحرفيين
              </span>
              <input
                type="text"
                maxLength={300}
                value={configInstructions}
                onChange={(e) => setConfigInstructions(e.target.value)}
                placeholder="مثال: تحويل الرسوم إلى فودافون كاش مع كتابة رقم المرجع"
                className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-body focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>
          </div>

          {configError && (
            <p className="font-body text-[12px] text-light-error dark:text-dark-error">
              {configError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingConfig}
            className="self-start inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[12px] disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savingConfig ? 'جاري الحفظ...' : 'حفظ بيانات المدير والرسوم'}</span>
          </button>
        </form>
      )}

      {/* Fee Ledger Records */}
      {!isSignedIn ? (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-[12px] bg-light-secondary-container/40 dark:bg-dark-secondary-container/30 border border-light-outline-variant dark:border-dark-outline-variant">
          <p className="font-body text-[13px] text-light-on-surface dark:text-dark-on-surface text-center sm:text-right">
            سجّل الدخول بحساب Google لمزامنة سجل رسوم الأعمال المكتملة وحالة تحصيلها سحابياً.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="shrink-0 px-4 py-2 min-h-[40px] rounded-[10px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[13px] cursor-pointer whitespace-nowrap"
          >
            تسجيل الدخول
          </button>
        </div>
      ) : fees.length === 0 ? (
        <p className="font-body text-[13px] text-center py-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
          لا توجد رسوم مسجّلة حتى الآن. ستظهر هنا تلقائياً عند تأكيد إنجاز أي عمل.
        </p>
      ) : (
        <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
          {fees.map((fee) => {
            const meta = FEE_STATUS_META[fee.paymentStatus];
            const isEditing = editingFeeId === fee.id;
            const busy = savingFeeId === fee.id;
            return (
              <div key={fee.id} className="py-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-body font-bold text-[11px] ${meta.className}`}
                      >
                        {fee.paymentStatus === 'paid' ? (
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{meta.label}</span>
                      </span>
                      <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {FEE_METHOD_LABELS[fee.paymentMethod]}
                      </span>
                      {isAdmin && (
                        <span className="font-body text-[11px] font-bold text-light-primary dark:text-dark-primary">
                          · {fee.craftsmanName}
                        </span>
                      )}
                    </div>
                    <span className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface truncate">
                      {fee.jobTitle}
                    </span>
                    <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      إجمالي العمل: {formatCurrencyEGP(fee.grossAmount)} · النسبة:{' '}
                      {fee.feePercent}% · صافي الحرفي:{' '}
                      {formatCurrencyEGP(fee.netAmount)}
                    </span>
                    {fee.settledNote && (
                      <span className="font-body text-[12px] text-light-on-surface dark:text-dark-on-surface bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[8px] px-2.5 py-1 self-start">
                        مرجع: {fee.settledNote}
                      </span>
                    )}
                  </div>

                  <span className="font-title font-bold text-[15px] text-light-tertiary dark:text-dark-tertiary tabular-nums whitespace-nowrap shrink-0">
                    {formatCurrencyEGP(fee.feeAmount)}
                  </span>
                </div>

                {/* Actions */}
                {fee.paymentStatus === 'pending_settlement' && !isEditing && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFeeId(fee.id);
                        setEditMethod(fee.paymentMethod);
                        setEditNote(fee.settledNote);
                      }}
                      className="px-3 py-1.5 min-h-[34px] rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[12px] font-bold cursor-pointer"
                    >
                      إضافة مرجع السداد
                    </button>
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setSavingFeeId(fee.id);
                            try {
                              await onAdminSettleFee(
                                fee.id,
                                'paid',
                                fee.settledNote || 'تم تأكيد التحصيل من المدير'
                              );
                            } finally {
                              setSavingFeeId(null);
                            }
                          }}
                          className="px-3 py-1.5 min-h-[34px] rounded-[10px] bg-success text-on-success font-body text-[12px] font-bold disabled:opacity-60 cursor-pointer"
                        >
                          تأكيد التحصيل
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setSavingFeeId(fee.id);
                            try {
                              await onAdminSettleFee(
                                fee.id,
                                'waived',
                                fee.settledNote || 'إعفاء من المدير'
                              );
                            } finally {
                              setSavingFeeId(null);
                            }
                          }}
                          className="px-3 py-1.5 min-h-[34px] rounded-[10px] bg-light-surface-variant dark:bg-dark-surface-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-body text-[12px] font-bold disabled:opacity-60 cursor-pointer"
                        >
                          إعفاء
                        </button>
                      </>
                    )}
                  </div>
                )}

                {isEditing && (
                  <div className="rounded-[12px] p-3 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(Object.keys(FEE_METHOD_LABELS) as FeePaymentMethod[]).map(
                        (m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setEditMethod(m)}
                            className={`py-1.5 px-2 rounded-[8px] font-body text-[11px] font-bold cursor-pointer ${
                              editMethod === m
                                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                                : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {FEE_METHOD_LABELS[m]}
                          </button>
                        )
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="رقم عملية التحويل أو ملاحظة التسوية..."
                      className="px-3 py-2 rounded-[10px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-body text-[12px]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setSavingFeeId(fee.id);
                          try {
                            await onUpdateFeeNote(
                              fee.id,
                              editMethod,
                              editNote.trim()
                            );
                            setEditingFeeId(null);
                          } finally {
                            setSavingFeeId(null);
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-[8px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-[12px] font-bold cursor-pointer"
                      >
                        حفظ المرجع
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFeeId(null)}
                        className="px-3 py-1.5 rounded-[8px] border border-light-outline-variant dark:border-dark-outline-variant font-body text-[12px] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
