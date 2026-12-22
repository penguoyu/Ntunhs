import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, Minus, Plus, WandSparkles, X } from 'lucide-react';
import { Course, StudentProfile } from '../types';
import { AutoPlan, PlanKey, UnplacedCourse, autoSchedule, fitsTimeRules } from '../lib/autoSchedule';
import { CREDIT_LIMIT, DAY_LABELS, formatCourseTime, slotsOf } from '../lib/schedule';
import { Timetable } from './CourseSelection';

interface Props {
  courses: Course[];
  student: StudentProfile;
  scheduleCourses: Course[];
  /** 依志願序排列 */
  cartCourses: Course[];
  favoriteCourses: Course[];
  /** 手機版面（含桌機上的手機預覽）只用單欄 */
  compact?: boolean;
  onApply: (courseIds: string[], planLabel: string) => void;
  onViewCourseDetail: (course: Course) => void;
  onClose: () => void;
}

const OptionChip: React.FC<{ active: boolean; onClick: () => void; label?: string; children: React.ReactNode }> = ({
  active,
  onClick,
  label,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    aria-label={label}
    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
      active
        ? 'bg-primary text-white border-primary'
        : 'bg-surface-card text-text-secondary border-border-subtle hover:border-border-strong'
    }`}
  >
    {children}
  </button>
);

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-lg bg-surface-container-low px-2.5 py-2 min-w-0">
    <p className="text-[0.6875rem] text-text-muted truncate">{label}</p>
    <p className="text-sm font-semibold text-on-surface whitespace-nowrap">{value}</p>
  </div>
);

const UnplacedList: React.FC<{ items: UnplacedCourse[] }> = ({ items }) => (
  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5">
    <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
      <CircleAlert size={14} /> 這幾門想修的課排不進去
    </p>
    <ul className="mt-1 space-y-0.5 text-xs text-text-secondary">
      {items.map(({ course, reason }) => (
        <li key={course.id}>
          《{course.name}》{reason}
        </li>
      ))}
    </ul>
  </div>
);

/** 一鍵自動排課：設條件、比較幾種課表，再套用到預選清單 */
export const AutoScheduleModal: React.FC<Props> = ({
  courses,
  student,
  scheduleCourses,
  cartCourses,
  favoriteCourses,
  compact = false,
  onApply,
  onViewCourseDetail,
  onClose,
}) => {
  const scheduleCredits = scheduleCourses.reduce((sum, c) => sum + c.credits, 0);
  const wishCourses = useMemo(
    () => [...new Map([...cartCourses, ...favoriteCourses].map(c => [c.id, c])).values()],
    [cartCourses, favoriteCourses]
  );
  // 預選清單的課預設都想修；收藏的課由使用者自己點選
  const [wantedIds, setWantedIds] = useState<string[]>(() => cartCourses.map(c => c.id));
  const [avoidDays, setAvoidDays] = useState<number[]>([]);
  const [noEarly, setNoEarly] = useState(false);
  const [noEvening, setNoEvening] = useState(false);
  const [allowOtherDepartments, setAllowOtherDepartments] = useState(false);
  const [maxCredits, setMaxCredits] = useState(CREDIT_LIMIT);
  const [selectedKey, setSelectedKey] = useState<PlanKey>('graduation');

  const { plans, candidateCount, unplaced } = useMemo(
    () =>
      autoSchedule(courses, student, scheduleCourses, {
        // 依預選清單的志願序，而不是點選的先後
        wantedIds: wishCourses.filter(c => wantedIds.includes(c.id)).map(c => c.id),
        avoidDays,
        noEarly,
        noEvening,
        allowOtherDepartments,
        maxCredits,
      }),
    [courses, student, scheduleCourses, wishCourses, wantedIds, avoidDays, noEarly, noEvening, allowOtherDepartments, maxCredits]
  );
  const plan: AutoPlan | undefined = plans.find(p => p.key === selectedKey) ?? plans[0];

  const missed = plan ? plan.unplaced : unplaced;

  // 已選上的課不會動，所以可能還是有不符合條件的課，要說清楚
  const fixedExceptions = scheduleCourses.filter(c => !fitsTimeRules(c, { avoidDays, noEarly, noEvening }));
  const addedCourses = plan?.added.map(a => a.course) ?? [];
  const maxPeriod = Math.max(9, ...[...scheduleCourses, ...addedCourses].flatMap(c => slotsOf(c).flatMap(s => s.periods)));
  const hasCrossClassGeneral = addedCourses.some(c => c.note?.includes('第二階段'));
  const minCredits = Math.min(CREDIT_LIMIT, Math.max(scheduleCredits + 1, 9));

  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(x => x !== item) : [...list, item]);

  const conditions = (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold text-text-secondary mb-1.5">想修的課</p>
        {wishCourses.length === 0 ? (
          <p className="text-xs text-text-muted leading-relaxed">
            預選和收藏目前是空的，會直接依畢業缺額排課。
          </p>
        ) : (
          <ul className="space-y-1.5">
            {wishCourses.map(c => (
              <li key={c.id}>
                <label className="flex items-start gap-2 text-sm text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wantedIds.includes(c.id)}
                    onChange={() => setWantedIds(toggle(wantedIds, c.id))}
                    className="mt-0.5 w-4 h-4 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">{c.name}</span>
                    <span className="block text-[0.6875rem] text-text-muted">
                      {formatCourseTime(c)} ・ {c.credits} 學分
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="text-xs font-semibold text-text-secondary mb-1.5">這幾天不排課</p>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5].map(d => (
            <OptionChip
              key={d}
              active={avoidDays.includes(d)}
              onClick={() => setAvoidDays(toggle(avoidDays, d))}
              label={`週${DAY_LABELS[d - 1]}不排課`}
            >
              週{DAY_LABELS[d - 1]}
            </OptionChip>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold text-text-secondary mb-1.5">其他條件</p>
        <div className="flex flex-wrap gap-1.5">
          <OptionChip active={noEarly} onClick={() => setNoEarly(!noEarly)}>
            不要早八
          </OptionChip>
          <OptionChip active={noEvening} onClick={() => setNoEvening(!noEvening)}>
            不排晚上
          </OptionChip>
          <OptionChip active={allowOtherDepartments} onClick={() => setAllowOtherDepartments(!allowOtherDepartments)}>
            可以排外系選修
          </OptionChip>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-text-secondary">最多排到</p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="減少學分"
            disabled={maxCredits <= minCredits}
            onClick={() => setMaxCredits(maxCredits - 1)}
            className="w-8 h-8 rounded-lg border border-border-subtle flex items-center justify-center text-text-secondary hover:bg-surface-container-low disabled:opacity-30"
          >
            <Minus size={14} />
          </button>
          <span className="w-16 text-center text-sm font-semibold">{maxCredits} 學分</span>
          <button
            type="button"
            aria-label="增加學分"
            disabled={maxCredits >= CREDIT_LIMIT}
            onClick={() => setMaxCredits(maxCredits + 1)}
            className="w-8 h-8 rounded-lg border border-border-subtle flex items-center justify-center text-text-secondary hover:bg-surface-container-low disabled:opacity-30"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
      {missed.length > 0 && <UnplacedList items={missed} />}
      {fixedExceptions.length > 0 && (
        <p className="text-[0.6875rem] text-text-muted leading-relaxed">
          已選上的課不會更動：{fixedExceptions.map(c => `《${c.name}》${formatCourseTime(c)}`).join('、')}。
        </p>
      )}
    </div>
  );

  const result = !plan ? (
    <div className="space-y-3">
      <div className="rounded-xl border border-dashed border-border-strong py-12 px-4 text-center">
        <p className="text-sm font-semibold text-on-surface">這些條件排不出新的課</p>
        <p className="mt-1 text-xs text-text-muted">
          {scheduleCredits >= maxCredits
            ? `已選上的課已經有 ${scheduleCredits} 學分。`
            : '可以少勾一天、取消「不要早八」，或打開「可以排外系選修」再試試。'}
        </p>
      </div>
    </div>
  ) : (
    <div className="space-y-3">
      <div role="tablist" aria-label="課表方案" className="grid grid-cols-3 gap-2">
        {plans.map(p => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={p.key === plan.key}
            onClick={() => setSelectedKey(p.key)}
            className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
              p.key === plan.key
                ? 'border-primary bg-primary/10'
                : 'border-border-subtle bg-surface-card hover:border-border-strong'
            }`}
          >
            <span className="block text-sm font-semibold text-on-surface">{p.label}</span>
            <span className="block text-[0.6875rem] text-text-muted">
              {p.credits} 學分・{p.campusDays} 天
            </span>
          </button>
        ))}
      </div>

      <p className="text-xs text-text-secondary">{plan.description}。虛線框是新排進來的課，實線是已選上的課。</p>

      <div key={addedCourses.map(c => c.id).join()} className="plan-reveal">
        <Timetable
          scheduleCourses={scheduleCourses}
          cartCourses={addedCourses}
          preview={null}
          maxPeriod={maxPeriod}
          onSelect={onViewCourseDetail}
          hideLegend
        />
      </div>

      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
        <Stat label="總學分" value={`${plan.credits} / ${CREDIT_LIMIT}`} />
        <Stat label="課間空堂" value={`${plan.gapPeriods} 節`} />
        <Stat label="新課平均預估選上" value={`${Math.round(plan.averageChance * 100)}%`} />
        <Stat label="通過後離畢業還差" value={`${plan.remainingCredits} 學分`} />
      </div>

      <ol className="rounded-xl border border-border-subtle divide-y divide-border-subtle">
        {plan.added.map(({ course, reason }, i) => (
          <li key={course.id} className="flex items-center gap-2 px-3 py-2">
            <span className="w-5 text-xs font-medium text-secondary shrink-0">{i + 1}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{course.name}</p>
              <p className="text-[0.6875rem] text-text-muted">
                {formatCourseTime(course)} ・ {course.credits} 學分 ・ {course.className}
              </p>
            </div>
            <span className="shrink-0 max-w-[45%] px-2 py-0.5 rounded bg-secondary-fixed/50 text-on-secondary-fixed text-[0.6875rem] font-semibold">
              {reason}
            </span>
          </li>
        ))}
      </ol>

      {plan.lateTransitions > 0 && (
        <p className="text-xs text-amber-800">有 {plan.lateTransitions} 處換教室的步行時間不夠，套用後可以在課表下方看路線。</p>
      )}
      {hasCrossClassGeneral && (
        <p className="text-[0.6875rem] text-text-muted leading-relaxed">
          通識課跨班選修，學校規定要到第二階段加退選才開放，請以教務處公告為準。
        </p>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="auto-schedule-title">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className={`relative w-full ${compact ? 'max-w-[430px]' : 'max-w-5xl'} max-h-[94vh] rounded-2xl bg-surface-card shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="px-4 sm:px-6 pt-4 pb-3 border-b border-border-subtle pr-12">
          <h2 id="auto-schedule-title" className="text-lg font-semibold text-on-surface flex items-center gap-2">
            <WandSparkles size={18} className="text-primary" />
            一鍵自動排課
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            已選上的課不動，先排你想修的課，再用畢業還缺的學分補空堂。條件一改，課表馬上重排。
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="absolute top-3 right-3 p-1.5 rounded-lg text-text-muted hover:bg-surface-container-low"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4">
          <div className={`grid gap-5 ${compact ? '' : 'md:grid-cols-[15rem_minmax(0,1fr)]'}`}>
            {conditions}
            {result}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3 border-t border-border-subtle flex items-center justify-between gap-3">
          <p className="text-[0.6875rem] text-text-muted">
            從 {candidateCount} 班符合資格的課補空堂。
            {cartCourses.length > 0 && '套用後會取代目前的預選清單，可以復原。'}
          </p>
          <button
            type="button"
            disabled={!plan}
            onClick={() => plan && onApply(addedCourses.map(c => c.id), plan.label)}
            className="shrink-0 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Check size={16} /> 套用到預選
          </button>
        </div>
      </div>
    </div>
  );
};
