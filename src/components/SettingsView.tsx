import { useState, useEffect, useRef } from 'react';
import { CheckCircle2, X, Plus } from 'lucide-react';
import type { AppSettings, TradeId, TradeInfo, WorkType } from '../types/hirfa';
import { SUGGESTED_AREAS } from '../data/seedData';
import { TradeIcon } from './TradeIcon';
import { formatTradesCount } from '../utils/format';
import { VodafoneCashCard } from './VodafoneCashCard';

interface SettingsViewProps {
  settings: AppSettings;
  trades: TradeInfo[];
  onAddTrade: (name: string) => void;
  onDeleteTrade: (tradeId: TradeId) => void;
  onSaveSettings: (next: AppSettings) => void;
  onSaveVodafoneCash: (number: string, enabled: boolean) => void;
  onToggleDarkMode: (dark: boolean) => void;
}

const WORK_TYPES: { id: WorkType; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'daily', label: 'يومية' },
  { id: 'contract', label: 'مقاولة' },
];

export function SettingsView({
  settings,
  trades,
  onAddTrade,
  onDeleteTrade,
  onSaveSettings,
  onSaveVodafoneCash,
  onToggleDarkMode,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showSavedBanner, setShowSavedBanner] = useState(false);
  const [newArea, setNewArea] = useState('');
  const [newTradeName, setNewTradeName] = useState('');
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const toggleTrade = (tradeId: TradeId) => {
    setDraft((prev) => {
      const exists = prev.selectedTrades.includes(tradeId);
      const selectedTrades = exists
        ? prev.selectedTrades.filter((id) => id !== tradeId)
        : [...prev.selectedTrades, tradeId];
      return { ...prev, selectedTrades };
    });
    setShowSavedBanner(false);
  };

  const removeArea = (area: string) => {
    setDraft((prev) => ({
      ...prev,
      areas: prev.areas.filter((a) => a !== area),
    }));
    setShowSavedBanner(false);
  };

  const addArea = (areaName: string) => {
    const cleaned = areaName.trim();
    if (!cleaned) return;
    setDraft((prev) => {
      if (prev.areas.includes(cleaned)) return prev;
      return { ...prev, areas: [...prev.areas, cleaned] };
    });
    setNewArea('');
    setShowSavedBanner(false);
  };

  const handleSave = () => {
    onSaveSettings(draft);
    setShowSavedBanner(true);
    window.setTimeout(() => {
      bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const availableSuggestions = SUGGESTED_AREAS.filter(
    (area) => !draft.areas.includes(area)
  );

  // Compute slider fill percentage for visual polish
  const sliderPercent = ((draft.radiusKm - 5) / (50 - 5)) * 100;

  return (
    <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full">
      {/* Page Intro (Matches Stitch AppSetup.html) */}
      <section className="flex flex-col gap-1">
        <h1 className="font-headline font-bold text-[24px] leading-[32px] text-light-on-surface dark:text-dark-on-surface text-balance">
          إعداد البرنامج وتفضيلات العمل
        </h1>
        <p className="font-body text-[14px] leading-[22px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          اختر تخصصاتك، نطاق المسافة، والتسعير المناسب لتظهر لك الفرص المطابقة لخبرتك فقط.
        </p>
      </section>

      {/* Save Confirmation Banner */}
      {showSavedBanner && (
        <div
          ref={bannerRef}
          role="status"
          className="flex items-center gap-2.5 px-4 py-3 rounded-[16px] bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant dark:border-dark-outline-variant animate-fade-in"
        >
          <CheckCircle2
            className="w-5 h-5 text-light-primary dark:text-dark-primary shrink-0"
            aria-hidden="true"
          />
          <span className="font-body font-bold text-[14px]">
            تم حفظ إعدادات البرنامج وتحديث فرص العمل بنجاح
          </span>
        </div>
      )}

      <VodafoneCashCard
        number={settings.vodafoneCashNumber}
        enabled={settings.vodafoneCashEnabled}
        onSave={onSaveVodafoneCash}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Section 1: Professions / Trades Selection */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3">
          <header className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title font-semibold text-[16px] leading-[24px] text-light-on-surface dark:text-dark-on-surface">
                المهن والتخصصات المفعّلة
              </h2>
              <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                حدد مهنة واحدة أو أكثر لاستقبال طلباتها
              </p>
            </div>
            <span className="font-body font-medium text-[12px] text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap shrink-0">
              {formatTradesCount(draft.selectedTrades.length)}
            </span>
          </header>

          <div className="flex flex-wrap items-center gap-2">
            {trades.map((trade) => {
              const selected = draft.selectedTrades.includes(trade.id);
              return (
                <div
                  key={trade.id}
                  className={`inline-flex items-center rounded-full font-body font-medium text-[12px] transition-colors duration-150 ${
                    selected
                      ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTrade(trade.id)}
                    className={`inline-flex items-center gap-1.5 py-2 min-h-[40px] cursor-pointer ${
                      trade.isCustom ? 'pr-3 pl-1.5' : 'px-3'
                    }`}
                  >
                    <TradeIcon
                      trade={trade.id}
                      className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0"
                    />
                    <span>{trade.label}</span>
                  </button>
                  {trade.isCustom && (
                    <button
                      type="button"
                      aria-label={`حذف مهنة ${trade.label}`}
                      onClick={() => onDeleteTrade(trade.id)}
                      className="ml-1.5 inline-flex items-center justify-center w-6 h-6 rounded-full hover:bg-light-error-container/60 text-light-error dark:text-dark-error cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add custom trade */}
          <div className="flex items-center gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <input
              type="text"
              value={newTradeName}
              onChange={(e) => setNewTradeName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (newTradeName.trim()) {
                    onAddTrade(newTradeName.trim());
                    setNewTradeName('');
                  }
                }
              }}
              placeholder="أضف مهنة جديدة (مثال: جبس بورد، رخام)"
              className="flex-1 px-3 py-2 min-h-[40px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
            <button
              type="button"
              onClick={() => {
                if (newTradeName.trim()) {
                  onAddTrade(newTradeName.trim());
                  setNewTradeName('');
                }
              }}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[40px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[12px] hover:bg-light-primary-container dark:hover:opacity-90 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة مهنة</span>
            </button>
          </div>
        </section>

        {/* Section 2: Geographic Radius & Areas */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3">
          <header className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title font-semibold text-[16px] leading-[24px] text-light-on-surface dark:text-dark-on-surface">
                نطاق العمل الجغرافي
              </h2>
              <p className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                حدد أقصى مسافة للانتقال والمناطق المفضلة
              </p>
            </div>
            <span className="font-title font-semibold text-[16px] text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap shrink-0">
              {draft.radiusKm} كم
            </span>
          </header>

          <div className="flex flex-col gap-1.5 py-1">
            <label htmlFor="radius-slider" className="sr-only">
              نطاق المسافة بالكيلومتر
            </label>
            <input
              id="radius-slider"
              type="range"
              min={5}
              max={50}
              step={5}
              value={draft.radiusKm}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  radiusKm: Number(e.target.value),
                }));
                setShowSavedBanner(false);
              }}
              style={{
                background: draft.darkMode
                  ? `linear-gradient(to left, #80d5cb ${sliderPercent}%, #343533 ${sliderPercent}%)`
                  : `linear-gradient(to left, #005c55 ${sliderPercent}%, #e4e2df ${sliderPercent}%)`,
              }}
              className="hirfa-slider w-full cursor-pointer"
            />
            <div className="flex items-center justify-between font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              <span>5 كم</span>
              <span>25 كم</span>
              <span>50 كم</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
            {draft.areas.map((area) => (
              <span
                key={area}
                className="inline-flex items-center gap-1.5 pr-3 pl-2 py-1.5 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-body font-medium text-[12px]"
              >
                <span>{area}</span>
                <button
                  type="button"
                  aria-label={`إزالة ${area}`}
                  onClick={() => removeArea(area)}
                  className="inline-flex items-center justify-center w-5 h-5 rounded-full hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}

            {draft.areas.length === 0 && (
              <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                لم يتم اختيار مناطق محددة — سيتم البحث ضمن المسافة بالكامل.
              </span>
            )}
          </div>

          {/* Add new area input */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addArea(newArea);
                }
              }}
              placeholder="أضف منطقة أخرى (مثال: الدقي)"
              className="flex-1 px-3 py-2 min-h-[40px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[13px] placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
            />
            <button
              type="button"
              onClick={() => addArea(newArea)}
              aria-label="إضافة المنطقة"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[40px] rounded-[12px] bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant font-body font-bold text-[12px] hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة</span>
            </button>
          </div>

          {availableSuggestions.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
              {availableSuggestions.slice(0, 4).map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => addArea(area)}
                  className="shrink-0 font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary px-2 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer whitespace-nowrap"
                >
                  + {area}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section 3: Pricing & Work Type */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest rounded-[16px] p-4 border border-light-outline-variant dark:border-dark-outline-variant shadow-sm flex flex-col gap-3">
          <h2 className="font-title font-semibold text-[16px] leading-[24px] text-light-on-surface dark:text-dark-on-surface">
            نظام العمل والتسعير
          </h2>

          <div className="grid grid-cols-3 gap-2">
            {WORK_TYPES.map((type) => {
              const active = draft.workType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, workType: type.id }));
                    setShowSavedBanner(false);
                  }}
                  className={`py-2.5 px-2 min-h-[42px] rounded-[12px] font-body font-medium text-[13px] text-center transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-bold'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {type.label}
                </button>
              );
            })}
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-body font-medium text-[12px] text-light-on-surface dark:text-dark-on-surface">
              الحد الأدنى لليومية (ج.م)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step={50}
              value={draft.minDailyRate}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  minDailyRate: Math.max(0, Number(e.target.value) || 0),
                }));
                setShowSavedBanner(false);
              }}
              placeholder="مثال: 600"
              aria-describedby="rate-hint"
              className="w-full px-4 py-3 rounded-[12px] bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-body text-[14px] tabular-nums placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <span
              id="rate-hint"
              className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              لن تصلك إشعارات للطلبات الأقل من هذا المبلغ
            </span>
          </label>
        </section>

        {/* Section 4: Notifications & App Toggles */}
        <section className="flex flex-col gap-3">
          <h2 className="font-title font-semibold text-[16px] leading-[24px] text-light-on-surface dark:text-dark-on-surface">
            التنبيهات وإعدادات التطبيق
          </h2>

          {/* Toggle 1: Urgent Alerts */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-[16px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
                تنبيهات الطوارئ الفورية
              </span>
              <span
                id="toggle-desc-1"
                className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                إشعار صوتي عند توفر طلب عاجل في نطاقك
              </span>
            </div>
            <ToggleSwitch
              checked={draft.urgentAlerts}
              onChange={(checked) => {
                setDraft((prev) => ({ ...prev, urgentAlerts: checked }));
                setShowSavedBanner(false);
              }}
              label="تنبيهات الطوارئ الفورية"
              describedBy="toggle-desc-1"
            />
          </div>

          {/* Toggle 2: Priced Only */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-[16px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
                طلبات بميزانية محددة فقط
              </span>
              <span
                id="toggle-desc-2"
                className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                إخفاء الطلبات التي لم يحدد فيها العميل سعراً تقديرياً
              </span>
            </div>
            <ToggleSwitch
              checked={draft.pricedOnly}
              onChange={(checked) => {
                setDraft((prev) => ({ ...prev, pricedOnly: checked }));
                setShowSavedBanner(false);
              }}
              label="الطلبات ذات الميزانية المحددة فقط"
              describedBy="toggle-desc-2"
            />
          </div>

          {/* Toggle 3: Dark Mode */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-[16px] bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-title font-semibold text-[16px] text-light-on-surface dark:text-dark-on-surface">
                الوضع الليلي
              </span>
              <span
                id="toggle-desc-3"
                className="font-body text-[14px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                مظهر داكن مريح للعين أثناء العمل مساءً
              </span>
            </div>
            <ToggleSwitch
              checked={draft.darkMode}
              onChange={(checked) => {
                setDraft((prev) => ({ ...prev, darkMode: checked }));
                onToggleDarkMode(checked);
              }}
              label="الوضع الليلي"
              describedBy="toggle-desc-3"
            />
          </div>
        </section>
      </div>

      {/* Save Button */}
      <button
        type="button"
        onClick={handleSave}
        className="w-full lg:max-w-md lg:mx-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[15px] hover:bg-light-primary-container dark:hover:opacity-90 transition-colors duration-150 cursor-pointer"
      >
        <CheckCircle2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
        <span>حفظ إعدادات البرنامج</span>
      </button>
    </div>
  );
}

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  describedBy?: string;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  describedBy,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
        checked
          ? 'bg-light-primary dark:bg-dark-primary'
          : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-150 ${
          checked
            ? 'bg-light-on-primary dark:bg-dark-on-primary -translate-x-5'
            : 'bg-light-on-surface-variant dark:bg-dark-on-surface-variant translate-x-0'
        }`}
      />
    </button>
  );
}
