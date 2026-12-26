import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type {
  AppSettings,
  BidRequest,
  Job,
  PayoutMethod,
  TabId,
  TradeId,
  TradeInfo,
  WalletTransaction,
} from './types/hirfa';
import {
  DEFAULT_SETTINGS,
  INITIAL_BIDS,
  INITIAL_JOBS,
  INITIAL_TRANSACTIONS,
  TRADES,
} from './data/seedData';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { JobsView } from './components/JobsView';
import { RequestsView } from './components/RequestsView';
import { WalletView } from './components/WalletView';
import { SettingsView } from './components/SettingsView';
import { TrackingMapView } from './components/TrackingMapView';
import { ApplySheet, type SheetTab } from './components/ApplySheet';
import { JobFormSheet } from './components/JobFormSheet';

const STORAGE_KEYS = {
  settings: 'hirfa_settings_v1',
  trades: 'hirfa_trades_v1',
  jobs: 'hirfa_jobs_v1',
  bids: 'hirfa_bids_v1',
  transactions: 'hirfa_transactions_v1',
  savedJobs: 'hirfa_saved_jobs_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const PAYOUT_NAMES: Record<PayoutMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستا باي',
  bank_transfer: 'تحويل بنكي',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('jobs');
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [bids, setBids] = useState<BidRequest[]>(() =>
    readStorage<BidRequest[]>(STORAGE_KEYS.bids, INITIAL_BIDS)
  );
  const [transactions, setTransactions] = useState<WalletTransaction[]>(() =>
    readStorage<WalletTransaction[]>(
      STORAGE_KEYS.transactions,
      INITIAL_TRANSACTIONS
    )
  );
  const [trades, setTrades] = useState<TradeInfo[]>(() =>
    readStorage<TradeInfo[]>(STORAGE_KEYS.trades, TRADES)
  );
  const [jobs, setJobs] = useState<Job[]>(() =>
    readStorage<Job[]>(STORAGE_KEYS.jobs, INITIAL_JOBS)
  );
  const [savedJobIds, setSavedJobIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.savedJobs, [])
  );
  const [applyingJob, setApplyingJob] = useState<Job | null>(null);
  const [sheetTab, setSheetTab] = useState<SheetTab>('bid');
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [focusedMapItemId, setFocusedMapItemId] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen for Case A Google Maps Platform quota exhaustion events
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Persist state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.settings,
        JSON.stringify(settings)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bids, JSON.stringify(bids));
    } catch {
      // ignore storage quota errors
    }
  }, [bids]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.transactions,
        JSON.stringify(transactions)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [transactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.savedJobs,
        JSON.stringify(savedJobIds)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [savedJobIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.trades, JSON.stringify(trades));
    } catch {
      // ignore storage quota errors
    }
  }, [trades]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.jobs, JSON.stringify(jobs));
    } catch {
      // ignore storage quota errors
    }
  }, [jobs]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.darkMode]);

  const handleToggleAvailability = () => {
    setSettings((prev) => {
      const next = !prev.availableToday;
      showToast(
        next ? 'أصبحت متاحاً لاستقبال الطلبات اليوم' : 'تم إيقاف استقبال الطلبات مؤقتاً'
      );
      return { ...prev, availableToday: next };
    });
  };

  const handleToggleDarkMode = (darkMode: boolean) => {
    setSettings((prev) => ({ ...prev, darkMode }));
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    showToast('تم حفظ إعدادات البرنامج وتحديث التفضيلات');
  };

  const handleSaveVodafoneCash = (
    vodafoneCashNumber: string,
    vodafoneCashEnabled: boolean
  ) => {
    setSettings((prev) => ({
      ...prev,
      vodafoneCashNumber,
      vodafoneCashEnabled,
    }));
    showToast(
      vodafoneCashEnabled
        ? 'تم حفظ وتفعيل حساب فودافون كاش للسحب التلقائي'
        : 'تم إيقاف تفعيل حساب فودافون كاش مؤقتاً'
    );
  };

  const handleAddTrade = (name: string) => {
    const cleaned = name.trim();
    if (!cleaned) return;
    if (trades.some((t) => t.label === cleaned || t.shortLabel === cleaned)) {
      showToast('هذه المهنة موجودة بالفعل');
      return;
    }
    const newTrade: TradeInfo = {
      id: `custom-${Date.now()}`,
      label: cleaned,
      shortLabel: cleaned,
      isCustom: true,
    };
    setTrades((prev) => [...prev, newTrade]);
    setSettings((prev) => ({
      ...prev,
      selectedTrades: [...prev.selectedTrades, newTrade.id],
    }));
    showToast(`تمت إضافة مهنة "${cleaned}" وتفعيلها`);
  };

  const handleDeleteTrade = (tradeId: TradeId) => {
    setTrades((prev) => prev.filter((t) => t.id !== tradeId));
    setSettings((prev) => ({
      ...prev,
      selectedTrades: prev.selectedTrades.filter((id) => id !== tradeId),
    }));
    showToast('تم حذف المهنة بنجاح');
  };

  const handleSaveJob = (job: Job, isNew: boolean) => {
    setJobs((prev) =>
      isNew ? [job, ...prev] : prev.map((j) => (j.id === job.id ? job : j))
    );
    showToast(
      isNew ? 'تمت إضافة الوظيفة الجديدة بنجاح' : 'تم حفظ تعديلات الوظيفة بنجاح'
    );
  };

  const handleDeleteJob = (jobId: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
    setSavedJobIds((prev) => prev.filter((id) => id !== jobId));
    showToast('تم حذف الوظيفة بنجاح');
  };

  const handleSubmitBid = ({
    job,
    offeredAmount,
    estimatedStart,
    note,
  }: {
    job: Job;
    offeredAmount: number;
    estimatedStart: string;
    note: string;
  }) => {
    const newBid: BidRequest = {
      id: `bid-${Date.now()}`,
      jobId: job.id,
      jobTitle: job.title,
      trade: job.trade,
      district: job.district,
      clientName: job.clientName,
      offeredAmount,
      estimatedStart,
      note,
      status: 'pending',
      createdAt: 'الآن',
    };
    setBids((prev) => [newBid, ...prev]);
    setApplyingJob(null);
    showToast('تم إرسال عرضك بنجاح وإضافته إلى قسم طلباتي');
  };

  const handleWithdrawBid = (bidId: string) => {
    setBids((prev) => prev.filter((b) => b.id !== bidId));
    showToast('تم سحب العرض بنجاح');
  };

  const handleToggleSaveJob = (jobId: string) => {
    setSavedJobIds((prev) => {
      const exists = prev.includes(jobId);
      showToast(
        exists ? 'تمت إزالة الفرصة من المحفوظات' : 'تم حفظ الفرصة للرجوع إليها لاحقاً'
      );
      return exists ? prev.filter((id) => id !== jobId) : [...prev, jobId];
    });
  };

  const handleShareJob = async (job: Job) => {
    const priceText =
      job.price !== null ? `${job.price.toLocaleString('en-US')} ج.م` : 'بعد المعاينة';
    const summary = `${job.title} — ${job.district} (${job.distanceKm} كم) · ${priceText}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `علي نصر للمهن الحرفية — ${job.title}`, text: summary });
        return;
      } catch {
        // user cancelled share dialog or unavailable — fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(summary);
      showToast('تم نسخ تفاصيل الفرصة لمشاركتها');
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = summary;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('تم نسخ تفاصيل الفرصة لمشاركتها');
      } catch {
        showToast('تعذّر نسخ تفاصيل الفرصة');
      }
    }
  };

  const handleOpenBidSheet = (bid: BidRequest) => {
    const matchedJob = jobs.find((j) => j.id === bid.jobId);
    if (matchedJob) {
      setSheetTab('details');
      setApplyingJob(matchedJob);
      return;
    }
    const fallbackJob: Job = {
      id: bid.jobId,
      trade: bid.trade,
      title: bid.jobTitle,
      price: bid.offeredAmount,
      workType: 'contract',
      district: bid.district,
      distanceKm: 5.0,
      postedAgo: bid.createdAt,
      description: bid.note,
      clientName: bid.clientName,
      clientRating: 4.8,
      inspectionNote: `موعد البدء المقترح: ${bid.estimatedStart}`,
      materialsNote: 'حسب الاتفاق مع العميل في تفاصيل الطلب',
      estimatedDays: 1,
      searchKeywords: bid.jobTitle,
    };
    setSheetTab('details');
    setApplyingJob(fallbackJob);
  };

  const handleAcceptBid = (bidId: string) => {
    const bid = bids.find((b) => b.id === bidId);
    if (!bid) return;
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, status: 'accepted' } : b))
    );
    const pendingTx: WalletTransaction = {
      id: `tx-pending-${Date.now()}`,
      type: 'earning',
      title: bid.jobTitle,
      subtitle: `دفعة حجز قيد التنفيذ · ${bid.clientName}`,
      amount: bid.offeredAmount,
      date: 'اليوم',
      status: 'pending',
    };
    setTransactions((prev) => [pendingTx, ...prev]);
    showToast('تم قبول العرض وإضافة المبلغ كأرباح قيد التنفيذ');
  };

  const handleCompleteBid = (bidId: string) => {
    const bid = bids.find((b) => b.id === bidId);
    if (!bid) return;
    setBids((prev) =>
      prev.map((b) => (b.id === bidId ? { ...b, status: 'completed' } : b))
    );
    setTransactions((prev) => {
      const existingPendingIdx = prev.findIndex(
        (tx) =>
          tx.type === 'earning' &&
          tx.status === 'pending' &&
          tx.title === bid.jobTitle
      );
      if (existingPendingIdx !== -1) {
        const updated = [...prev];
        updated[existingPendingIdx] = {
          ...updated[existingPendingIdx],
          status: 'completed',
          subtitle: `${bid.clientName} · ${bid.district}`,
          date: 'اليوم',
        };
        return updated;
      }
      return [
        {
          id: `tx-done-${Date.now()}`,
          type: 'earning',
          title: bid.jobTitle,
          subtitle: `${bid.clientName} · ${bid.district}`,
          amount: bid.offeredAmount,
          date: 'اليوم',
          status: 'completed',
        },
        ...prev,
      ];
    });
    showToast(`تم تأكيد الإنجاز وإضافة ${bid.offeredAmount} ج.م لمحفظتك`);
  };

  const handleWithdrawFunds = ({
    amount,
    method,
    accountRef,
  }: {
    amount: number;
    method: PayoutMethod;
    accountRef: string;
  }) => {
    const tx: WalletTransaction = {
      id: `tx-wd-${Date.now()}`,
      type: 'withdrawal',
      title: `سحب إلى ${PAYOUT_NAMES[method]}`,
      subtitle: accountRef,
      amount,
      date: 'اليوم',
      status: 'completed',
    };
    setTransactions((prev) => [tx, ...prev]);
    showToast(`تم إرسال طلب سحب ${amount} ج.م بنجاح`);
  };

  const pendingCount = bids.filter((b) => b.status === 'pending').length;

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackOnMap = (jobId: string) => {
    setFocusedMapItemId(jobId);
    setActiveTab('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-150">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppHeader
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        availableToday={settings.availableToday}
        onToggleAvailability={handleToggleAvailability}
        pendingCount={pendingCount}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 lg:px-8 py-5 pb-28 lg:pb-12">
        {activeTab === 'jobs' && (
          <JobsView
            jobs={jobs}
            trades={trades}
            bids={bids}
            savedJobIds={savedJobIds}
            settings={settings}
            onOpenSettings={() => handleSelectTab('settings')}
            onAddJob={() => {
              setEditingJob(null);
              setJobFormOpen(true);
            }}
            onEditJob={(job) => {
              setEditingJob(job);
              setJobFormOpen(true);
            }}
            onToggleSave={handleToggleSaveJob}
            onShare={handleShareJob}
            onTrackOnMap={(job) => handleTrackOnMap(job.id)}
            onOpenApply={(job) => {
              setSheetTab('bid');
              setApplyingJob(job);
            }}
            onOpenDetailsSheet={(job) => {
              setSheetTab('details');
              setApplyingJob(job);
            }}
          />
        )}

        {activeTab === 'requests' && (
          <RequestsView
            bids={bids}
            trades={trades}
            onOpenBidSheet={handleOpenBidSheet}
            onWithdrawBid={handleWithdrawBid}
            onAcceptBid={handleAcceptBid}
            onCompleteBid={handleCompleteBid}
            onTrackOnMap={handleTrackOnMap}
            onGoToJobs={() => handleSelectTab('jobs')}
          />
        )}

        {activeTab === 'map' && (
          <TrackingMapView
            jobs={jobs}
            bids={bids}
            trades={trades}
            darkMode={settings.darkMode}
            initialTargetId={focusedMapItemId}
            onClearInitialTarget={() => setFocusedMapItemId(null)}
            onOpenJobSheet={(job) => {
              setSheetTab('details');
              setApplyingJob(job);
            }}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            transactions={transactions}
            vodafoneCashNumber={settings.vodafoneCashNumber}
            vodafoneCashEnabled={settings.vodafoneCashEnabled}
            onSaveVodafoneCash={handleSaveVodafoneCash}
            onWithdraw={handleWithdrawFunds}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            trades={trades}
            onAddTrade={handleAddTrade}
            onDeleteTrade={handleDeleteTrade}
            onSaveSettings={handleSaveSettings}
            onSaveVodafoneCash={handleSaveVodafoneCash}
            onToggleDarkMode={handleToggleDarkMode}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        pendingCount={pendingCount}
      />

      <ApplySheet
        job={applyingJob}
        trades={trades}
        initialTab={sheetTab}
        existingBid={
          applyingJob
            ? bids.find(
                (b) => b.jobId === applyingJob.id && b.status !== 'rejected'
              )
            : undefined
        }
        onClose={() => setApplyingJob(null)}
        onSubmitBid={handleSubmitBid}
        onWithdrawBid={handleWithdrawBid}
        onTrackOnMap={(job) => handleTrackOnMap(job.id)}
      />

      <JobFormSheet
        open={jobFormOpen}
        editingJob={editingJob}
        trades={trades}
        onClose={() => {
          setJobFormOpen(false);
          setEditingJob(null);
        }}
        onSave={handleSaveJob}
        onDelete={handleDeleteJob}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 inset-x-0 z-50 flex justify-center px-5 pointer-events-none"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-light-inverse-surface dark:bg-dark-surface-container-highest text-light-inverse-on-surface dark:text-dark-on-surface shadow-lg font-body font-medium text-[13px] animate-fade-in">
            <CheckCircle2
              className="w-4 h-4 text-light-inverse-primary dark:text-dark-primary shrink-0"
              aria-hidden="true"
            />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
