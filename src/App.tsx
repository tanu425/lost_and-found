import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { DetailsModal } from './components/DetailsModal';
import { LoginView } from './components/LoginView';
import { PhotoLightbox } from './components/PhotoLightbox';
import { ReportModal } from './components/ReportModal';
import { StudentHome } from './components/StudentHome';
import { ToastStack } from './components/Toast';
import { api, isApiConfigured } from './lib/api';
import { parseRouteHash } from './lib/utils';
import { POLL_INTERVAL_MS } from './types';
import type {
  AdminItem,
  CampusItem,
  FeedFilters,
  ItemType,
  ToastMessage,
  ToastTone,
} from './types';

const STUDENT_STORAGE_KEY = 'clf_student_id';

function readStoredStudentId(): string | null {
  try {
    const value = window.sessionStorage.getItem(STUDENT_STORAGE_KEY);
    return value ? value.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredStudentId(studentId: string | null): void {
  try {
    if (studentId) {
      window.sessionStorage.setItem(STUDENT_STORAGE_KEY, studentId);
    } else {
      window.sessionStorage.removeItem(STUDENT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

const DEFAULT_FILTERS: FeedFilters = {
  query: '',
  type: 'all',
  category: '',
  location: '',
  date: '',
  status: 'all',
};

export default function App() {
  const initialRoute = useMemo(() => parseRouteHash(window.location.hash), []);

  const [studentId, setStudentId] = useState<string | null>(() =>
    initialRoute.kind === 'admin' ? null : readStoredStudentId(),
  );
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [loginMode, setLoginMode] = useState<'student' | 'admin'>(
    initialRoute.kind === 'admin' ? 'admin' : 'student',
  );
  const [pendingItemId, setPendingItemId] = useState<string | null>(
    initialRoute.kind === 'item' ? initialRoute.id : null,
  );

  const [items, setItems] = useState<CampusItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [refreshingItems, setRefreshingItems] = useState(false);
  const [itemsError, setItemsError] = useState('');

  const [adminItems, setAdminItems] = useState<AdminItem[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [refreshingAdmin, setRefreshingAdmin] = useState(false);
  const [adminError, setAdminError] = useState('');

  const [filters, setFilters] = useState<FeedFilters>(DEFAULT_FILTERS);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState<ItemType>('lost');

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [focusComments, setFocusComments] = useState(false);

  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  const studentReqSeqRef = useRef(0);
  const adminReqSeqRef = useRef(0);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (tone: ToastTone, text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, text }]);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 4000);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    return () => {
      for (const timer of toastTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      toastTimersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const route = parseRouteHash(window.location.hash);
      if (route.kind === 'admin') {
        if (!adminKey) {
          setLoginMode('admin');
          setStudentId(null);
        }
      } else if (route.kind === 'item') {
        if (studentId && !adminKey) {
          setSelectedItemId(route.id);
          setFocusComments(false);
          setPendingItemId(null);
        } else if (!adminKey) {
          setPendingItemId(route.id);
          setLoginMode('student');
        }
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [adminKey, studentId]);

  const fetchStudentItems = useCallback(
    async (activeStudentId: string, silent = false) => {
      if (!isApiConfigured()) return;
      const seq = ++studentReqSeqRef.current;

      if (silent) {
        setRefreshingItems(true);
      } else {
        setLoadingItems(true);
      }

      try {
        const res = await api.list(activeStudentId);
        // Ignore stale responses
        if (seq !== studentReqSeqRef.current) return;

        if (!res.ok) {
          setItemsError(res.error || 'Could not load items.');
          if (silent) return;
          return;
        }
        setItemsError('');
        setItems(res.items ?? []);
      } catch {
        // Ignore aborted requests
      } finally {
        if (seq === studentReqSeqRef.current) {
          setLoadingItems(false);
          setRefreshingItems(false);
        }
      }
    },
    [],
  );

  const fetchAdminItems = useCallback(
    async (activeKey: string, silent = false) => {
      if (!isApiConfigured()) return;
      const seq = ++adminReqSeqRef.current;

      if (silent) {
        setRefreshingAdmin(true);
      } else {
        setLoadingAdmin(true);
      }

      try {
        const res = await api.adminList(activeKey);
        if (seq !== adminReqSeqRef.current) return;

        if (!res.ok) {
          setAdminError(res.error || 'Could not load admin items.');
          return;
        }
        setAdminError('');
        setAdminItems(res.items ?? []);
      } catch {
        // Ignore aborted requests
      } finally {
        if (seq === adminReqSeqRef.current) {
          setLoadingAdmin(false);
          setRefreshingAdmin(false);
        }
      }
    },
    [],
  );

  // Initial student list load
  useEffect(() => {
    if (!studentId || adminKey) return;
    void fetchStudentItems(studentId, false);
  }, [studentId, adminKey, fetchStudentItems]);

  // 30s visibility-aware polling for student feed
  useEffect(() => {
    if (!studentId || adminKey) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void fetchStudentItems(studentId, true);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void fetchStudentItems(studentId, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [studentId, adminKey, fetchStudentItems]);

  // 30s visibility-aware polling for admin panel
  useEffect(() => {
    if (!adminKey) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void fetchAdminItems(adminKey, true);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine !== false) {
        void fetchAdminItems(adminKey, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [adminKey, fetchAdminItems]);

  // Open deep-linked #item-ID after student signs in and items load
  useEffect(() => {
    if (!studentId || !pendingItemId || loadingItems) return;
    if (items.length === 0 && itemsError) return;

    const exists = items.some((item) => item.id === pendingItemId);
    if (exists) {
      setSelectedItemId(pendingItemId);
      setFocusComments(false);
      setPendingItemId(null);
    } else if (items.length > 0) {
      setPendingItemId(null);
      showToast('info', 'The shared item could not be found.');
      if (window.location.hash.startsWith('#item-')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  }, [studentId, pendingItemId, items, loadingItems, itemsError, showToast]);

  const selectedItem = useMemo(
    () => (selectedItemId ? items.find((i) => i.id === selectedItemId) ?? null : null),
    [items, selectedItemId],
  );

  const handleStudentLogin = (normalizedId: string) => {
    writeStoredStudentId(normalizedId);
    setAdminKey(null);
    setAdminItems([]);
    setStudentId(normalizedId);
    showToast('success', 'Signed in successfully.');
  };

  const handleAdminLogin = (key: string, initialItems: AdminItem[]) => {
    setStudentId(null);
    setItems([]);
    setSelectedItemId(null);
    setAdminKey(key);
    setAdminItems(initialItems);
    setAdminError('');
    setLoadingAdmin(false);
    if (window.location.hash !== '#admin') {
      window.history.replaceState(null, '', '#admin');
    }
    showToast('success', 'Admin panel unlocked.');
  };

  const handleStudentLogout = () => {
    writeStoredStudentId(null);
    studentReqSeqRef.current += 1;
    setStudentId(null);
    setItems([]);
    setItemsError('');
    setSelectedItemId(null);
    setReportOpen(false);
    setFilters(DEFAULT_FILTERS);
    setLoginMode('student');
    if (window.location.hash.startsWith('#item-')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    showToast('info', 'You have been logged out.');
  };

  const handleAdminLogout = () => {
    adminReqSeqRef.current += 1;
    setAdminKey(null);
    setAdminItems([]);
    setAdminError('');
    const stored = readStoredStudentId();
    if (stored) {
      setStudentId(stored);
    }
    setLoginMode('student');
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    showToast('info', 'Signed out of admin panel.');
  };

  const handleModeChange = (mode: 'student' | 'admin') => {
    setLoginMode(mode);
    if (mode === 'admin') {
      window.history.replaceState(null, '', '#admin');
    } else if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleToggleLike = async (item: CampusItem) => {
    if (!studentId) return;

    const optimisticLiked = !item.liked;
    const optimisticLikes = Math.max(0, item.likes + (optimisticLiked ? 1 : -1));

    setItems((prev) =>
      prev.map((current) =>
        current.id === item.id
          ? { ...current, liked: optimisticLiked, likes: optimisticLikes }
          : current,
      ),
    );

    const res = await api.like(studentId, item.id);
    if (!res.ok) {
      // Revert optimistic update on failure
      setItems((prev) =>
        prev.map((current) =>
          current.id === item.id
            ? { ...current, liked: item.liked, likes: item.likes }
            : current,
        ),
      );
      showToast('error', res.error || 'Could not update like.');
      return;
    }

    await fetchStudentItems(studentId, true);
  };

  const handleOpenDetails = (item: CampusItem, openComments = false) => {
    setSelectedItemId(item.id);
    setFocusComments(openComments);
    window.history.replaceState(null, '', `#item-${encodeURIComponent(item.id)}`);
  };

  const handleCloseDetails = () => {
    setSelectedItemId(null);
    setFocusComments(false);
    if (window.location.hash.startsWith('#item-')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleOpenReport = (type: ItemType) => {
    setReportType(type);
    setReportOpen(true);
  };

  return (
    <>
      {adminKey ? (
        <AdminPanel
          adminKey={adminKey}
          items={adminItems}
          loading={loadingAdmin}
          refreshing={refreshingAdmin}
          error={adminError}
          offline={offline}
          onRefresh={() => fetchAdminItems(adminKey, true)}
          onZoomPhoto={(src, alt) => setLightbox({ src, alt })}
          onLogout={handleAdminLogout}
          onToast={showToast}
        />
      ) : studentId ? (
        <>
          <StudentHome
            items={items}
            loading={loadingItems}
            error={itemsError}
            offline={offline}
            refreshing={refreshingItems}
            filters={filters}
            onFiltersChange={setFilters}
            onRefresh={() => void fetchStudentItems(studentId, items.length > 0)}
            onOpenReport={handleOpenReport}
            onOpenDetails={handleOpenDetails}
            onToggleLike={handleToggleLike}
            onLogout={handleStudentLogout}
            onToast={showToast}
          />

          <ReportModal
            open={reportOpen}
            initialType={reportType}
            studentId={studentId}
            onClose={() => setReportOpen(false)}
            onCreated={() => fetchStudentItems(studentId, true)}
            onToast={showToast}
          />

          <DetailsModal
            item={selectedItem}
            allItems={items}
            studentId={studentId}
            focusComments={focusComments}
            onClose={handleCloseDetails}
            onSelectItem={(item) => handleOpenDetails(item, false)}
            onZoomPhoto={(src, alt) => setLightbox({ src, alt })}
            onRefresh={() => fetchStudentItems(studentId, true)}
            onToggleLike={handleToggleLike}
            onToast={showToast}
          />
        </>
      ) : (
        <LoginView
          mode={loginMode}
          pendingItemId={pendingItemId}
          offline={offline}
          onModeChange={handleModeChange}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
        />
      )}

      <PhotoLightbox
        src={lightbox?.src ?? null}
        alt={lightbox?.alt ?? ''}
        onClose={() => setLightbox(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
