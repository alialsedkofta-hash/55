import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { CheckCircle2, Receipt, Users, Wallet as WalletIcon } from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  DEFAULT_FEE_PERCENT,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import type {
  AppSettings,
  BidRequest,
  FeePaymentMethod,
  FeePaymentStatus,
  Job,
  PayoutMethod,
  PlatformConfig,
  PlatformFeeRecord,
  SubscriberProfile,
  SubscriptionRecord,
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
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppHeader } from './components/AppHeader';
import { AuthBanner } from './components/AuthBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BottomNav } from './components/BottomNav';
import { JobsView } from './components/JobsView';
import { RequestsView } from './components/RequestsView';
import { WalletView } from './components/WalletView';
import { SubscribersView } from './components/SubscribersView';
import { MySubscriptionCard } from './components/MySubscriptionCard';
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

const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  feePercent: DEFAULT_FEE_PERCENT,
  paymentInstructions:
    'يتم تسجيل رسوم المنصة تلقائياً عند إنهاء العمل، ويمكن تسويتها عبر فودافون كاش أو إنستا باي أو نقداً ثم يؤكد مدير المنصة الاستلام.',
  adminName: '',
  adminPhone: '',
  adminVodafoneCash: '',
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

function toSafeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val) {
    const fn = (val as Timestamp).toMillis;
    if (typeof fn === 'function') return fn.call(val);
  }
  return 0;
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
  const [localBids, setLocalBids] = useState<BidRequest[]>(() =>
    readStorage<BidRequest[]>(STORAGE_KEYS.bids, INITIAL_BIDS)
  );
  const [localTransactions, setLocalTransactions] = useState<
    WalletTransaction[]
  >(() =>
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

  // Firebase Auth & Cloud State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(
    DEFAULT_PLATFORM_CONFIG
  );
  const [cloudBids, setCloudBids] = useState<BidRequest[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<
    WalletTransaction[]
  >([]);
  const [cloudFees, setCloudFees] = useState<PlatformFeeRecord[]>([]);
  const [userPhone, setUserPhone] = useState('');
  const [mySubscription, setMySubscription] =
    useState<SubscriptionRecord | null>(null);
  const [subscribers, setSubscribers] = useState<SubscriberProfile[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<
    SubscriptionRecord[]
  >([]);
  const [walletSubView, setWalletSubView] = useState<'ledger' | 'subscribers'>(
    'ledger'
  );
  const [cloudProfileReady, setCloudProfileReady] = useState(false);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const [applyingJob, setApplyingJob] = useState<Job | null>(null);
  const [sheetTab, setSheetTab] = useState<SheetTab>('bid');
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [focusedMapItemId, setFocusedMapItemId] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const isAdmin = Boolean(
    user && user.emailVerified && user.email === ADMIN_EMAIL
  );

  const activeBids = isVerifiedSignedIn ? cloudBids : localBids;
  const activeTransactions = isVerifiedSignedIn
    ? cloudTransactions
    : localTransactions;

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen for Case A Google Maps Platform quota exhaustion events
  useEffect(() => {
    const handleQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCloudProfileReady(false);
        setCloudBids([]);
        setCloudTransactions([]);
        setCloudFees([]);
        setUserPhone('');
        setMySubscription(null);
        setSubscribers([]);
        setAllSubscriptions([]);
        setWalletSubView('ledger');
        setPlatformConfig(DEFAULT_PLATFORM_CONFIG);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure /users/{uid} profile exists and sync preferences back
  useEffect(() => {
    if (!authReady || !user) return;
    if (!user.emailVerified || !user.email) {
      setCloudProfileReady(false);
      showToast('يرجى التحقق من بريدك الإلكتروني لاستخدام المزامنة السحابية');
      return;
    }

    let cancelled = false;
    const profileRef = doc(db, 'users', user.uid);

    const ensureProfile = async () => {
      try {
        const snap = await getDoc(profileRef);
        if (cancelled) return;

        if (!snap.exists()) {
          const cur = settingsRef.current;
          const displayName = (
            user.displayName?.trim() ||
            user.email?.split('@')[0] ||
            'حرفي'
          ).slice(0, 100);
          const primaryTrade = (cur.selectedTrades[0] || 'general').slice(
            0,
            60
          );
          await setDoc(profileRef, {
            uid: user.uid,
            displayName,
            email: user.email,
            phone: '',
            vodafoneCashNumber: (cur.vodafoneCashNumber || '').slice(0, 15),
            vodafoneCashEnabled: Boolean(cur.vodafoneCashEnabled),
            role: 'craftsman',
            primaryTrade,
            availableToday: Boolean(cur.availableToday),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          setUserPhone(typeof data.phone === 'string' ? data.phone : '');
          setSettings((prev) => ({
            ...prev,
            availableToday:
              typeof data.availableToday === 'boolean'
                ? data.availableToday
                : prev.availableToday,
            vodafoneCashNumber:
              typeof data.vodafoneCashNumber === 'string' &&
              data.vodafoneCashNumber.length > 0
                ? data.vodafoneCashNumber
                : prev.vodafoneCashNumber,
            vodafoneCashEnabled:
              typeof data.vodafoneCashEnabled === 'boolean'
                ? data.vodafoneCashEnabled
                : prev.vodafoneCashEnabled,
          }));
        }
        if (!cancelled) {
          setCloudProfileReady(true);
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
        } catch {
          if (!cancelled) {
            showToast('تعذّر مزامنة بيانات الحساب، حاول إعادة تسجيل الدخول');
          }
        }
      }
    };

    void ensureProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, showToast]);

  // Live Firestore subscriptions scoped to authenticated verified user
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !cloudProfileReady) {
      return;
    }

    const uid = user.uid;

    // 1. Platform config (/platform/config)
    const unsubConfig = onSnapshot(
      doc(db, 'platform', 'config'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPlatformConfig({
            feePercent:
              typeof data.feePercent === 'number'
                ? data.feePercent
                : DEFAULT_FEE_PERCENT,
            paymentInstructions:
              typeof data.paymentInstructions === 'string'
                ? data.paymentInstructions
                : DEFAULT_PLATFORM_CONFIG.paymentInstructions,
            adminName: typeof data.adminName === 'string' ? data.adminName : '',
            adminPhone:
              typeof data.adminPhone === 'string' ? data.adminPhone : '',
            adminVodafoneCash:
              typeof data.adminVodafoneCash === 'string'
                ? data.adminVodafoneCash
                : '',
          });
        } else {
          setPlatformConfig(DEFAULT_PLATFORM_CONFIG);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'platform/config');
        } catch {
          // Keep default platform config on read error
        }
      }
    );

    // 2. Craftsman bids (/users/{uid}/bids)
    const bidsQuery = query(
      collection(db, 'users', uid, 'bids'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubBids = onSnapshot(
      bidsQuery,
      (snap) => {
        const rows: BidRequest[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            jobId: String(data.jobId ?? ''),
            jobTitle: String(data.jobTitle ?? ''),
            trade: String(data.trade ?? 'general'),
            district: String(data.district ?? ''),
            clientName: String(data.clientName ?? ''),
            offeredAmount: Number(data.offeredAmount ?? 0),
            estimatedStart: String(data.estimatedStart ?? ''),
            note: String(data.note ?? ''),
            status: (data.status as BidRequest['status']) ?? 'pending',
            createdAt: String(data.createdAtLabel ?? 'الآن'),
            feePercent:
              typeof data.feePercent === 'number' ? data.feePercent : undefined,
            feeAmount:
              typeof data.feeAmount === 'number' ? data.feeAmount : undefined,
            netAmount:
              typeof data.netAmount === 'number' ? data.netAmount : undefined,
          };
        });
        setCloudBids(rows);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `users/${uid}/bids`
          );
        } catch {
          showToast('تعذّر تحميل طلباتك السحابية');
        }
      }
    );

    // 3. Craftsman wallet transactions (/users/{uid}/transactions)
    const txQuery = query(
      collection(db, 'users', uid, 'transactions'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows: WalletTransaction[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            type: (data.type as WalletTransaction['type']) ?? 'earning',
            title: String(data.title ?? ''),
            subtitle: String(data.subtitle ?? ''),
            amount: Number(data.amount ?? 0),
            date: String(data.dateLabel ?? 'اليوم'),
            status: (data.status as WalletTransaction['status']) ?? 'completed',
          };
        });
        setCloudTransactions(rows);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `users/${uid}/transactions`
          );
        } catch {
          showToast('تعذّر تحميل سجل المحفظة السحابي');
        }
      }
    );

    // 4. Platform fees ledger (/platformFees) — strictly scoped for non-admins
    const feesQuery = isAdmin
      ? query(collection(db, 'platformFees'), limit(50))
      : query(
          collection(db, 'platformFees'),
          where('userId', '==', uid),
          limit(50)
        );
    const unsubFees = onSnapshot(
      feesQuery,
      (snap) => {
        const sorted = [...snap.docs].sort(
          (a, b) =>
            timestampToMs(b.data().createdAt) -
            timestampToMs(a.data().createdAt)
        );
        const rows: PlatformFeeRecord[] = sorted.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId ?? ''),
            craftsmanName: String(data.craftsmanName ?? 'حرفي'),
            bidId: String(data.bidId ?? d.id),
            jobTitle: String(data.jobTitle ?? ''),
            grossAmount: Number(data.grossAmount ?? 0),
            feePercent: Number(data.feePercent ?? DEFAULT_FEE_PERCENT),
            feeAmount: Number(data.feeAmount ?? 0),
            netAmount: Number(data.netAmount ?? 0),
            paymentStatus:
              (data.paymentStatus as FeePaymentStatus) ?? 'pending_settlement',
            paymentMethod:
              (data.paymentMethod as FeePaymentMethod) ?? 'wallet_deduction',
            settledNote: String(data.settledNote ?? ''),
          };
        });
        setCloudFees(rows);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'platformFees');
        } catch {
          showToast('تعذّر تحميل سجل رسوم المنصة');
        }
      }
    );

    // 5. Current user's own subscription (/subscriptions/{uid})
    const unsubMySub = onSnapshot(
      doc(db, 'subscriptions', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setMySubscription({
            userId: String(data.userId ?? uid),
            plan: (data.plan as SubscriptionRecord['plan']) ?? 'commission_only',
            status: (data.status as SubscriptionRecord['status']) ?? 'trial',
            billingCycle:
              (data.billingCycle as SubscriptionRecord['billingCycle']) ??
              'per_job',
            priceEgp: Number(data.priceEgp ?? 0),
            startDate: String(data.startDate ?? ''),
            endDate: String(data.endDate ?? ''),
            paymentMethod:
              (data.paymentMethod as SubscriptionRecord['paymentMethod']) ??
              'free',
            paymentRef: String(data.paymentRef ?? ''),
            notes: String(data.notes ?? ''),
            updatedAtMs: timestampToMs(data.updatedAt),
            hasDoc: true,
          });
        } else {
          setMySubscription(null);
        }
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.GET,
            `subscriptions/${uid}`
          );
        } catch {
          setMySubscription(null);
        }
      }
    );

    // 6. Admin-only subscribers directory (/users) and all subscriptions (/subscriptions)
    let unsubUsers: (() => void) | null = null;
    let unsubAllSubs: (() => void) | null = null;

    if (isAdmin) {
      unsubUsers = onSnapshot(
        query(collection(db, 'users'), limit(100)),
        (snap) => {
          const rows: SubscriberProfile[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                uid: d.id,
                displayName: String(data.displayName ?? 'حرفي'),
                email: String(data.email ?? ''),
                phone: String(data.phone ?? ''),
                vodafoneCashNumber: String(data.vodafoneCashNumber ?? ''),
                vodafoneCashEnabled: Boolean(data.vodafoneCashEnabled),
                role: String(data.role ?? 'craftsman'),
                primaryTrade: String(data.primaryTrade ?? 'general'),
                availableToday: Boolean(data.availableToday),
                createdAtMs: timestampToMs(data.createdAt),
                updatedAtMs: timestampToMs(data.updatedAt),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setSubscribers(rows);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'users');
          } catch {
            showToast('تعذّر تحميل قائمة المشتركين');
          }
        }
      );

      unsubAllSubs = onSnapshot(
        query(collection(db, 'subscriptions'), limit(100)),
        (snap) => {
          const rows: SubscriptionRecord[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              userId: String(data.userId ?? d.id),
              plan:
                (data.plan as SubscriptionRecord['plan']) ?? 'commission_only',
              status: (data.status as SubscriptionRecord['status']) ?? 'trial',
              billingCycle:
                (data.billingCycle as SubscriptionRecord['billingCycle']) ??
                'per_job',
              priceEgp: Number(data.priceEgp ?? 0),
              startDate: String(data.startDate ?? ''),
              endDate: String(data.endDate ?? ''),
              paymentMethod:
                (data.paymentMethod as SubscriptionRecord['paymentMethod']) ??
                'free',
              paymentRef: String(data.paymentRef ?? ''),
              notes: String(data.notes ?? ''),
              updatedAtMs: timestampToMs(data.updatedAt),
              hasDoc: true,
            };
          });
          setAllSubscriptions(rows);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'subscriptions');
          } catch {
            showToast('تعذّر تحميل بيانات الاشتراكات');
          }
        }
      );
    }

    return () => {
      unsubConfig();
      unsubBids();
      unsubTx();
      unsubFees();
      unsubMySub();
      if (unsubUsers) unsubUsers();
      if (unsubAllSubs) unsubAllSubs();
    };
  }, [authReady, user, cloudProfileReady, isAdmin, showToast]);

  // Persist local preview state to localStorage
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
      window.localStorage.setItem(STORAGE_KEYS.bids, JSON.stringify(localBids));
    } catch {
      // ignore storage quota errors
    }
  }, [localBids]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.transactions,
        JSON.stringify(localTransactions)
      );
    } catch {
      // ignore storage quota errors
    }
  }, [localTransactions]);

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

  const syncProfileFields = useCallback(
    async (partial: {
      phone?: string;
      availableToday?: boolean;
      vodafoneCashNumber?: string;
      vodafoneCashEnabled?: boolean;
      primaryTrade?: string;
    }) => {
      if (!user || !user.emailVerified || !cloudProfileReady) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...partial,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `users/${user.uid}`
          );
        } catch {
          showToast('تم الحفظ محلياً، وتعذّر تحديث بيانات الحساب سحابياً');
        }
      }
    },
    [user, cloudProfileReady, showToast]
  );

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(
        `أهلاً بك ${cred.user.displayName?.split(' ')[0] || ''}، تم تسجيل الدخول بنجاح`
      );
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        showToast('تم إلغاء تسجيل الدخول');
      } else if (code === 'auth/popup-blocked') {
        showToast('المتصفح منع نافذة الدخول، يرجى السماح بالنوافذ المنبثقة');
      } else {
        showToast('تعذّر تسجيل الدخول بحساب Google، يرجى المحاولة مجدداً');
      }
    } finally {
      setSigningIn(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOut(auth);
      showToast('تم تسجيل الخروج بنجاح');
    } catch {
      showToast('تعذّر تسجيل الخروج');
    }
  }, [showToast]);

  const handleToggleAvailability = () => {
    const next = !settings.availableToday;
    setSettings((prev) => ({ ...prev, availableToday: next }));
    showToast(
      next
        ? 'أصبحت متاحاً لاستقبال الطلبات اليوم'
        : 'تم إيقاف استقبال الطلبات مؤقتاً'
    );
    void syncProfileFields({ availableToday: next });
  };

  const handleToggleDarkMode = (darkMode: boolean) => {
    setSettings((prev) => ({ ...prev, darkMode }));
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    showToast('تم حفظ إعدادات البرنامج وتحديث التفضيلات');
    void syncProfileFields({
      availableToday: next.availableToday,
      vodafoneCashNumber: (next.vodafoneCashNumber || '').slice(0, 15),
      vodafoneCashEnabled: next.vodafoneCashEnabled,
      primaryTrade: (next.selectedTrades[0] || 'general').slice(0, 60),
    });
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
    void syncProfileFields({
      vodafoneCashNumber: vodafoneCashNumber.slice(0, 15),
      vodafoneCashEnabled,
    });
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

  const handleSubmitBid = async ({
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
    const amount = Math.round(offeredAmount);
    if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
      showToast('قيمة العرض يجب أن تكون بين 100 و 500,000 ج.م');
      return;
    }

    const bidId = `bid-${Date.now()}`;

    if (isVerifiedSignedIn && user) {
      if (!cloudProfileReady) {
        showToast('جاري تجهيز الحساب السحابي، حاول بعد لحظات');
        return;
      }
      try {
        await setDoc(doc(db, 'users', user.uid, 'bids', bidId), {
          userId: user.uid,
          jobId: toSafeId(job.id, `job-${Date.now()}`),
          jobTitle: job.title.slice(0, 160),
          trade: (job.trade || 'general').slice(0, 60),
          district: (job.district || 'القاهرة').slice(0, 80),
          clientName: (job.clientName || 'عميل').slice(0, 100),
          offeredAmount: amount,
          estimatedStart: (estimatedStart || 'اليوم').slice(0, 80),
          note: (note || '').slice(0, 500),
          status: 'pending',
          feePercent: platformConfig.feePercent,
          feeAmount: 0,
          netAmount: amount,
          createdAtLabel: 'الآن',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setApplyingJob(null);
        showToast('تم إرسال عرضك وحفظه في حسابك بنجاح');
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `users/${user.uid}/bids/${bidId}`
          );
        } catch {
          showToast('تعذّر إرسال العرض سحابياً، يرجى المحاولة مرة أخرى');
        }
      }
      return;
    }

    const newBid: BidRequest = {
      id: bidId,
      jobId: job.id,
      jobTitle: job.title,
      trade: job.trade,
      district: job.district,
      clientName: job.clientName,
      offeredAmount: amount,
      estimatedStart,
      note,
      status: 'pending',
      createdAt: 'الآن',
    };
    setLocalBids((prev) => [newBid, ...prev]);
    setApplyingJob(null);
    showToast('تم إرسال عرضك بنجاح وإضافته إلى قسم طلباتي');
  };

  const handleWithdrawBid = async (bidId: string) => {
    if (isVerifiedSignedIn && user) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'bids', bidId));
        showToast('تم سحب العرض بنجاح');
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `users/${user.uid}/bids/${bidId}`
          );
        } catch {
          showToast('تعذّر سحب العرض (يمكن سحب العروض المعلقة فقط)');
        }
      }
      return;
    }
    setLocalBids((prev) => prev.filter((b) => b.id !== bidId));
    showToast('تم سحب العرض بنجاح');
  };

  const handleToggleSaveJob = (jobId: string) => {
    setSavedJobIds((prev) => {
      const exists = prev.includes(jobId);
      showToast(
        exists
          ? 'تمت إزالة الفرصة من المحفوظات'
          : 'تم حفظ الفرصة للرجوع إليها لاحقاً'
      );
      return exists ? prev.filter((id) => id !== jobId) : [...prev, jobId];
    });
  };

  const handleShareJob = async (job: Job) => {
    const priceText =
      job.price !== null
        ? `${job.price.toLocaleString('en-US')} ج.م`
        : 'بعد المعاينة';
    const summary = `${job.title} — ${job.district} (${job.distanceKm} كم) · ${priceText}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `علي نصر للمهن الحرفية — ${job.title}`,
          text: summary,
        });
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

  const handleAcceptBid = async (bidId: string) => {
    const bid = activeBids.find((b) => b.id === bidId);
    if (!bid) return;

    if (isVerifiedSignedIn && user) {
      const txId = `tx-pending-${Date.now()}`;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', user.uid, 'bids', bidId), {
          status: 'accepted',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', user.uid, 'transactions', txId), {
          userId: user.uid,
          type: 'earning',
          title: bid.jobTitle.slice(0, 160),
          subtitle: `دفعة حجز قيد التنفيذ · ${bid.clientName}`.slice(0, 200),
          amount: bid.offeredAmount,
          dateLabel: 'اليوم',
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast('تم قبول العرض وإضافة المبلغ كأرباح قيد التنفيذ');
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `users/${user.uid}/bids/${bidId}`
          );
        } catch {
          showToast('تعذّر تحديث حالة العرض سحابياً');
        }
      }
      return;
    }

    setLocalBids((prev) =>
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
    setLocalTransactions((prev) => [pendingTx, ...prev]);
    showToast('تم قبول العرض وإضافة المبلغ كأرباح قيد التنفيذ');
  };

  const handleCompleteBid = async (
    bidId: string,
    paymentMethod: FeePaymentMethod,
    settledNote: string
  ) => {
    const bid = activeBids.find((b) => b.id === bidId);
    if (!bid) return;

    const feePercent = platformConfig.feePercent;
    const grossAmount = bid.offeredAmount;
    const feeAmount = Math.round((grossAmount * feePercent) / 100);
    const netAmount = grossAmount - feeAmount;

    if (isVerifiedSignedIn && user) {
      const uid = user.uid;
      const craftsmanName = (
        user.displayName?.trim() ||
        user.email?.split('@')[0] ||
        'حرفي'
      ).slice(0, 100);

      try {
        const batch = writeBatch(db);
        const bidRef = doc(db, 'users', uid, 'bids', bidId);
        const feeRef = doc(db, 'platformFees', bidId);

        batch.update(bidRef, {
          status: 'completed',
          feePercent,
          feeAmount,
          netAmount,
          updatedAt: serverTimestamp(),
        });

        batch.set(feeRef, {
          userId: uid,
          craftsmanName,
          bidId,
          jobTitle: bid.jobTitle.slice(0, 160),
          grossAmount,
          feePercent,
          feeAmount,
          netAmount,
          paymentStatus: 'pending_settlement',
          paymentMethod,
          settledNote: settledNote.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const existingPendingTx = cloudTransactions.find(
          (tx) =>
            tx.type === 'earning' &&
            tx.status === 'pending' &&
            tx.title === bid.jobTitle &&
            tx.amount === grossAmount
        );

        if (existingPendingTx) {
          batch.update(doc(db, 'users', uid, 'transactions', existingPendingTx.id), {
            status: 'completed',
            subtitle: `${bid.clientName} · ${bid.district}`.slice(0, 200),
            dateLabel: 'اليوم',
          });
        } else {
          batch.set(
            doc(db, 'users', uid, 'transactions', `tx-done-${Date.now()}`),
            {
              userId: uid,
              type: 'earning',
              title: bid.jobTitle.slice(0, 160),
              subtitle: `${bid.clientName} · ${bid.district}`.slice(0, 200),
              amount: grossAmount,
              dateLabel: 'اليوم',
              status: 'completed',
              createdAt: serverTimestamp(),
            }
          );
        }

        if (feeAmount > 0) {
          batch.set(
            doc(db, 'users', uid, 'transactions', `tx-fee-${Date.now()}`),
            {
              userId: uid,
              type: 'fee',
              title: `رسوم المنصة (${feePercent}%)`.slice(0, 160),
              subtitle: bid.jobTitle.slice(0, 200),
              amount: feeAmount,
              dateLabel: 'اليوم',
              status: 'completed',
              createdAt: serverTimestamp(),
            }
          );
        }

        await batch.commit();
        showToast(
          `تم الإنجاز: صافي ${netAmount} ج.م لمحفظتك وتسجيل رسوم ${feeAmount} ج.م`
        );
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `platformFees/${bidId}`
          );
        } catch {
          showToast(
            'تعذّر تسجيل الإنجاز والرسوم — تأكد من مطابقة نسبة الرسوم الحالية وحاول مجدداً'
          );
        }
      }
      return;
    }

    // Signed-out local preview mode
    setLocalBids((prev) =>
      prev.map((b) =>
        b.id === bidId
          ? { ...b, status: 'completed', feePercent, feeAmount, netAmount }
          : b
      )
    );
    setLocalTransactions((prev) => {
      const next = [...prev];
      const existingPendingIdx = next.findIndex(
        (tx) =>
          tx.type === 'earning' &&
          tx.status === 'pending' &&
          tx.title === bid.jobTitle
      );
      if (existingPendingIdx !== -1) {
        next[existingPendingIdx] = {
          ...next[existingPendingIdx],
          status: 'completed',
          subtitle: `${bid.clientName} · ${bid.district}`,
          date: 'اليوم',
        };
      } else {
        next.unshift({
          id: `tx-done-${Date.now()}`,
          type: 'earning',
          title: bid.jobTitle,
          subtitle: `${bid.clientName} · ${bid.district}`,
          amount: grossAmount,
          date: 'اليوم',
          status: 'completed',
        });
      }
      if (feeAmount > 0) {
        next.unshift({
          id: `tx-fee-${Date.now() + 1}`,
          type: 'fee',
          title: `رسوم المنصة (${feePercent}%)`,
          subtitle: bid.jobTitle,
          amount: feeAmount,
          date: 'اليوم',
          status: 'completed',
        });
      }
      return next;
    });
    showToast(
      `تم الإنجاز محلياً (سجّل الدخول لحفظ الرسوم ${feeAmount} ج.م سحابياً)`
    );
  };

  const handleWithdrawFunds = async ({
    amount,
    method,
    accountRef,
  }: {
    amount: number;
    method: PayoutMethod;
    accountRef: string;
  }) => {
    const rounded = Math.round(amount);
    const txId = `tx-wd-${Date.now()}`;

    if (isVerifiedSignedIn && user) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'transactions', txId), {
          userId: user.uid,
          type: 'withdrawal',
          title: `سحب إلى ${PAYOUT_NAMES[method]}`.slice(0, 160),
          subtitle: accountRef.slice(0, 200),
          amount: rounded,
          dateLabel: 'اليوم',
          status: 'completed',
          createdAt: serverTimestamp(),
        });
        showToast(`تم تسجيل طلب سحب ${rounded} ج.م بنجاح`);
      } catch (error) {
        try {
          handleFirestoreError(
            error,
            OperationType.CREATE,
            `users/${user.uid}/transactions/${txId}`
          );
        } catch {
          showToast('تعذّر تسجيل طلب السحب سحابياً');
        }
      }
      return;
    }

    const tx: WalletTransaction = {
      id: txId,
      type: 'withdrawal',
      title: `سحب إلى ${PAYOUT_NAMES[method]}`,
      subtitle: accountRef,
      amount: rounded,
      date: 'اليوم',
      status: 'completed',
    };
    setLocalTransactions((prev) => [tx, ...prev]);
    showToast(`تم إرسال طلب سحب ${rounded} ج.م بنجاح`);
  };

  const handleUpdatePlatformConfig = async (next: PlatformConfig) => {
    if (!isAdmin || !user) return;
    try {
      await setDoc(doc(db, 'platform', 'config'), {
        feePercent: next.feePercent,
        paymentInstructions: next.paymentInstructions.slice(0, 300),
        adminName: (next.adminName ?? '').slice(0, 100),
        adminPhone: (next.adminPhone ?? '').slice(0, 20),
        adminVodafoneCash: (next.adminVodafoneCash ?? '').slice(0, 15),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ بيانات مدير المنصة ونسبة الرسوم بنجاح');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'platform/config');
      } catch {
        showToast('تعذّر تحديث بيانات المدير، تأكد من صلاحيات المدير');
      }
    }
  };

  const handleUpdateFeeNote = async (
    feeId: string,
    paymentMethod: FeePaymentMethod,
    settledNote: string
  ) => {
    if (!isVerifiedSignedIn || !user) return;
    try {
      await updateDoc(doc(db, 'platformFees', feeId), {
        paymentMethod,
        settledNote: settledNote.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      showToast('تم حفظ مرجع وطريقة السداد');
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `platformFees/${feeId}`
        );
      } catch {
        showToast('تعذّر تحديث بيانات التسوية');
      }
    }
  };

  const handleAdminSettleFee = async (
    feeId: string,
    status: FeePaymentStatus,
    note: string
  ) => {
    if (!isAdmin || !user) return;
    try {
      await updateDoc(doc(db, 'platformFees', feeId), {
        paymentStatus: status,
        settledNote: note.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      showToast(
        status === 'paid'
          ? 'تم تأكيد تحصيل الرسوم بنجاح'
          : 'تم تسجيل إعفاء الرسوم'
      );
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `platformFees/${feeId}`
        );
      } catch {
        showToast('تعذّر تحديث حالة الرسوم');
      }
    }
  };

  const handleSaveMyPhone = async (phone: string) => {
    setUserPhone(phone);
    await syncProfileFields({ phone: phone.slice(0, 20) });
    showToast('تم حفظ رقم الهاتف للتواصل بنجاح');
  };

  const handleSaveSubscription = async (
    payload: Omit<SubscriptionRecord, 'updatedAtMs' | 'hasDoc'>,
    isNew: boolean
  ) => {
    if (!isAdmin || !user) return;
    const subRef = doc(db, 'subscriptions', payload.userId);
    try {
      if (isNew) {
        await setDoc(subRef, {
          ...payload,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(subRef, {
          plan: payload.plan,
          status: payload.status,
          billingCycle: payload.billingCycle,
          priceEgp: payload.priceEgp,
          startDate: payload.startDate,
          endDate: payload.endDate,
          paymentMethod: payload.paymentMethod,
          paymentRef: payload.paymentRef,
          notes: payload.notes,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      showToast('تم حفظ تفاصيل اشتراك الحرفي بنجاح');
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `subscriptions/${payload.userId}`
        );
      } catch {
        showToast('تعذّر حفظ تفاصيل الاشتراك، تأكد من صلاحيات المدير');
      }
    }
  };

  const pendingCount = useMemo(
    () => activeBids.filter((b) => b.status === 'pending').length,
    [activeBids]
  );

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
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-150">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner,
              visit{' '}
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
          user={user}
          signingIn={signingIn}
          onSignIn={() => {
            void handleSignIn();
          }}
          onSignOut={() => {
            void handleSignOut();
          }}
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-5 lg:px-8 py-5 pb-28 lg:pb-12">
          {activeTab === 'jobs' && (
            <JobsView
              jobs={jobs}
              trades={trades}
              bids={activeBids}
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
            <div className="flex flex-col gap-4">
              <AuthBanner
                user={user}
                authReady={authReady}
                isAdmin={isAdmin}
                signingIn={signingIn}
                onSignIn={() => {
                  void handleSignIn();
                }}
                onSignOut={() => {
                  void handleSignOut();
                }}
              />
              <RequestsView
                bids={activeBids}
                trades={trades}
                feePercent={platformConfig.feePercent}
                adminName={platformConfig.adminName}
                adminPhone={platformConfig.adminPhone}
                adminVodafoneCash={platformConfig.adminVodafoneCash}
                onOpenBidSheet={handleOpenBidSheet}
                onWithdrawBid={(bidId) => {
                  void handleWithdrawBid(bidId);
                }}
                onAcceptBid={(bidId) => {
                  void handleAcceptBid(bidId);
                }}
                onCompleteBid={(bidId, paymentMethod, settledNote) => {
                  void handleCompleteBid(bidId, paymentMethod, settledNote);
                }}
                onTrackOnMap={handleTrackOnMap}
                onGoToJobs={() => handleSelectTab('jobs')}
              />
            </div>
          )}

          {activeTab === 'map' && (
            <TrackingMapView
              jobs={jobs}
              bids={activeBids}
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
            <div className="flex flex-col gap-4">
              <AuthBanner
                user={user}
                authReady={authReady}
                isAdmin={isAdmin}
                signingIn={signingIn}
                onSignIn={() => {
                  void handleSignIn();
                }}
                onSignOut={() => {
                  void handleSignOut();
                }}
              />

              {isAdmin && (
                <div
                  role="tablist"
                  aria-label="أقسام الإدارة والمحفظة"
                  className="grid grid-cols-2 gap-2 p-1 rounded-[14px] bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={walletSubView === 'ledger'}
                    onClick={() => setWalletSubView('ledger')}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-[10px] font-body font-bold text-[13px] cursor-pointer transition-colors ${
                      walletSubView === 'ledger'
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <WalletIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>المحفظة والرسوم</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={walletSubView === 'subscribers'}
                    onClick={() => setWalletSubView('subscribers')}
                    className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-[10px] font-body font-bold text-[13px] cursor-pointer transition-colors ${
                      walletSubView === 'subscribers'
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>المشتركون ({subscribers.length})</span>
                  </button>
                </div>
              )}

              {isAdmin && walletSubView === 'subscribers' ? (
                <SubscribersView
                  subscribers={subscribers}
                  subscriptions={allSubscriptions}
                  fees={cloudFees}
                  trades={trades}
                  adminEmail={ADMIN_EMAIL}
                  onSaveSubscription={handleSaveSubscription}
                />
              ) : (
                <WalletView
                  transactions={activeTransactions}
                  vodafoneCashNumber={settings.vodafoneCashNumber}
                  vodafoneCashEnabled={settings.vodafoneCashEnabled}
                  onSaveVodafoneCash={handleSaveVodafoneCash}
                  onWithdraw={(payload) => {
                    void handleWithdrawFunds(payload);
                  }}
                  isSignedIn={isVerifiedSignedIn}
                  isAdmin={isAdmin}
                  platformConfig={platformConfig}
                  fees={cloudFees}
                  onSignIn={() => {
                    void handleSignIn();
                  }}
                  onUpdateConfig={handleUpdatePlatformConfig}
                  onUpdateFeeNote={handleUpdateFeeNote}
                  onAdminSettleFee={handleAdminSettleFee}
                />
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="flex flex-col gap-4">
              <AuthBanner
                user={user}
                authReady={authReady}
                isAdmin={isAdmin}
                signingIn={signingIn}
                onSignIn={() => {
                  void handleSignIn();
                }}
                onSignOut={() => {
                  void handleSignOut();
                }}
              />
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setWalletSubView('subscribers');
                    handleSelectTab('wallet');
                  }}
                  className="w-full rounded-[16px] p-4 bg-light-secondary-container/50 dark:bg-dark-secondary-container/35 border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3 text-right cursor-pointer hover:opacity-95 transition-opacity"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col">
                      <span className="font-title font-bold text-[15px] text-light-on-surface dark:text-dark-on-surface">
                        إدارة المشتركين وتفاصيل الاشتراكات ({subscribers.length})
                      </span>
                      <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        عرض جميع الحرفيين، بيانات التواصل، الباقات، التواريخ، والرسوم
                      </span>
                    </div>
                  </div>
                </button>
              )}
              {isVerifiedSignedIn && (
                <MySubscriptionCard
                  subscription={mySubscription}
                  phone={userPhone}
                  onSavePhone={handleSaveMyPhone}
                />
              )}
              <PWAInstallButton variant="banner" />
              <SettingsView
                settings={settings}
                trades={trades}
                onAddTrade={handleAddTrade}
                onDeleteTrade={handleDeleteTrade}
                onSaveSettings={handleSaveSettings}
                onSaveVodafoneCash={handleSaveVodafoneCash}
                onToggleDarkMode={handleToggleDarkMode}
              />
            </div>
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
              ? activeBids.find(
                  (b) => b.jobId === applyingJob.id && b.status !== 'rejected'
                )
              : undefined
          }
          onClose={() => setApplyingJob(null)}
          onSubmitBid={(payload) => {
            void handleSubmitBid(payload);
          }}
          onWithdrawBid={(bidId) => {
            void handleWithdrawBid(bidId);
          }}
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

        <OfflineIndicator />

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 lg:bottom-6 inset-x-0 z-50 flex justify-center px-5 pointer-events-none"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-light-inverse-surface dark:bg-dark-surface-container-highest text-light-inverse-on-surface dark:text-dark-on-surface shadow-lg font-body font-medium text-[13px] animate-fade-in">
              {toast.includes('رسوم') ? (
                <Receipt
                  className="w-4 h-4 text-light-inverse-primary dark:text-dark-primary shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-4 h-4 text-light-inverse-primary dark:text-dark-primary shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{toast}</span>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
