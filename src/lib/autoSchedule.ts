import { Course, StudentProfile } from '../types';
import { AuditCategoryKey } from '../data/graduation';
import { auditCategoryOf, buildAudit, generalAreaOf } from './audit';
import { transitionsOf } from './campus';
import { CREDIT_LIMIT, admissionChance, checkPrerequisite, coursesOverlap, seatsLeft, slotsOf } from './schedule';

/**
 * 一鍵自動排課。
 * 已選上的課固定不動，先放使用者想修的課，再用「畢業還缺的學分」把空堂補到目標學分，
 * 產生幾種不衝堂的課表。結果只由輸入決定（沒有亂數），同樣的條件每次都排出同樣的課表。
 */
export interface AutoScheduleOptions {
  /** 想修的課，順序代表優先序 */
  wantedIds: string[];
  /** 不想到校的星期（1～7） */
  avoidDays: number[];
  /** 不排第 1 節（早八） */
  noEarly: boolean;
  /** 不排晚上（第 10 節以後，與選課頁的「晚上」一致） */
  noEvening: boolean;
  /** 空堂可以用外系選修補 */
  allowOtherDepartments: boolean;
  /** 最多排到幾學分（含已選上的課），不會超過 CREDIT_LIMIT */
  maxCredits: number;
}

export type PlanKey = 'graduation' | 'compact' | 'chance';

export interface PlannedCourse {
  course: Course;
  /** 為什麼排進來，例如「補通識・社會科學」 */
  reason: string;
}

export interface UnplacedCourse {
  course: Course;
  reason: string;
}

export interface AutoPlan {
  key: PlanKey;
  label: string;
  description: string;
  /** 新排進來的課，順序即建議的志願序 */
  added: PlannedCourse[];
  /** 想修但排不進去的課 */
  unplaced: UnplacedCourse[];
  /** 含已選上的總學分 */
  credits: number;
  /** 一週要到校幾天 */
  campusDays: number;
  /** 兩門課之間的空堂節數（不含午休） */
  gapPeriods: number;
  /** 換教室來不及的次數 */
  lateTransitions: number;
  /** 新排的課平均的預估選上機率（沒有新課時為 1） */
  averageChance: number;
  /** 全部通過後距離畢業還缺的學分 */
  remainingCredits: number;
}

export interface AutoScheduleResult {
  plans: AutoPlan[];
  /** 用來補空堂的候選課程數 */
  candidateCount: number;
  /** 一種都排不出來時，想修的課各自排不進去的原因 */
  unplaced: UnplacedCourse[];
}

type AutoStudent = Pick<StudentProfile, 'studentId' | 'department' | 'grade' | 'classGroup' | 'passedCourses'>;

export const EARLY_PERIOD = 1;
export const EVENING_START = 10;
const NOON_PERIOD = 5;

/** 搜尋時每一步保留的組合數：夠大才排得到好組合，又能在一瞬間算完 */
const BEAM_WIDTH = 60;

const STRATEGIES: { key: PlanKey; label: string; description: string }[] = [
  { key: 'graduation', label: '補畢業缺額', description: '優先補必修與還缺的通識領域' },
  { key: 'compact', label: '少跑學校', description: '到校天數最少，中間的空堂也最少' },
  { key: 'chance', label: '容易選上', description: '優先挑名額充足的課' },
];

const GRADE_CHARS = '一二三四五六七';
/** 「三年級」→ 3；沒有年級資料時當作一年級 */
const gradeNumber = (grade?: string) => Math.max(1, GRADE_CHARS.indexOf(grade?.[0] || '？') + 1);
const programOf = (student: AutoStudent) => (/二技/.test(student.department ?? '') ? '二技' : '四技');
const CLASS_LETTER: Record<string, string> = { 甲: 'A', 乙: 'B', 丙: 'C', 丁: 'D' };

const HOME_RULE: Record<string, RegExp> = {
  四技: /本系四技一般生(?:大?([一二三四])(?:年級)?(以上)?)?/,
  二技: /本系二技一般生(?:大?([一二三四])(?:年級)?(以上)?)?/,
};
const OTHER_RULE: Record<string, RegExp> = {
  四技: /外系四技一般生(?:大?([一二三四])(?:年級)?(以上)?)?/,
  二技: /外系二技一般生(?:大?([一二三四])(?:年級)?(以上)?)?/,
};

/** 依課表備註的「修課限制」判斷這位學生能不能選；沒有寫限制的課視為可以 */
export const noteAllows = (note: string | undefined, program: string, grade: number, sameDepartment: boolean): boolean => {
  if (!note || !note.includes('修課限制')) return true;
  const banned = /([一二三四、]+)年級不可選/.exec(note);
  if (sameDepartment && banned?.[1].includes(GRADE_CHARS[grade - 1])) return false;
  const rule = (sameDepartment ? HOME_RULE : OTHER_RULE)[program]?.exec(note);
  if (!rule) return false;
  if (!rule[1]) return true;
  const required = GRADE_CHARS.indexOf(rule[1]) + 1;
  return rule[2] ? grade >= required : grade === required;
};

/** 實習、專題與需要書面或到系辦辦理的課，不能在網路上直接選，不拿來補空堂 */
const isManualEnrollment = (c: Course) => /實習|專題/.test(c.name) || /實習|專題製作|書面|人工|系辦|暑期/.test(c.note ?? '');

const isPhysicalEducation = (name: string) => /體育|羽球/.test(name);
/** 同名課程的不同班次只會選一班；體育一學期也只排一門 */
const groupOf = (c: Course) => (isPhysicalEducation(c.name) && auditCategoryOf(c) === 'common' ? '體育' : c.name);

/** 每一天用一個整數記錄哪些節次有課，比對衝堂只要做位元運算 */
type WeekMask = number[];
const weekMask = (courses: Course[]): WeekMask => {
  const mask: WeekMask = Array(8).fill(0);
  for (const slot of courses.flatMap(slotsOf)) for (const p of slot.periods) mask[slot.day] |= 1 << p;
  return mask;
};
const masksOverlap = (a: WeekMask, b: WeekMask) => a.some((bits, day) => (bits & b[day]) !== 0);
const mergeMasks = (a: WeekMask, b: WeekMask) => a.map((bits, day) => bits | b[day]);

const campusDaysOf = (mask: WeekMask) => mask.filter(bits => bits !== 0).length;
const gapPeriodsOf = (mask: WeekMask) => {
  let gaps = 0;
  for (const bits of mask) {
    if (!bits) continue;
    const first = 31 - Math.clz32(bits & -bits);
    const last = 31 - Math.clz32(bits);
    for (let p = first + 1; p < last; p++) if (p !== NOON_PERIOD && !(bits & (1 << p))) gaps++;
  }
  return gaps;
};

/** 這門課的時間是否符合「不排星期幾／早八／晚上」的條件 */
export const fitsTimeRules = (
  c: Course,
  { avoidDays, noEarly, noEvening }: Pick<AutoScheduleOptions, 'avoidDays' | 'noEarly' | 'noEvening'>
): boolean =>
  slotsOf(c).every(
    slot =>
      !avoidDays.includes(slot.day) &&
      !(noEarly && slot.periods.includes(EARLY_PERIOD)) &&
      !(noEvening && slot.periods.some(p => p >= EVENING_START))
  );

interface Candidate {
  course: Course;
  mask: WeekMask;
  group: string;
  category: AuditCategoryKey;
  area: string | null;
  /** 每學分的基本價值 */
  value: number;
  chance: number;
  wanted: boolean;
}

interface State {
  picks: Candidate[];
  mask: WeekMask;
  credits: number;
  /** 各類別還缺的學分，排進一門就扣掉 */
  missing: Record<AuditCategoryKey, number>;
  areaMissing: Record<string, number>;
  wantedScore: number;
  /** 補到的畢業學分價值 */
  progress: number;
  /** 補到缺額通識領域的學分 */
  areaCredits: number;
}

const scoreOf = (key: PlanKey, s: State): number => {
  const evening = s.picks.filter(p => slotsOf(p.course).some(slot => slot.periods.some(n => n >= EVENING_START))).length;
  let score = s.wantedScore + s.progress - evening;
  const chanceScore = s.picks.reduce((sum, p) => sum + (p.chance - 1) * p.course.credits, 0);
  score += chanceScore * (key === 'chance' ? 14 : 1);
  if (key === 'graduation') score += s.areaCredits * 6;
  score -= campusDaysOf(s.mask) * (key === 'compact' ? 22 : 2);
  score -= gapPeriodsOf(s.mask) * (key === 'compact' ? 4 : 0.5);
  return score;
};

const addPick = (s: State, c: Candidate): State => {
  const missing = { ...s.missing };
  const areaMissing = { ...s.areaMissing };
  const useful = Math.min(c.course.credits, missing[c.category]);
  missing[c.category] -= useful;
  const areaUseful = c.area ? Math.min(c.course.credits, areaMissing[c.area] ?? 0) : 0;
  if (c.area && areaUseful) areaMissing[c.area] -= areaUseful;
  return {
    picks: [...s.picks, c],
    mask: mergeMasks(s.mask, c.mask),
    credits: s.credits + c.course.credits,
    missing,
    areaMissing,
    wantedScore: s.wantedScore,
    progress: s.progress + useful * c.value,
    areaCredits: s.areaCredits + areaUseful,
  };
};

const stateKey = (s: State) => s.picks.map(p => p.course.id).sort().join('|');

/** 依分數保留前幾名，並去掉只是加入順序不同的重複組合 */
const keepBest = (states: State[], key: PlanKey): State[] => {
  const seen = new Set<string>();
  return states
    .map(state => ({ state, id: stateKey(state), score: scoreOf(key, state) }))
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
    .filter(({ id }) => !seen.has(id) && seen.add(id))
    .slice(0, BEAM_WIDTH)
    .map(({ state }) => state);
};

/** 在這種排法自己強調的項目上，a 是否比 b 好 */
const beats = (key: PlanKey, a: AutoPlan, b: AutoPlan): boolean => {
  if (key === 'compact') return a.campusDays < b.campusDays || (a.campusDays === b.campusDays && a.gapPeriods < b.gapPeriods);
  if (key === 'chance') return a.averageChance > b.averageChance;
  return false;
};

const CATEGORY_REASON: Record<AuditCategoryKey, string> = {
  common: '補共同必修',
  required: '補專業必修',
  elective: '補專業選修',
  general: '補博雅通識',
};

export const autoSchedule = (
  courses: Course[],
  student: AutoStudent,
  scheduleCourses: Course[],
  options: AutoScheduleOptions
): AutoScheduleResult => {
  const grade = gradeNumber(student.grade);
  const program = programOf(student);
  const classLetter = CLASS_LETTER[student.classGroup?.[0] ?? ''];
  const maxCredits = Math.min(options.maxCredits, CREDIT_LIMIT);
  const scheduleCredits = scheduleCourses.reduce((sum, c) => sum + c.credits, 0);
  const scheduleMask = weekMask(scheduleCourses);
  const taken = new Set([...(student.passedCourses ?? []), ...scheduleCourses.map(c => c.name)]);
  const takenGroups = new Set(scheduleCourses.map(groupOf));
  const audit = buildAudit(student, scheduleCourses);
  const scheduleIds = new Set(scheduleCourses.map(c => c.id));
  const byId = new Map(courses.map(c => [c.id, c]));

  const isHome = (c: Course) => !!student.department?.startsWith(c.department);
  /** 不看使用者條件，這門課現在能不能選 */
  const isOpen = (c: Course) =>
    !c.archivedSemester && slotsOf(c).length > 0 && seatsLeft(c) > 0 && checkPrerequisite(c, student).met;

  const toCandidate = (course: Course, wanted: boolean): Candidate => {
    const category = auditCategoryOf(course);
    const ownClass = isHome(course) && Number(course.grade) === grade;
    let value = { required: ownClass ? 12 : 9, common: 7, general: 6, elective: isHome(course) ? 6 : 5 }[category];
    // 同一門課有好幾班時，優先排自己班
    if (ownClass && classLetter && course.className?.endsWith(classLetter)) value += 1;
    return {
      course,
      mask: weekMask([course]),
      group: groupOf(course),
      category,
      area: category === 'general' ? generalAreaOf(course.name) : null,
      value,
      chance: admissionChance(course),
      wanted,
    };
  };

  /* ---------- 想修的課：本來那一班優先，不行就找同名的其他班 ---------- */
  const wanted = [...new Set(options.wantedIds)]
    .map(id => byId.get(id))
    .filter((c): c is Course => !!c && !scheduleIds.has(c.id));
  const wantedChoices = wanted.map(target =>
    taken.has(target.name)
      ? []
      : [
          target,
          ...courses.filter(
            c =>
              c.id !== target.id &&
              c.name === target.name &&
              c.credits === target.credits &&
              c.program === target.program &&
              (c.department === target.department || auditCategoryOf(target) === 'general') &&
              noteAllows(c.note, program, grade, isHome(c)) &&
              !isManualEnrollment(c)
          ),
        ]
          .filter(c => isOpen(c) && fitsTimeRules(c, options))
          .map(c => toCandidate(c, true))
  );

  /* ---------- 補空堂的候選課 ---------- */
  const wantedNames = new Set(wanted.map(c => c.name));
  const fillers = courses
    .filter(c => {
      if (c.program !== program || taken.has(c.name) || takenGroups.has(groupOf(c)) || wantedNames.has(c.name)) return false;
      const category = auditCategoryOf(c);
      // 該類別已經修滿就不再硬塞
      if (audit.categories[category].missing <= 0) return false;
      if (!isOpen(c) || isManualEnrollment(c) || !fitsTimeRules(c, options)) return false;
      const home = isHome(c);
      if (category === 'general') {
        return noteAllows(c.note, program, grade, home);
      }
      if (category === 'common') {
        return (home && Number(c.grade) === grade) || isPhysicalEducation(c.name);
      }
      if (category === 'required') return home && Number(c.grade) <= grade && noteAllows(c.note, program, grade, true);
      if (home) return Number(c.grade) <= grade && noteAllows(c.note, program, grade, true);
      // 外系課必須在備註寫明開放外系，避免排出其實選不到的課
      return options.allowOtherDepartments && !!c.note?.includes('修課限制') && noteAllows(c.note, program, grade, false);
    })
    .map(c => toCandidate(c, false))
    .filter(c => !masksOverlap(c.mask, scheduleMask));

  const canAdd = (s: State, c: Candidate) =>
    s.credits + c.course.credits <= maxCredits &&
    !masksOverlap(s.mask, c.mask) &&
    !s.picks.some(p => p.group === c.group);

  const start: State = {
    picks: [],
    mask: scheduleMask,
    credits: scheduleCredits,
    missing: Object.fromEntries(
      Object.values(audit.categories).map(c => [c.key, c.missing])
    ) as Record<AuditCategoryKey, number>,
    areaMissing: Object.fromEntries(audit.generalMissing.map(m => [m.area, m.remaining])),
    wantedScore: 0,
    progress: 0,
    areaCredits: 0,
  };

  const search = (key: PlanKey): State[] => {
    let beam = [start];
    wantedChoices.forEach((choices, i) => {
      const next = [...beam];
      for (const s of beam) {
        choices.forEach((choice, j) => {
          // 想修的課永遠優先於補空堂；前面的課、原本選的班次再優先一點
          if (canAdd(s, choice)) {
            const added = addPick(s, choice);
            next.push({ ...added, wantedScore: s.wantedScore + 1000 - i * 10 - (j > 0 ? 5 : 0) });
          }
        });
      }
      beam = keepBest(next, key);
    });

    let best = beam;
    while (beam.length) {
      const next: State[] = [];
      for (const s of beam) {
        for (const c of fillers) {
          if (s.missing[c.category] > 0 && canAdd(s, c)) next.push(addPick(s, c));
        }
      }
      beam = keepBest(next, key);
      best = keepBest([...best, ...beam], key);
    }
    return best;
  };

  const explainUnplaced = (target: Course, picks: Course[], credits: number): string => {
    if (taken.has(target.name)) return '同名課程已修過或已選上';
    if (seatsLeft(target) === 0) return '已額滿，可以改登記候補';
    if (!checkPrerequisite(target, student).met) return '未符合先修條件';
    if (!slotsOf(target).length) return '上課時間未定';
    if (!fitsTimeRules(target, options)) return '上課時間不符合你設的條件';
    const clash = [...scheduleCourses, ...picks].find(c => coursesOverlap(target, c));
    if (clash) return `和${scheduleIds.has(clash.id) ? '已選上的' : ''}《${clash.name}》衝堂`;
    if (credits + target.credits > maxCredits) return `會超過 ${maxCredits} 學分`;
    return '和其他想修的課排不在一起';
  };

  const reasonOf = (c: Candidate): string => {
    if (c.wanted) {
      return wanted.some(w => w.id === c.course.id) ? '你想修的課' : `你想修的課，改排 ${c.course.className ?? '其他'} 班`;
    }
    if (c.area && audit.generalMissing.some(m => m.area === c.area && m.remaining > 0)) return `補通識・${c.area}`;
    if (c.category === 'elective' && !isHome(c.course)) return '補選修・外系';
    return CATEGORY_REASON[c.category];
  };

  const unplacedOf = (picks: Course[], credits: number): UnplacedCourse[] =>
    wanted
      .filter(w => !picks.some(p => p.name === w.name))
      .map(course => ({ course, reason: explainUnplaced(course, picks, credits) }));

  const toPlan = ({ key, label, description }: (typeof STRATEGIES)[number], s: State): AutoPlan => {
    const picks = s.picks.map(p => p.course);
    const planned = [...scheduleCourses, ...picks];
    return {
      key,
      label,
      description,
      added: s.picks.map(p => ({ course: p.course, reason: reasonOf(p) })),
      unplaced: unplacedOf(picks, s.credits),
      credits: s.credits,
      campusDays: campusDaysOf(s.mask),
      gapPeriods: gapPeriodsOf(s.mask),
      lateTransitions: transitionsOf(planned).filter(t => t.level === 'late').length,
      averageChance: picks.length ? s.picks.reduce((sum, p) => sum + p.chance, 0) / picks.length : 1,
      remainingCredits: buildAudit(student, planned).remaining,
    };
  };

  const plans: AutoPlan[] = [];
  const used = new Set<string>();
  const usedNames = new Set<string>();
  const nameKey = (s: State) => s.picks.map(p => p.course.name).sort().join('|');
  const wantedCount = (s: State) => s.picks.filter(p => p.wanted).length;
  for (const strategy of STRATEGIES) {
    const ranked = search(strategy.key).filter(s => s.picks.length > 0);
    // 想修的課能排幾門就要排幾門，不能為了做出不同課表而少排
    const top = ranked.filter(s => wantedCount(s) === wantedCount(ranked[0]));
    const pick = top.slice(0, 20).find(s => !usedNames.has(nameKey(s))) ?? top.find(s => !used.has(stateKey(s)));
    if (!pick) continue;
    const plan = toPlan(strategy, pick);
    // 換了課之後反而輸給前面的課表，就不要掛著「少跑學校」這類名不副實的標題
    if (plans.some(other => beats(strategy.key, other, plan))) continue;
    used.add(stateKey(pick));
    usedNames.add(nameKey(pick));
    plans.push(plan);
  }
  return {
    plans,
    candidateCount: fillers.length,
    unplaced: plans.length ? [] : unplacedOf([], scheduleCredits),
  };
};
