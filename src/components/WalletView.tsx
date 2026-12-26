import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet as WalletIcon,
  X,
  CheckCircle2,
} from 'lucide-react';
import type {
  FeePaymentMethod,
  FeePaymentStatus,
  PayoutMethod,
  PlatformConfig,
  PlatformFeeRecord,
  WalletTransaction,
} from '../types/hirfa';
import { formatCurrencyEGP } from '../utils/format';
import { VodafoneCashCard } from './VodafoneCashCard';
import { PlatformFeesSection } from './PlatformFeesSection';

interface WalletViewProps {
  transactions: WalletTransaction[];
  vodafoneCashNumber: string;
  vodafoneCashEnabled: boolean;
  onSaveVodafoneCash: (number: string, enabled: boolean) => void;
  onWithdraw: (payload: {
    amount: number;
    method: PayoutMethod;
    accountRef: string;
  }) => void;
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

const PAYOUT_LABELS: Record<PayoutMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي',
  bank_transfer: 'تحويل بنكي',
};

export function WalletView({
  transactions,
  vodafoneCashNumber,
  vodafoneCashEnabled,
  onSaveVodafoneCash,
  onWithdraw,
  isSignedIn,
  isAdmin,
  platformConfig,
  fees,
  onSignIn,
  onUpdateConfig,
  onUpdateFeeNote,
  onAdminSettleFee,
}: WalletViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayoutMethod>('vodafone_cash');
  const [accountRef, setAccountRef] = useState('');
  const [error, setError] = useState('');

  const totals = useMemo(() => {
    let earnedCompleted = 0;
    let totalFees = 0;
    let withdrawn = 0;
    let pending = 0;

    transactions.forEach((tx) => {
      if (tx.type === 'earning' && tx.status === 'completed') {
        earnedCompleted += tx.amount;
      } else if (tx.type === 'earning' && tx.status === 'pending') {
        pending += tx.amount;
      } else if (tx.type === 'fee') {
        totalFees += tx.amount;
      } else if (tx.type === 'withdrawal') {
        withdrawn += tx.amount;
      }
    });

    const available = Math.max(0, earnedCompleted - totalFees - withdrawn);
    return { available, pending, earnedCompleted, totalFees };
  }, [transactions]);

  const handleOpenWithdraw = () => {
    setAmount(totals.available > 0 ? String(Math.min(1000, totals.available)) : '');
    if (method === 'vodafone_cash' && vodafoneCashEnabled && vodafoneCashNumber) {
      setAccountRef(vodafoneCashNumber);
    } else if (vodafoneCashEnabled && vodafoneCashNumber) {
      setMethod('vodafone_cash');
      setAccountRef(vodafoneCashNumber);
    }
    setError('');
    setSheetOpen(true);
  };

  const handleWithdrawSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(amount);
    if (!parsed || parsed < 100) {
      setError('الحد الأدنى للسحب 100 ج.م');
      return;
    }
    if (parsed > totals.available) {
      setError('المبلغ المطلوب أكبر من الرصيد المتاح');
      return;
    }
    if (!accountRef.trim()) {
      setError('يرجى إدخال رقم المحفظة أو الحساب');
      return;
    }

    onWithdraw({
      amount: Math.round(parsed),
      method,
      accountRef: accountRef.trim(),
    });
    setSheetOpen(false);
    setAccountRef('');
    setAmount('');
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline font-bold text-[24px] leading-[32px] text-light-on-surface dark:text-dark-on-surface">
          المحفظة والأرباح
        </h1>
        <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          راجع رصيدك المتاح وأرباحك المعلقة واسحب مستحقاتك في أي وقت.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Balance Summary Card */}
          <section className="bg-light-primary dark:bg-dark-primary-container text-light-on-primary dark:text-light-on-primary rounded-[20px] p-5 flex flex-col gap-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <span className="font-body text-[13px] opacity-90">
                  الرصيد المتاح للسحب
                </span>
                <span className="font-headline font-bold text-[34px] leading-tight tabular-nums">
                  {formatCurrencyEGP(totals.available)}
                </span>
              </div>
              <span className="w-11 h-11 rounded-[14px] bg-white/15 flex items-center justify-center shrink-0">
                <WalletIcon className="w-5 h-5" aria-hidden="true" />
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/20">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-[12px] opacity-85">
                  أرباح قيد التنفيذ
                </span>
                <span className="font-title font-semibold text-[16px] tabular-nums">
                  {formatCurrencyEGP(totals.pending)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-[12px] opacity-85">
                  إجمالي المكتسب
                </span>
                <span className="font-title font-semibold text-[16px] tabular-nums">
                  {formatCurrencyEGP(totals.earnedCompleted)}
                </span>
              </div>
            </div>

            {totals.totalFees > 0 && (
              <div className="flex items-center justify-between text-[12px] font-body opacity-90 pt-2 border-t border-white/15">
                <span>إجمالي رسوم المنصة المسجّلة</span>
                <span className="font-bold tabular-nums">
                  - {formatCurrencyEGP(totals.totalFees)}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleOpenWithdraw}
              disabled={totals.available < 100}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-[12px] bg-white text-light-primary font-body font-bold text-[15px] hover:bg-light-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>سحب الرصيد</span>
            </button>
          </section>

          <VodafoneCashCard
            number={vodafoneCashNumber}
            enabled={vodafoneCashEnabled}
            onSave={onSaveVodafoneCash}
          />
        </div>

        {/* Transactions Ledger */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <h2 className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              سجل المعاملات
            </h2>
            <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {transactions.length} عمليات
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="py-8 px-4 flex flex-col items-center text-center gap-2">
              <WalletIcon
                className="w-9 h-9 text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-70"
                aria-hidden="true"
              />
              <p className="font-title font-semibold text-[15px] text-light-on-surface dark:text-dark-on-surface">
                لا توجد معاملات مسجّلة بعد
              </p>
              <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                عند قبول عرض أو إتمام عمل ستظهر أرباحك ورسوم الخدمة والسحوبات هنا تلقائياً.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
              {transactions.map((tx) => {
                const isEarning = tx.type === 'earning';
                const isFee = tx.type === 'fee';
                return (
                  <div
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${
                          isEarning
                            ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary'
                            : isFee
                            ? 'bg-light-error-container/70 dark:bg-dark-error-container/50 text-light-tertiary dark:text-dark-tertiary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {isEarning ? (
                          <ArrowDownLeft className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                        )}
                      </span>

                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface truncate">
                          {tx.title}
                        </span>
                        <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {tx.subtitle} · {tx.date}
                          {tx.status === 'pending' ? ' · معلق' : ''}
                          {isFee ? ' · رسوم منصة' : ''}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`font-title font-semibold text-[15px] tabular-nums whitespace-nowrap shrink-0 ${
                        isEarning
                          ? tx.status === 'pending'
                            ? 'text-warning'
                            : 'text-success'
                          : isFee
                          ? 'text-light-tertiary dark:text-dark-tertiary'
                          : 'text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      {isEarning ? '+' : '-'}
                      {formatCurrencyEGP(tx.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Platform Fee Ledger & Admin Collection Controls */}
      <PlatformFeesSection
        isSignedIn={isSignedIn}
        isAdmin={isAdmin}
        platformConfig={platformConfig}
        fees={fees}
        onSignIn={onSignIn}
        onUpdateConfig={onUpdateConfig}
        onUpdateFeeNote={onUpdateFeeNote}
        onAdminSettleFee={onAdminSettleFee}
      />

      {/* Withdraw Bottom Sheet */}
      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
            onClick={() => setSheetOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full sm:max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up">
            <div
              aria-hidden="true"
              className="sm:hidden w-10 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto mt-3"
            />
            <form onSubmit={handleWithdrawSubmit} className="p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="withdraw-title"
                  className="font-headline font-bold text-[18px] text-light-on-surface dark:text-dark-on-surface"
                >
                  طلب سحب الرصيد
                </h2>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label="إغلاق نافذة السحب"
                  className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                  طريقة التحويل
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(PAYOUT_LABELS) as PayoutMethod[]).map((key) => {
                    const active = method === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setMethod(key);
                          if (
                            key === 'vodafone_cash' &&
                            vodafoneCashEnabled &&
                            vodafoneCashNumber
                          ) {
                            setAccountRef(vodafoneCashNumber);
                          } else if (
                            key !== 'vodafone_cash' &&
                            accountRef === vodafoneCashNumber
                          ) {
                            setAccountRef('');
                          }
                          setError('');
                        }}
                        className={`py-2.5 px-2 min-h-[42px] rounded-[12px] font-body text-[12px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                        }`}
                      >
                        {PAYOUT_LABELS[key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                  المبلغ المطلوب (المتاح: {formatCurrencyEGP(totals.available)})
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={100}
                  max={totals.available}
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setError('');
                  }}
                  placeholder="مثال: 1000"
                  className="w-full px-4 py-3 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[16px] tabular-nums focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body font-bold text-[13px] text-light-on-surface dark:text-dark-on-surface">
                  {method === 'vodafone_cash'
                    ? 'رقم محفظة فودافون كاش'
                    : method === 'instapay'
                    ? 'عنوان إنستا باي أو رقم الهاتف'
                    : 'رقم الحساب البنكي / IBAN'}
                </span>
                <input
                  type="text"
                  value={accountRef}
                  onChange={(e) => {
                    setAccountRef(e.target.value);
                    setError('');
                  }}
                  placeholder={
                    method === 'vodafone_cash'
                      ? '010XXXXXXXX'
                      : method === 'instapay'
                      ? 'name@instapay'
                      : 'EG...'
                  }
                  className="w-full px-4 py-3 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>

              {error && (
                <p className="font-body text-[12px] text-light-error dark:text-dark-error">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[15px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>تأكيد التحويل</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
