import {
  Briefcase,
  ClipboardList,
  MapPin,
  Wallet,
  SlidersHorizontal,
} from 'lucide-react';
import type { TabId } from '../types/hirfa';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  pendingCount: number;
}

const TABS: {
  id: TabId;
  label: string;
  Icon: typeof Briefcase;
}[] = [
  { id: 'jobs', label: 'الفرص', Icon: Briefcase },
  { id: 'requests', label: 'طلباتي', Icon: ClipboardList },
  { id: 'map', label: 'الخريطة', Icon: MapPin },
  { id: 'wallet', label: 'المحفظة', Icon: Wallet },
  { id: 'settings', label: 'الإعدادات', Icon: SlidersHorizontal },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  pendingCount,
}: BottomNavProps) {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant px-1.5 pt-1.5 pb-safe"
    >
      <div className="max-w-md mx-auto grid grid-cols-5 items-center gap-0.5">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] rounded-[12px] transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                active
                  ? 'text-light-primary dark:text-dark-primary font-bold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface font-medium'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className="w-[20px] h-[20px]"
                  strokeWidth={active ? 2.4 : 1.8}
                  aria-hidden="true"
                />
                {id === 'requests' && pendingCount > 0 && (
                  <span className="absolute -top-1.5 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </span>
              <span className="font-body text-[11px] leading-4 whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
