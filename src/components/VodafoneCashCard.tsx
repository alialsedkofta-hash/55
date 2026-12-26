import { useState, useEffect, type FormEvent } from 'react';
import { Smartphone, CheckCircle2, Pencil } from 'lucide-react';

interface VodafoneCashCardProps {
  number: string;
  enabled: boolean;
  onSave: (number: string, enabled: boolean) => void;
}

function normalizeEgyptianDigits(raw: string): string {
  const map: Record<string, string> = {
    '٠': '0',
    '١': '1',
    '٢': '2',
    '٣': '3',
    '٤': '4',
    '٥': '5',
    '٦': '6',
    '٧': '7',
    '٨': '8',
    '٩': '9',
  };
  return raw
    .replace(/[٠-٩]/g, (d) => map[d] ?? d)
    .replace(/\D/g, '')
    .slice(0, 11);
}

export function VodafoneCashCard({
  number,
  enabled,
  onSave,
}: VodafoneCashCardProps) {
  const [editing, setEditing] = useState(!number);
  const [inputVal, setInputVal] = useState(number);
  const [error, setError] = useState('');

  useEffect(() => {
    setInputVal(number);
    if (!number) {
      setEditing(true);
    }
  }, [number]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeEgyptianDigits(inputVal);
    if (!/^01[0125]\d{8}$/.test(cleaned)) {
      setError('أدخل رقم محفظة مصري صحيح مكوّن من 11 رقماً (مثال: 01012345678)');
      return;
    }
    setError('');
    onSave(cleaned, true);
    setEditing(false);
  };

  const handleToggle = () => {
    if (!enabled && !/^01[0125]\d{8}$/.test(number)) {
      setEditing(true);
      setError('أدخل رقم المحفظة أولاً لتفعيل السحب التلقائي');
      return;
    }
    setError('');
    onSave(number, !enabled);
  };

  return (
    <section
      aria-label="حساب محفظة فودافون كاش"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-10 h-10 rounded-[12px] bg-light-tertiary/10 dark:bg-dark-tertiary-container/30 text-light-tertiary dark:text-dark-tertiary flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="flex flex-col min-w-0">
            <h2 className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
              محفظة فودافون كاش
            </h2>
            <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {enabled && number
                ? 'مفعّل · يظهر تلقائياً عند السحب'
                : 'احفظ رقمك لتفعيل السحب السريع'}
            </span>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="تفعيل حساب فودافون كاش"
          onClick={handleToggle}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
            enabled
              ? 'bg-light-primary dark:bg-dark-primary'
              : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-150 ${
              enabled
                ? 'bg-light-on-primary dark:bg-dark-on-primary -translate-x-5'
                : 'bg-light-on-surface-variant dark:bg-dark-on-surface-variant translate-x-0'
            }`}
          />
        </button>
      </header>

      {!editing && number ? (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                enabled
                  ? 'text-success'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
              aria-hidden="true"
            />
            <span
              dir="ltr"
              className="font-body font-bold text-[15px] tabular-nums tracking-wide text-light-on-surface dark:text-dark-on-surface"
            >
              {number}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setInputVal(number);
              setError('');
              setEditing(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-[10px] font-body font-bold text-[12px] text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تعديل</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-body font-medium text-[12px] text-light-on-surface dark:text-dark-on-surface">
              رقم محفظة فودافون كاش (11 رقماً)
            </span>
            <input
              type="tel"
              inputMode="numeric"
              dir="ltr"
              value={inputVal}
              onChange={(e) => {
                setInputVal(normalizeEgyptianDigits(e.target.value));
                setError('');
              }}
              placeholder="01012345678"
              className="w-full px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[15px] tabular-nums text-right placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </label>

          {error && (
            <p className="font-body text-[12px] text-light-error dark:text-dark-error">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>حفظ وتفعيل الحساب</span>
            </button>
            {number && (
              <button
                type="button"
                onClick={() => {
                  setInputVal(number);
                  setError('');
                  setEditing(false);
                }}
                className="px-3.5 py-2.5 min-h-[44px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[13px] cursor-pointer"
              >
                إلغاء
              </button>
            )}
          </div>

          <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            يُحفظ الرقم محلياً على جهازك فقط ليظهر تلقائياً عند طلب سحب الأرباح (لا يتم الربط الفعلي بشركة فودافون).
          </p>
        </form>
      )}
    </section>
  );
}
