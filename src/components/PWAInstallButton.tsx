import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
}

export function PWAInstallButton({
  variant = 'compact',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'banner' ? (
        <section
          aria-label="تثبيت التطبيق على جهازك"
          className="rounded-[16px] p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[12px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title font-semibold text-[15px] text-light-on-surface dark:text-dark-on-surface">
                تثبيت التطبيق مجاناً على هاتفك أو جهازك
              </h2>
              <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                يعمل كتطبيق مستقل على الشاشة الرئيسية بدون متجر تطبيقات أو رسوم.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleClick()}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] hover:bg-light-primary-container dark:hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isInstallable ? 'تثبيت الآن' : 'طريقة التثبيت'}</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          title="تثبيت التطبيق مجاناً"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[12px] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">تثبيت</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
            onClick={() => setShowGuide(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full sm:max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-t-[24px] sm:rounded-[20px] border border-light-outline-variant dark:border-dark-outline-variant shadow-xl animate-sheet-up p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h2
                  id="pwa-guide-title"
                  className="font-headline font-bold text-[18px] text-light-on-surface dark:text-dark-on-surface"
                >
                  تثبيت «علي نصر للمهن الحرفية» مجاناً
                </h2>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isIOS
                    ? 'خطوات التثبيت على آيفون أو آيباد (Safari)'
                    : 'خطوات التثبيت على أندرويد أو الكمبيوتر'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق نافذة التثبيت"
                className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="flex flex-col gap-2.5 font-body text-[14px] text-light-on-surface dark:text-dark-on-surface list-decimal pr-5">
                <li>
                  افتح رابط التطبيق في متصفح <strong>Safari</strong>.
                </li>
                <li className="flex items-center gap-1.5 flex-wrap">
                  <span>اضغط على زر</span>
                  <strong>المشاركة</strong>
                  <Share className="w-4 h-4 text-light-primary dark:text-dark-primary inline" aria-hidden="true" />
                  <span>في شريط المتصفح.</span>
                </li>
                <li>
                  اختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong> ثم اضغط <strong>«إضافة»</strong>.
                </li>
              </ol>
            ) : (
              <ol className="flex flex-col gap-2.5 font-body text-[14px] text-light-on-surface dark:text-dark-on-surface list-decimal pr-5">
                <li>
                  افتح رابط التطبيق في متصفح <strong>Google Chrome</strong> أو <strong>Edge</strong>.
                </li>
                <li>
                  اضغط على قائمة المتصفح <strong>(⋮)</strong> أعلى الصفحة.
                </li>
                <li>
                  اختر <strong>«تثبيت التطبيق» (Install app)</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.
                </li>
              </ol>
            )}

            <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-[10px] p-3">
              ملاحظة: يظهر خيار التثبيت المباشر بعد فتح رابط التطبيق المنشور خارج نافذة المعاينة.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
