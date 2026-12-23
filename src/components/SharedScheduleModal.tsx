import React, { useMemo } from 'react';
import { CalendarPlus, Check, TriangleAlert, Users, X } from 'lucide-react';
import { Course } from '../types';
import { SharedSchedule, resolveShared } from '../lib/shareSchedule';
import { findConflicts, formatCourseTime, slotsOf } from '../lib/schedule';
import { useEscape } from '../lib/useEscape';
import { Timetable } from './CourseSelection';

interface Props {
  shared: SharedSchedule;
  courses: Course[];
  /** 我的已選上與預選課程，用來標出「我也有」與「跟我衝堂」 */
  myScheduleIds: string[];
  myCartIds: string[];
  /** 管理者或訪客只能檢視，不能加入預選 */
  canAdd: boolean;
  onAddToCart: (ids: string[]) => void;
  onViewCourseDetail: (c: Course) => void;
  onClose: () => void;
}

/** 開啟同學分享的課表連結時顯示 */
export const SharedScheduleModal: React.FC<Props> = ({
  shared,
  courses,
  myScheduleIds,
  myCartIds,
  canAdd,
  onAddToCart,
  onViewCourseDetail,
  onClose,
}) => {
  useEscape(onClose);
  const { schedule, cart, missing } = useMemo(() => resolveShared(shared, courses), [shared, courses]);
  const all = [...schedule, ...cart];
  const mine = useMemo(
    () => courses.filter(c => myScheduleIds.includes(c.id) || myCartIds.includes(c.id)),
    [courses, myScheduleIds, myCartIds]
  );
  const maxPeriod = Math.max(9, ...all.flatMap(c => slotsOf(c).flatMap(s => s.periods)));
  const credits = all.reduce((s, c) => s + c.credits, 0);

  const statusOf = (c: Course) => {
    if (myScheduleIds.includes(c.id)) return { kind: 'have' as const, text: '你已選上' };
    if (myCartIds.includes(c.id)) return { kind: 'have' as const, text: '已在你的預選' };
    const clashes = findConflicts(c, mine);
    if (clashes.length) return { kind: 'clash' as const, text: `與你的《${clashes[0].name}》衝堂` };
    return { kind: 'free' as const, text: '你這個時段有空' };
  };
  const addable = all.filter(c => statusOf(c).kind === 'free').map(c => c.id);
  const who = shared.name ? `${shared.name} 的課表` : '同學分享的課表';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" aria-label={who}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-4xl rounded-2xl bg-surface-card shadow-2xl max-h-[94vh] flex flex-col">
        <div className="flex items-start gap-3 px-5 pt-5 pb-3 border-b border-border-subtle">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Users size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-on-surface truncate">{who}</h2>
            <p className="text-xs text-text-muted">
              115 學年度第 1 學期・{all.length} 門課・{credits} 學分
              {cart.length > 0 && `（含預選 ${cart.length} 門）`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:bg-surface-container-low"
            aria-label="關閉"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            {all.length > 0 ? (
              <Timetable
                scheduleCourses={schedule}
                cartCourses={cart}
                preview={null}
                maxPeriod={maxPeriod}
                onSelect={onViewCourseDetail}
                hideLegend
              />
            ) : (
              <p className="py-10 text-center text-sm text-text-muted">這份課表沒有可顯示的課程</p>
            )}
            {missing > 0 && (
              <p className="mt-2 text-[0.6875rem] text-text-muted">有 {missing} 門課在目前的開課資料中找不到，已略過。</p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-on-surface">課程清單</p>
            {all.map(c => {
              const st = statusOf(c);
              return (
                <div key={c.id} className="rounded-xl border border-border-subtle px-3 py-2.5">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => onViewCourseDetail(c)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-sm font-semibold text-on-surface truncate hover:underline">
                        {cart.includes(c) && <span className="mr-1 text-[0.6875rem] text-secondary">預選</span>}
                        {c.name}
                      </p>
                      <p className="text-[0.6875rem] text-text-muted truncate">
                        {formatCourseTime(c)}・{c.room || c.location}・{c.credits} 學分・{c.teacher}
                      </p>
                    </button>
                    {canAdd && st.kind === 'free' && (
                      <button
                        type="button"
                        onClick={() => onAddToCart([c.id])}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold flex items-center gap-1"
                      >
                        <CalendarPlus size={13} />
                        預選
                      </button>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-[0.6875rem] flex items-center gap-1 ${
                      st.kind === 'clash' ? 'text-red-700' : st.kind === 'have' ? 'text-emerald-700' : 'text-text-secondary'
                    }`}
                  >
                    {st.kind === 'clash' ? <TriangleAlert size={12} /> : st.kind === 'have' ? <Check size={12} /> : null}
                    {st.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-border-subtle flex flex-wrap items-center gap-2">
          <p className="text-[0.6875rem] text-text-muted flex-1 min-w-40">
            {canAdd ? '只會加入你這個時段有空、還沒選的課。' : '切換到學生身分即可把課加入預選。'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-border-strong text-sm font-medium text-on-surface"
          >
            關閉
          </button>
          {canAdd && (
            <button
              type="button"
              disabled={addable.length === 0}
              onClick={() => onAddToCart(addable)}
              className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold disabled:opacity-40"
            >
              {addable.length ? `把 ${addable.length} 門有空的課加入預選` : '沒有可加入的課'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
