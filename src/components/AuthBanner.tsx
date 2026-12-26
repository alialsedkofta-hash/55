import { LogIn, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import type { User } from 'firebase/auth';

interface AuthBannerProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AuthBanner({
  user,
  authReady,
  isAdmin,
  signingIn,
  onSignIn,
  onSignOut,
}: AuthBannerProps) {
  if (!authReady) return null;

  if (!user) {
    return (
      <section
        aria-label="تسجيل دخول الحرفيين"
        className="rounded-[16px] p-4 bg-light-secondary-container/45 dark:bg-dark-secondary-container/35 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-title font-semibold text-[15px] text-light-on-surface dark:text-dark-on-surface">
            تسجيل دخول الحرفيين وحفظ الحساب سحابياً
          </h2>
          <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            سجّل الدخول بحساب Google لمزامنة طلباتك وأرباحك وتسجيل رسوم الخدمة عند إنهاء كل عمل.
          </p>
        </div>
        <button
          type="button"
          disabled={signingIn}
          onClick={onSignIn}
          className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] hover:bg-light-primary-container dark:hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{signingIn ? 'جاري الدخول...' : 'الدخول بحساب Google'}</span>
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label="حساب الحرفي النشط"
      className="rounded-[16px] px-4 py-3 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 flex-wrap shadow-sm"
    >
      <div className="flex items-center gap-3 min-w-0">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={user.displayName ?? 'الحرفي'}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
          />
        ) : (
          <span className="w-10 h-10 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" aria-hidden="true" />
          </span>
        )}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body font-bold text-[14px] text-light-on-surface dark:text-dark-on-surface truncate">
              {user.displayName || user.email}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body text-[11px] font-bold">
              {isAdmin && <ShieldCheck className="w-3 h-3" aria-hidden="true" />}
              <span>{isAdmin ? 'مدير المنصة' : 'حرفي مسجّل'}</span>
            </span>
          </div>
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            {user.email}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onSignOut}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-[10px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[12px] hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
      >
        <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>خروج</span>
      </button>
    </section>
  );
}
