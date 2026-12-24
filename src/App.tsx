import React, { useState, useEffect, useRef } from 'react';
import { randomId } from './lib/random';
import { ActiveTab, Course, ShowToast, UserAccount, StudentProfile, WaitlistEntry, AppNotification } from './types';
import { COURSES_DATA } from './data/courses';
import { StudentPlan, GUEST_PLAN_KEY, emptyPlan, defaultPlanFor } from './data/studentPlans';
import { INITIAL_USERS, DEFAULT_STUDENT_USER } from './data/users';
import { SEMESTER_LABEL } from './data/semester';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { CourseSelection } from './components/CourseSelection';
import { AutoScheduleModal } from './components/AutoScheduleModal';
import { GraduationAudit } from './components/GraduationAudit';
import { CourseDetailModal } from './components/CourseDetailModal';
import { NotificationModal } from './components/NotificationModal';
import { LoginModal } from './components/LoginModal';
import { clearToken } from './lib/mockOAuth';
import { UserProfileModal } from './components/UserProfileModal';
import { StudentAccountCenter } from './components/StudentAccountCenter';
import { AdminCourseManagement } from './components/AdminCourseManagement';
import { AdminCourseImport } from './components/AdminCourseImport';
import { AdminUserManagement } from './components/AdminUserManagement';
import { AdminAnalytics } from './components/AdminAnalytics';
import { AllocationResultModal } from './components/AllocationResultModal';
import { AllocationResult, allocate, findConflicts, formatCourseTime, seatsLeft } from './lib/schedule';
import { CampusMapModal } from './components/CampusMapModal';
import { BackfillResult, BackfillResultModal } from './components/BackfillResultModal';
import { ConfirmDropModal } from './components/ConfirmDropModal';
import { backfillBlock, blockText, initialAhead } from './lib/waitlist';
import { DisplaySettingsModal } from './components/DisplaySettingsModal';
import { ShareScheduleModal } from './components/ShareScheduleModal';
import { SharedScheduleModal } from './components/SharedScheduleModal';
import { SelectionRulesModal } from './components/SelectionRulesModal';
import { SiteFooter } from './components/SiteFooter';
import { Toast, ToastMessage } from './components/Toast';
import { DisplayPrefs, applyDisplayPrefs, isDarkTheme, loadDisplayPrefs, saveDisplayPrefs, watchSystemTheme } from './lib/display';
import { SharedSchedule, clearShareHash, parseShareHash } from './lib/shareSchedule';
import { STORAGE_KEYS, readJSON, removeItem, resetIfVersionChanged, writeJSON } from './lib/storage';

/**
 * 資料版本：修改 src/data 內的預設資料後請一併更新，
 * 瀏覽器中舊的 localStorage 快取就會被清掉，改用新的預設資料。
 */
const DATA_VERSION = '2026-12-23-courses';
const DATA_KEYS = [
  STORAGE_KEYS.coursesCatalog,
  'ntunhs_cart',
  'ntunhs_tier1',
  'ntunhs_tier2',
  'ntunhs_schedule',
  'ntunhs_student_profile',
  STORAGE_KEYS.users,
  STORAGE_KEYS.currentUser,
  'ntunhs_favorites',
  STORAGE_KEYS.userPlans,
];
resetIfVersionChanged(DATA_VERSION, DATA_KEYS);

/** 從本機讀回的登入者至少要有 id 與角色，否則改用預設帳號 */
const isUserAccount = (v: unknown): boolean =>
  typeof v === 'object' && v !== null && typeof (v as UserAccount).id === 'string' && typeof (v as UserAccount).role === 'string';

/** 舊分頁已合併到「選課」頁 */
const MERGED_TABS: ActiveTab[] = ['my-schedule', 'simulation-cart', 'conflict-resolver'];
const normalizeTab = (tab: ActiveTab): ActiveTab => (MERGED_TABS.includes(tab) ? 'search-courses' : tab);

export default function App() {
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'mobile'>('desktop');
  const semester = SEMESTER_LABEL;

  // Users & Auth state - default is strictly Student view (彭國瑜, 11124026)
  const [users, setUsers] = useState<UserAccount[]>(() =>
    readJSON<UserAccount[]>(STORAGE_KEYS.users, INITIAL_USERS, Array.isArray)
  );

  // 存成 null 代表使用者已登出；第一次開啟（沒有紀錄）才用預設的示範學生
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    readJSON<UserAccount | null>(STORAGE_KEYS.currentUser, DEFAULT_STUDENT_USER, v => v === null || isUserAccount(v))
  );

  // Current tab - default is Student Course Search
  const [currentTab, setCurrentTab] = useState<ActiveTab>(() => {
    return currentUser?.role === 'admin' ? 'admin-courses' : 'search-courses';
  });

  // 開課資料（管理者異動後存在本機）
  const [courses, setCourses] = useState<Course[]>(() =>
    readJSON<Course[]>(STORAGE_KEYS.coursesCatalog, COURSES_DATA, Array.isArray)
  );

  // 每位學生各自的課表、預選清單、收藏與學籍資料（以帳號 id 區分；訪客為空白課表）
  const [plans, setPlans] = useState<Record<string, StudentPlan>>(() => {
    const { [GUEST_PLAN_KEY]: _guest, ...saved } = readJSON<Record<string, StudentPlan>>(
      STORAGE_KEYS.userPlans,
      {},
      v => typeof v === 'object' && v !== null && !Array.isArray(v)
    );
    return saved;
  });

  const planKey = currentUser?.role === 'student' ? currentUser.id : GUEST_PLAN_KEY;
  const fallbackPlan = () => (currentUser?.role === 'student' ? defaultPlanFor(currentUser) : emptyPlan());
  const plan: StudentPlan = plans[planKey] ?? fallbackPlan();

  type Updater<T> = T | ((prev: T) => T);
  const updatePlan = <K extends keyof StudentPlan>(field: K, value: Updater<StudentPlan[K]>) => {
    setPlans(prev => {
      const current = prev[planKey] ?? fallbackPlan();
      const next =
        typeof value === 'function' ? (value as (p: StudentPlan[K]) => StudentPlan[K])(current[field]) : value;
      return { ...prev, [planKey]: { ...current, [field]: next } };
    });
  };

  const studentProfile = plan.profile;
  const cart = plan.cart;
  const scheduleIds = plan.scheduleIds;
  const favorites = plan.favorites;
  const setStudentProfile = (v: Updater<StudentProfile>) => updatePlan('profile', v);
  const setCart = (v: Updater<string[]>) => updatePlan('cart', v);
  const setScheduleIds = (v: Updater<string[]>) => updatePlan('scheduleIds', v);
  const setFavorites = (v: Updater<string[]>) => updatePlan('favorites', v);
  const waitlist: WaitlistEntry[] = plan.waitlist ?? [];
  const setWaitlist = (v: Updater<WaitlistEntry[]>) =>
    updatePlan('waitlist', prev => (typeof v === 'function' ? v(prev ?? []) : v));
  const notifications: AppNotification[] = plan.notifications ?? [];
  const unreadCount = notifications.filter(n => !n.read).length;
  /** 新增一則通知（每位學生各自保存，最多留 20 則） */
  const notify = (n: Omit<AppNotification, 'id' | 'at' | 'read'>) =>
    updatePlan('notifications', prev =>
      [{ ...n, id: `n${Date.now()}${randomId(4)}`, at: new Date().toISOString() }, ...(prev ?? [])].slice(0, 20)
    );
  const markAllNotificationsRead = () =>
    updatePlan('notifications', prev => (prev ?? []).map(n => (n.read ? n : { ...n, read: true })));

  // Modal inspection states
  const [inspectingCourse, setInspectingCourse] = useState<Course | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  /** 需要登入才能繼續時，在登入視窗說明原因 */
  const [loginReason, setLoginReason] = useState('');
  const openLogin = (reason = '') => {
    setLoginReason(reason);
    setIsLoginModalOpen(true);
  };
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [allocationResults, setAllocationResults] = useState<AllocationResult[] | null>(null);
  const [mapCourse, setMapCourse] = useState<Course | null>(null);
  const [backfillResult, setBackfillResult] = useState<BackfillResult | null>(null);

  // Persistence to local storage
  useEffect(() => {
    writeJSON(STORAGE_KEYS.users, users);
  }, [users]);

  useEffect(() => {
    writeJSON(STORAGE_KEYS.currentUser, currentUser);
  }, [currentUser]);

  useEffect(() => {
    const { [GUEST_PLAN_KEY]: _guest, ...saved } = plans;
    writeJSON(STORAGE_KEYS.userPlans, saved);
  }, [plans]);

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast: ShowToast = (text, kind = 'success') => {
    setToast({ text, kind });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), kind === 'error' ? 5000 : 3200);
  };

  useEffect(() => {
    // 課程資料較大，容量不足時提醒管理者異動不會保留
    if (!writeJSON(STORAGE_KEYS.coursesCatalog, courses)) {
      showToast('本機儲存空間不足，課程異動只在這次瀏覽有效', 'error');
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- 只在課程資料變更時寫入
  }, [courses]);

  // 顯示設定：深色模式與字級
  const [displayPrefs, setDisplayPrefs] = useState<DisplayPrefs>(loadDisplayPrefs);
  const [isDisplayOpen, setIsDisplayOpen] = useState(false);
  const displayRef = useRef(displayPrefs);
  displayRef.current = displayPrefs;
  useEffect(() => {
    applyDisplayPrefs(displayPrefs);
    saveDisplayPrefs(displayPrefs);
  }, [displayPrefs]);
  useEffect(() => watchSystemTheme(() => displayRef.current), []);

  // 分享課表：自己分享的視窗，以及打開同學連結（網址 #share=…）時的檢視
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [sharedSchedule, setSharedSchedule] = useState<SharedSchedule | null>(() => parseShareHash(window.location.hash));
  useEffect(() => {
    const onHash = () => {
      const parsed = parseShareHash(window.location.hash);
      if (parsed) setSharedSchedule(parsed);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const closeShared = () => {
    setSharedSchedule(null);
    clearShareHash();
  };
  const handleAddSharedToCart = (ids: string[]) => {
    const fresh = ids.filter(id => !cart.includes(id) && !scheduleIds.includes(id));
    if (fresh.length === 0) return;
    setCart([...cart, ...fresh]);
    showToast(fresh.length === 1 ? '已加入預選' : `已把 ${fresh.length} 門課加入預選`);
  };

  // 一鍵自動排課：套用後記住原本的預選清單，在使用者再改動預選之前都可以復原
  const [isAutoScheduleOpen, setIsAutoScheduleOpen] = useState(false);
  const [autoScheduleUndo, setAutoScheduleUndo] = useState<{ planKey: string; before: string[]; after: string[] } | null>(null);
  const canUndoAutoSchedule = autoScheduleUndo?.planKey === planKey && autoScheduleUndo.after.join() === cart.join();
  const handleApplyAutoSchedule = (ids: string[], planLabel: string) => {
    setAutoScheduleUndo({ planKey, before: cart, after: ids });
    setCart(ids);
    setIsAutoScheduleOpen(false);
    showToast(`已套用「${planLabel}」，預選清單有 ${ids.length} 門課`);
  };
  const handleUndoAutoSchedule = () => {
    if (!autoScheduleUndo) return;
    setCart(autoScheduleUndo.before);
    setAutoScheduleUndo(null);
    showToast('已還原成原本的預選清單');
  };

  // 從畢業審查跳到選課頁時要預先套用的修別篩選；手動切換分頁時清除
  const [pendingCategory, setPendingCategory] = useState<'全部' | '通識'>('全部');

  // 手機預覽框有自己的捲軸，換頁時和視窗一起回到頂端
  const frameRef = useRef<HTMLDivElement>(null);
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (frameRef.current) frameRef.current.scrollTop = 0;
  };

  const goToTab = (tab: ActiveTab) => {
    setPendingCategory('全部');
    setCurrentTab(normalizeTab(tab));
    scrollToTop();
  };

  // Auth & Role handling
  const handleLogin = (user: UserAccount, message: string) => {
    const signedIn: UserAccount = { ...user, lastLogin: new Date().toLocaleString('sv-SE').slice(0, 16) };
    setUsers(prev => prev.map(u => (u.id === user.id ? signedIn : u)));

    // 訪客先挑好課再登入時，把預選的課帶進學生自己的預選清單
    let carried = 0;
    if (!currentUser && user.role === 'student' && cart.length > 0) {
      const own = plans[user.id] ?? defaultPlanFor(user);
      const fresh = cart.filter(id => !own.cart.includes(id) && !own.scheduleIds.includes(id));
      carried = fresh.length;
      setPlans(prev => {
        const { [GUEST_PLAN_KEY]: _guest, ...rest } = prev;
        return { ...rest, [user.id]: { ...own, cart: [...own.cart, ...fresh] } };
      });
    }

    setCurrentUser(signedIn);
    setCurrentTab(user.role === 'admin' ? 'admin-courses' : 'search-courses');
    showToast(carried > 0 ? `${message}，剛才預選的 ${carried} 門課已經帶進來` : message);
  };

  const handleLogout = () => {
    clearToken();
    setCurrentUser(null);
    // 訪客每次都從空白課表開始
    setPlans(prev => {
      const { [GUEST_PLAN_KEY]: _guest, ...rest } = prev;
      return rest;
    });
    setCurrentTab('search-courses');
    showToast('已登出，目前是訪客瀏覽');
  };

  const handleRegisterUser = (newUser: UserAccount) => {
    setUsers(prev => [newUser, ...prev]);
  };

  /** 展示用：直接換成另一種身分的示範帳號 */
  const switchToRole = (role: UserAccount['role']) => {
    // 換身分時清掉前一個身分的 SSO 權杖，避免帶著舊權限
    clearToken();
    const demoUser = INITIAL_USERS.find(u => u.role === role)!;
    const candidates = users.filter(u => u.role === role && u.status === 'active');
    const user = candidates.find(u => u.id === demoUser.id) ?? candidates[0] ?? demoUser;
    handleLogin(user, `已切換為${role === 'admin' ? '課程管理者' : '學生'}：${user.name}（${user.department}）`);
  };
  const handleQuickSwitchRole = () => switchToRole(currentUser?.role === 'student' ? 'admin' : 'student');

  /** 送出登記、候補這類動作需要學生身分；訪客先請他登入，預選的課會帶進登入後的帳號 */
  const requireStudent = (action: string): boolean => {
    if (currentUser?.role === 'student') return true;
    if (currentUser) showToast(`管理者帳號不能${action}，請切換成學生身分`, 'error');
    else openLogin(`登入學生帳號後才能${action}，你預選的課會保留。`);
    return false;
  };

  // Course Management CRUD Callbacks
  const handleAddCourse = (newCourse: Course) => {
    setCourses(prev => [newCourse, ...prev]);
  };

  const handleUpdateCourse = (updatedCourse: Course) => {
    setCourses(prev => prev.map(c => c.id === updatedCourse.id ? updatedCourse : c));
  };

  const handleDeleteCourse = (courseId: string) => {
    setCourses(prev => prev.filter(c => c.id !== courseId));
    // 從所有學生的課表、預選清單與收藏移除
    setPlans(prev =>
      Object.fromEntries(
        Object.entries(prev).map(([key, p]) => [
          key,
          {
            ...p,
            cart: p.cart.filter(id => id !== courseId),
            scheduleIds: p.scheduleIds.filter(id => id !== courseId),
            favorites: p.favorites.filter(id => id !== courseId),
            waitlist: (p.waitlist ?? []).filter(w => w.courseId !== courseId),
          },
        ])
      )
    );
  };

  /** 批次匯入：代碼相同的覆蓋，其餘加在最前面 */
  const handleImportCourses = (incoming: Course[]) => {
    setCourses(prev => {
      const incomingById = new Map(incoming.map(c => [c.id, c]));
      const existingIds = new Set(prev.map(c => c.id));
      return [...incoming.filter(c => !existingIds.has(c.id)), ...prev.map(c => incomingById.get(c.id) ?? c)];
    });
  };

  // User Accounts Management Callbacks
  const handleAddUser = (user: UserAccount) => {
    setUsers(prev => [user, ...prev]);
  };

  const handleUpdateUser = (updatedUser: UserAccount) => {
    setUsers(prev => prev.map(u => (u.id === updatedUser.id ? updatedUser : u)));
    if (currentUser?.id === updatedUser.id) setCurrentUser(updatedUser);
    if (updatedUser.role !== 'student') return;
    // 學籍資料裡也有姓名、系所和聯絡方式，一起更新
    const { name, department, email, phone, username, studentId = username } = updatedUser;
    setPlans(prev => {
      const own = prev[updatedUser.id] ?? defaultPlanFor(updatedUser);
      return { ...prev, [updatedUser.id]: { ...own, profile: { ...own.profile, name, department, email, phone, studentId } } };
    });
  };

  const handleDeleteUser = (userId: string) => {
    const target = users.find(u => u.id === userId);
    setUsers(prev => prev.filter(u => u.id !== userId));
    // 帳號刪除後，課表、個人資料和搜尋紀錄（以學號區分）也一起刪掉
    setPlans(prev => {
      const { [userId]: _deleted, ...rest } = prev;
      return rest;
    });
    const studentId = plans[userId]?.profile.studentId ?? target?.studentId;
    if (studentId) removeItem(STORAGE_KEYS.recentSearches(studentId));
  };

  // Student Cart & Schedule Actions（購物車陣列順序 = 志願序）
  const handleToggleCart = (courseId: string) => {
    if (cart.includes(courseId)) {
      setCart(cart.filter(id => id !== courseId));
      showToast('已移出預選清單');
      return;
    }
    const target = courses.find(c => c.id === courseId);
    setCart([...cart, courseId]);
    if (!target) return;
    const planned = courses.filter(c => scheduleIds.includes(c.id) || cart.includes(c.id));
    const clashes = findConflicts(target, planned);
    if (clashes.length > 0) {
      showToast(`已加入預選，但與 ${clashes.map(c => `《${c.name}》`).join('、')} 衝堂`, 'info');
    } else {
      showToast(`已加入預選：《${target.name}》`);
    }
  };

  const handleToggleFavorite = (courseId: string) => {
    if (favorites.includes(courseId)) {
      setFavorites(favorites.filter(id => id !== courseId));
      showToast('已從收藏移除');
    } else {
      setFavorites([...favorites, courseId]);
      showToast('已加入收藏');
    }
  };

  // 退選前先跳出確認視窗，按「確定退選」才真的退選
  const [confirmDropId, setConfirmDropId] = useState<string | null>(null);
  const confirmDropCourse = confirmDropId ? courses.find(c => c.id === confirmDropId) : undefined;
  const handleDropCourse = (courseId: string) => setConfirmDropId(courseId);

  const dropCourse = (courseId: string) => {
    const target = courses.find(c => c.id === courseId);
    setScheduleIds(scheduleIds.filter(id => id !== courseId));
    if (!target) return;
    const wasFull = seatsLeft(target) === 0;
    // 退選釋出名額：已選人數 -1；原本額滿的課則立刻由候補第 1 位同學遞補，人數不變（模擬）
    if (wasFull) {
      showToast(`已退選《${target.name}》，釋出的名額已由候補第 1 位同學自動遞補`);
      notify({ kind: 'info', title: '退選完成', desc: `《${target.name}》已從課表移除，釋出的名額由候補第 1 位同學遞補。`, tab: 'search-courses', actionText: '查看課表' });
      return;
    }
    setCourses(prev => prev.map(c => (c.id === courseId ? { ...c, enrolled: Math.max(0, c.enrolled - 1) } : c)));
    showToast(`已退選《${target.name}》，名額已釋出（已選人數 ${target.enrolled - 1}/${target.capacity}）`);
    notify({ kind: 'info', title: '退選完成', desc: `《${target.name}》已從課表移除，目前已選人數 ${target.enrolled - 1}/${target.capacity}。`, tab: 'search-courses', actionText: '查看課表' });
  };

  /** FR-07：額滿課程加入／取消候補 */
  const handleToggleWaitlist = (courseId: string) => {
    if (!requireStudent('登記候補')) return;
    const target = courses.find(c => c.id === courseId);
    if (!target) return;
    if (waitlist.some(w => w.courseId === courseId)) {
      setWaitlist(waitlist.filter(w => w.courseId !== courseId));
      showToast(`已取消《${target.name}》的候補`);
      return;
    }
    if (seatsLeft(target) > 0) {
      showToast('這門課還有名額，請直接預選', 'info');
      return;
    }
    const ahead = initialAhead(courseId, studentProfile.studentId || planKey);
    setWaitlist([...waitlist, { courseId, ahead, joinedAt: new Date().toISOString() }]);
    showToast(`已加入《${target.name}》候補，目前為候補第 ${ahead + 1} 位`);
    notify({ kind: 'info', title: '已登記候補', desc: `《${target.name}》目前額滿，您是候補第 ${ahead + 1} 位。有人退選時會依順位自動遞補。`, tab: 'search-courses', actionText: '查看候補' });
  };

  /** 模擬有同學退選釋出 1 個名額：候補第 1 位自動遞補 */
  const handleSimulateRelease = (courseId: string) => {
    const entry = waitlist.find(w => w.courseId === courseId);
    const target = courses.find(c => c.id === courseId);
    if (!entry || !target) return;
    if (entry.ahead > 0) {
      setWaitlist(waitlist.map(w => (w.courseId === courseId ? { ...w, ahead: w.ahead - 1 } : w)));
      notify({ kind: 'info', title: '候補順位更新', desc: `《${target.name}》候補順位由第 ${entry.ahead + 1} 位升至第 ${entry.ahead} 位。`, tab: 'search-courses', actionText: '查看候補' });
      showToast(
        entry.ahead - 1 === 0
          ? `《${target.name}》釋出 1 個名額，已由前一位同學遞補。您現在是候補第 1 位！`
          : `《${target.name}》釋出 1 個名額，已由候補第 1 位遞補。您前進到第 ${entry.ahead} 位`
      );
      return;
    }
    // 輪到自己：檢查衝堂、學分上限與先修後自動放進課表
    const schedule = courses.filter(c => scheduleIds.includes(c.id));
    const block = backfillBlock(target, schedule, studentProfile);
    setWaitlist(waitlist.filter(w => w.courseId !== courseId));
    if (block) {
      setBackfillResult({ course: target, accepted: false, reason: blockText(block) });
      notify({ kind: 'warning', title: '候補遞補未成功', desc: `輪到您遞補《${target.name}》，但無法加入課表（${blockText(block)}），名額已讓給下一位。`, tab: 'search-courses', actionText: '查看課表' });
      return;
    }
    setScheduleIds([...scheduleIds, courseId]);
    setCart(cart.filter(id => id !== courseId));
    setBackfillResult({ course: target, accepted: true });
    notify({ kind: 'success', title: '候補遞補成功', desc: `《${target.name}》已自動加入您的課表（${formatCourseTime(target)}）。`, tab: 'search-courses', actionText: '查看課表' });
  };

  /** 模擬送出登記：依志願序電腦分發，未分發的課保留在預選清單 */
  const handleSubmitCart = () => {
    if (!requireStudent('送出登記')) return;
    const byId = new Map(courses.map(c => [c.id, c]));
    const schedule = scheduleIds.map(id => byId.get(id)).filter((c): c is Course => !!c);
    const registering = cart
      .filter(id => !scheduleIds.includes(id))
      .map(id => byId.get(id))
      .filter((c): c is Course => !!c);
    const { results, accepted } = allocate(registering, schedule, studentProfile);
    const newIds = new Set(results.filter(r => r.outcome === 'accepted').map(r => r.course.id));

    setScheduleIds(accepted.map(c => c.id));
    setCart(cart.filter(id => !newIds.has(id)));
    setCourses(prev => prev.map(c => (newIds.has(c.id) ? { ...c, enrolled: c.enrolled + 1 } : c)));
    setAllocationResults(results);
    if (results.length) {
      const ok = results.filter(r => r.outcome === 'accepted').length;
      notify({
        kind: ok === results.length ? 'success' : 'warning',
        title: '模擬分發結果',
        desc: `登記 ${results.length} 門，分發成功 ${ok} 門${ok < results.length ? `，${results.length - ok} 門未分發，已保留在預選清單` : ''}。`,
        tab: 'search-courses',
        actionText: '查看課表',
      });
    }
  };

  // Derived objects for student timetable
  const scheduleCourses = courses.filter(c => scheduleIds.includes(c.id));
  const cartCourses = courses.filter(c => cart.includes(c.id));

  return (
    <div
      className={`min-h-screen bg-surface text-on-surface flex flex-col font-sans transition ${
        deviceMode === 'mobile' ? 'items-center bg-slate-900 py-0 sm:py-6 px-0 sm:px-4' : ''
      }`}
    >
      <div
        ref={frameRef}
        className={`w-full flex flex-col ${
          deviceMode === 'mobile'
            ? 'phone-preview max-w-[430px] min-h-screen sm:min-h-0 sm:h-[calc(100vh-3rem)] bg-surface rounded-none sm:rounded-[36px] shadow-2xl overflow-y-auto border-0 sm:border-[8px] sm:border-slate-800 relative'
            : 'max-w-full min-h-screen'
        }`}
      >
        {/* Main Header */}
        <Header
          currentTab={currentTab}
          onSelectTab={goToTab}
          currentUser={currentUser}
          semester={semester}
          deviceMode={deviceMode}
          onToggleDeviceMode={() => {
            setDeviceMode(deviceMode === 'desktop' ? 'mobile' : 'desktop');
            showToast(deviceMode === 'desktop' ? '已切換為手機視圖預覽模式' : '已切換為桌面工作台模式');
          }}
          unreadCount={unreadCount}
          onOpenNotifications={() => setIsNotificationOpen(true)}
          onOpenLogin={() => openLogin()}
          onOpenUserProfile={() => setIsUserProfileModalOpen(true)}
          onQuickSwitchRole={handleQuickSwitchRole}
          onLogout={handleLogout}
          onOpenDisplaySettings={() => setIsDisplayOpen(true)}
          isDark={isDarkTheme(displayPrefs.theme)}
        />

        {/* Content View Container */}
        <main
          className={`flex-1 w-full pb-10 xl:pb-16 ${
            deviceMode === 'mobile' 
              ? 'pt-4 px-3' 
              : currentUser?.role === 'admin'
                ? 'pt-28 sm:pt-32 xl:pt-24 px-3 sm:px-6 xl:px-10 max-w-[1680px] mx-auto'
                : 'pt-20 sm:pt-24 xl:pt-24 px-3 sm:px-6 xl:px-10 max-w-[1680px] mx-auto'
          }`}
        >
          {/* ========================================= */}
          {/* 課程管理者 View Tabs                      */}
          {/* ========================================= */}

          {currentTab === 'admin-courses' && (
            <AdminCourseManagement
              courses={courses}
              onAddCourse={handleAddCourse}
              onUpdateCourse={handleUpdateCourse}
              onDeleteCourse={handleDeleteCourse}
              onViewCourseDetail={course => setInspectingCourse(course)}
              showToast={showToast}
            />
          )}

          {currentTab === 'admin-import' && (
            <AdminCourseImport
              currentCourses={courses}
              onImport={handleImportCourses}
              showToast={showToast}
            />
          )}

          {currentTab === 'admin-users' && (
            <AdminUserManagement
              users={users}
              currentUser={currentUser}
              onAddUser={handleAddUser}
              onUpdateUser={handleUpdateUser}
              onDeleteUser={handleDeleteUser}
              showToast={showToast}
            />
          )}

          {currentTab === 'admin-analytics' && (
            <AdminAnalytics
              courses={courses}
              onViewCourseDetail={course => setInspectingCourse(course)}
            />
          )}

          {/* ========================================= */}
          {/* 學生 View Tabs                            */}
          {/* ========================================= */}

          {currentTab === 'search-courses' && (
            <CourseSelection
              key={planKey}
              courses={courses}
              student={studentProfile}
              semester={semester}
              scheduleIds={scheduleIds}
              cart={cart}
              favorites={favorites}
              compact={deviceMode === 'mobile'}
              onShareSchedule={() => setIsShareOpen(true)}
              onAutoSchedule={() => setIsAutoScheduleOpen(true)}
              onUndoAutoSchedule={canUndoAutoSchedule ? handleUndoAutoSchedule : undefined}
              initialCategory={pendingCategory}
              onToggleCart={handleToggleCart}
              onReorderCart={setCart}
              onToggleFavorite={handleToggleFavorite}
              onDropCourse={handleDropCourse}
              onSubmitCart={handleSubmitCart}
              onViewCourseDetail={course => setInspectingCourse(course)}
              waitlist={waitlist}
              onToggleWaitlist={handleToggleWaitlist}
              onSimulateRelease={handleSimulateRelease}
              onOpenMap={course => setMapCourse(course)}
            />
          )}

          {currentTab === 'graduation-audit' && (
            <GraduationAudit
              student={studentProfile}
              scheduleCourses={courses.filter(c => scheduleIds.includes(c.id))}
              cartCourses={courses.filter(c => cart.includes(c.id) && !scheduleIds.includes(c.id))}
              onFilterMissingCourses={() => {
                setPendingCategory('通識');
                setCurrentTab('search-courses');
                showToast('已套用「通識」篩選，列出可補足缺額的課程');
                scrollToTop();
              }}
              showToast={showToast}
            />
          )}

          {currentTab === 'user-profile' && (
            <StudentAccountCenter
              key={currentUser?.id ?? 'guest'}
              currentUser={currentUser}
              student={studentProfile}
              scheduleCourses={scheduleCourses}
              cartCourses={cartCourses}
              onUpdateUser={handleUpdateUser}
              onUpdateStudent={setStudentProfile}
              onOpenLogin={() => openLogin()}
              onNavigateTab={goToTab}
              onSwitchToAdmin={() => switchToRole('admin')}
              onLogout={handleLogout}
              showToast={showToast}
            />
          )}
        </main>

        <SiteFooter
          currentUser={currentUser}
          compact={deviceMode === 'mobile'}
          hasSummaryBar={currentTab === 'search-courses'}
          onOpenRules={() => setIsRulesOpen(true)}
          onOpenAccount={() => (currentUser ? setIsUserProfileModalOpen(true) : openLogin())}
          onOpenPrograms={() => goToTab('user-profile')}
          onLogout={handleLogout}
        />

        {/* Mobile Fixed Bottom Navigation (Role-Adaptive) */}
        <BottomNav
          currentTab={currentTab}
          onSelectTab={goToTab}
          cartCount={cart.length}
          userRole={currentUser?.role}
          deviceMode={deviceMode}
        />

        {/* 同學分享的課表（放在課程詳情之前，點課名開的詳情才會疊在上面） */}
        {sharedSchedule && (
          <SharedScheduleModal
            shared={sharedSchedule}
            courses={courses}
            myScheduleIds={scheduleIds}
            myCartIds={cart}
            canAdd={currentUser?.role !== 'admin'}
            onAddToCart={handleAddSharedToCart}
            onViewCourseDetail={course => setInspectingCourse(course)}
            onClose={closeShared}
          />
        )}

        {/* 要放在課程詳情之前：從排課視窗點課名時，詳情才會疊在上面 */}
        {isAutoScheduleOpen && (
          <AutoScheduleModal
            courses={courses}
            student={studentProfile}
            scheduleCourses={scheduleCourses}
            cartCourses={cart
              .filter(id => !scheduleIds.includes(id))
              .map(id => courses.find(c => c.id === id))
              .filter((c): c is Course => !!c)}
            favoriteCourses={courses.filter(c => favorites.includes(c.id) && !scheduleIds.includes(c.id))}
            compact={deviceMode === 'mobile'}
            onApply={handleApplyAutoSchedule}
            onViewCourseDetail={course => setInspectingCourse(course)}
            onClose={() => setIsAutoScheduleOpen(false)}
          />
        )}

        {/* Course Detailed Inspector Modal */}
        {inspectingCourse && (
          <CourseDetailModal
            course={inspectingCourse}
            isInCart={cart.includes(inspectingCourse.id)}
            isInSchedule={scheduleIds.includes(inspectingCourse.id)}
            onDropCourse={currentUser?.role === 'student' ? handleDropCourse : undefined}
            isFavorite={favorites.includes(inspectingCourse.id)}
            scheduleCourses={scheduleCourses}
            cartCourses={cartCourses}
            student={studentProfile}
            onToggleCart={handleToggleCart}
            onToggleFavorite={handleToggleFavorite}
            waitlistEntry={waitlist.find(w => w.courseId === inspectingCourse.id)}
            onToggleWaitlist={currentUser?.role === 'student' ? handleToggleWaitlist : undefined}
            readOnly={currentUser?.role === 'admin'}
            onOpenMap={course => setMapCourse(course)}
            onClose={() => setInspectingCourse(null)}
            showToast={showToast}
          />
        )}

        {/* Notifications Modal */}
        <NotificationModal
          isOpen={isNotificationOpen}
          notifications={notifications}
          onClose={() => {
            setIsNotificationOpen(false);
            markAllNotificationsRead();
          }}
          onNavigateTab={goToTab}
        />

        {/* Login Modal */}
        <LoginModal
          isOpen={isLoginModalOpen}
          reason={loginReason}
          onClose={() => setIsLoginModalOpen(false)}
          currentUser={currentUser}
          users={users}
          onLogin={handleLogin}
          onRegister={handleRegisterUser}
          onLogout={handleLogout}
          showToast={showToast}
        />

        {/* User Profile Modal */}
        {currentUser && (
          <UserProfileModal
            key={currentUser.id}
            isOpen={isUserProfileModalOpen}
            onClose={() => setIsUserProfileModalOpen(false)}
            currentUser={currentUser}
            onUpdateUser={handleUpdateUser}
            onLogout={handleLogout}
            showToast={showToast}
          />
        )}

        {allocationResults && (
          <AllocationResultModal results={allocationResults} onClose={() => setAllocationResults(null)} />
        )}

        {mapCourse && (
          <CampusMapModal
            course={mapCourse}
            plannedCourses={courses.filter(c => scheduleIds.includes(c.id) || cart.includes(c.id))}
            onClose={() => setMapCourse(null)}
          />
        )}

        {isDisplayOpen && (
          <DisplaySettingsModal prefs={displayPrefs} onChange={setDisplayPrefs} onClose={() => setIsDisplayOpen(false)} />
        )}

        {isShareOpen && (
          <ShareScheduleModal
            defaultName={currentUser?.role === 'student' ? currentUser.name : ''}
            scheduleCourses={scheduleCourses}
            cartCourses={courses.filter(c => cart.includes(c.id) && !scheduleIds.includes(c.id))}
            onClose={() => setIsShareOpen(false)}
            showToast={showToast}
          />
        )}


        {backfillResult && <BackfillResultModal result={backfillResult} onClose={() => setBackfillResult(null)} />}
        {confirmDropCourse && (
          <ConfirmDropModal
            course={confirmDropCourse}
            onConfirm={() => {
              dropCourse(confirmDropCourse.id);
              setConfirmDropId(null);
              setInspectingCourse(null);
            }}
            onCancel={() => setConfirmDropId(null)}
          />
        )}

        {isRulesOpen && <SelectionRulesModal onClose={() => setIsRulesOpen(false)} />}

        <Toast toast={toast} />
      </div>
    </div>
  );
}
