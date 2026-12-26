import { LogIn, UserCheck, Wrench } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { TabId } from '../types/hirfa';
import { PWAInstallButton } from './PWAInstallButton';

interface AppHeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  availableToday: boolean;
  onToggleAvailability: () => void;
  pendingCount: number;
  user: User | null;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: 'jobs', label: 'الفرص' },
  { id: 'requests', label: 'طلباتي' },
  { id: 'map', label: 'الخريطة' },
  { id: 'wallet', label: 'المحفظة' },
  { id: 'settings', label: 'الإعدادات' },
];

export function AppHeader({
  activeTab,
  onSelectTab,
  availableToday,
  onToggleAvailability,
  pendingCount,
  user,
  signingIn,
  onSignIn,
  onSignOut,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border-b border-light-outline-variant dark:border-dark-outline-variant px-5 lg:px-8 py-3">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 lg:gap-8">
        {/* Brand Zone */}
        <button
          type="button"
          onClick={() => onSelectTab('jobs')}
          className="flex items-center gap-2.5 text-right whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-md"
        >
          <span className="w-9 h-9 rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
            <Wrench className="w-[18px] h-[18px]" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="font-headline font-bold text-[17px] leading-tight text-light-on-surface dark:text-dark-on-surface">
              علي نصر للمهن الحرفية
            </span>
            <span className="font-body font-medium text-[12px] leading-tight text-light-on-surface-variant dark:text-dark-on-surface-variant">
              فرصة عمل للصنيعية
            </span>
          </span>
        </button>

        {/* Desktop Navigation (Single-line clean links) */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 font-body text-[15px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-sm ${
                  active
                    ? 'font-bold text-light-primary dark:text-dark-primary'
                    : 'font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span>{item.label}</span>
                  {item.id === 'requests' && pendingCount > 0 && (
                    <span className="tabular-nums text-[12px] font-bold text-light-primary dark:text-dark-primary">
                      ({pendingCount})
                    </span>
                  )}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-light-primary dark:bg-dark-primary"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {/* Availability Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={availableToday}
            onClick={onToggleAvailability}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
              availableToday
                ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border-light-outline-variant dark:border-dark-outline-variant'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${
                availableToday
                  ? 'bg-success'
                  : 'bg-light-outline dark:bg-dark-outline'
              }`}
            />
            <span className="font-body font-medium text-[12px]">
              {availableToday ? 'متاح اليوم' : 'غير متاح'}
            </span>
          </button>

          {/* Compact Free Install Button (PWA) */}
          <PWAInstallButton variant="compact" />

          {/* Craftsman Auth Button */}
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`تسجيل الخروج (${user.email ?? ''})`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[12px] cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
              <span className="max-w-[84px] truncate">
                {user.displayName?.split(' ')[0] || 'حسابي'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[12px] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{signingIn ? '...' : 'دخول'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
