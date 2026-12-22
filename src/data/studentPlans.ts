import { AppNotification, StudentProfile, UserAccount, WaitlistEntry } from '../types';
import { CURRENT_STUDENT } from './courses';
import demoPlans from './generated/demo-plans.json';

/** 課表、預選清單與已及格科目由轉檔程式依真實開課資料產生（scripts/convert_courses.py） */
const generated = (id: keyof typeof demoPlans) => ({
  scheduleIds: demoPlans[id].scheduleIds,
  cart: demoPlans[id].cart,
  favorites: demoPlans[id].favorites,
});

/** 每位使用者各自的選課資料（課表、預選清單、收藏、學籍資料） */
export interface StudentPlan {
  profile: StudentProfile;
  scheduleIds: string[];
  cart: string[];
  favorites: string[];
  /** 額滿課程的候補登記（舊資料沒有這個欄位） */
  waitlist?: WaitlistEntry[];
  /** 通知中心（舊資料沒有這個欄位） */
  notifications?: AppNotification[];
}

/** 訪客與未登入時使用的 key */
export const GUEST_PLAN_KEY = '__guest__';

const blankProfile = (user?: UserAccount): StudentProfile => ({
  name: user?.name ?? '訪客',
  studentId: user?.studentId ?? user?.username ?? '',
  department: user?.department ?? '',
  grade: '',
  classGroup: '',
  gpa: 0,
  rank: '-',
  status: user ? '在學' : '訪客瀏覽',
  microDegree: '',
  microDegreeCredits: 0,
  microDegreeTarget: 0,
  passedCourses: [],
  email: user?.email,
  phone: user?.phone,
});

/** 訪客：空白課表 */
export const emptyPlan = (user?: UserAccount): StudentPlan => ({
  profile: blankProfile(user),
  scheduleIds: [],
  cart: [],
  favorites: [],
});

/** 示範學生的預設課表（課表不衝堂；預選清單刻意放一門衝堂或未符先修的課方便展示提醒） */
const DEMO_PLANS: Record<string, StudentPlan> = {
  // 資管系 彭國瑜
  usr_stu_1: {
    profile: CURRENT_STUDENT,
    ...generated('usr_stu_1'),
  },
  // 護理系 林季蓁
  usr_stu_2: {
    profile: {
      name: '林季蓁',
      studentId: '11112045',
      department: '護理系 四年級B班',
      grade: '四年級',
      classGroup: 'B班',
      gpa: 3.72,
      rank: '9 / 62',
      status: '在學良好',
      // 護理系查不到學校公開的學程名稱，示範「尚未申請修讀學程」的狀態
      microDegree: '',
      microDegreeCredits: 0,
      microDegreeTarget: 0,
      passedCourses: demoPlans.usr_stu_2.passedCourses,
      email: 'lin.jz@ntunhs.edu.tw',
      phone: '0928-876-543',
    },
    ...generated('usr_stu_2'),
  },
  // 生死系 葛欣妤
  usr_stu_3: {
    profile: {
      name: '葛欣妤',
      studentId: '11135012',
      department: '生死與健康心理諮商系 二年級A班',
      grade: '二年級',
      classGroup: 'A班',
      gpa: 3.91,
      rank: '3 / 48',
      status: '在學良好',
      microDegree: '殯葬學程',
      microDegreeCredits: 4, // 殯葬學程科目未公開，學分進度為示範
      microDegreeTarget: 20,
      passedCourses: demoPlans.usr_stu_3.passedCourses,
      email: 'ko.hy@ntunhs.edu.tw',
      phone: '0933-210-987',
    },
    ...generated('usr_stu_3'),
  },
  // 健管系 吳晉全
  usr_stu_4: {
    profile: {
      name: '吳晉全',
      studentId: '11141088',
      department: '健康事業管理系 三年級B班',
      grade: '三年級',
      classGroup: 'B班',
      gpa: 3.48,
      rank: '15 / 50',
      status: '在學良好',
      // 健管系查不到學校公開的學程名稱，示範「尚未申請修讀學程」的狀態
      microDegree: '',
      microDegreeCredits: 0,
      microDegreeTarget: 0,
      passedCourses: demoPlans.usr_stu_4.passedCourses,
      email: 'wu.cc@ntunhs.edu.tw',
      phone: '0955-443-322',
    },
    ...generated('usr_stu_4'),
  },
};

/** 取得使用者的預設選課資料；沒有示範資料的學生（例如新註冊帳號）從空白課表開始 */
export const defaultPlanFor = (user: UserAccount): StudentPlan =>
  DEMO_PLANS[user.id] ?? emptyPlan(user);
