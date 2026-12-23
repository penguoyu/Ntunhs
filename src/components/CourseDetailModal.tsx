import React, { useEffect, useState, useMemo } from 'react';
import { Course, SDG_LIST, ShowToast, StudentProfile, WaitlistEntry } from '../types';
import { CourseDetailBody } from './CourseDetailBody';
import { WeeklyPlanModal } from './WeeklyPlanModal';
import { coursesOverlap, formatCourseTime, seatsLeft, slotsOf } from '../lib/schedule';
import { useEscape } from '../lib/useEscape';

interface CourseDetailModalProps {
  course: Course;
  isInCart: boolean;
  /** 已選上（在課表中）：底部改成「已在課表中」與退選 */
  isInSchedule?: boolean;
  onDropCourse?: (courseId: string) => void;
  isFavorite: boolean;
  scheduleCourses?: Course[];
  cartCourses?: Course[];
  student?: Pick<StudentProfile, 'passedCourses'>;
  onToggleCart: (courseId: string) => void;
  onToggleFavorite: (courseId: string) => void;
  /** 這門課的候補登記（沒有候補時為 undefined） */
  waitlistEntry?: WaitlistEntry;
  /** 額滿時改為「加入候補」；未提供時（如管理者）不顯示候補 */
  onToggleWaitlist?: (courseId: string) => void;
  /** 管理者查看課程時只能看，不顯示預選與收藏 */
  readOnly?: boolean;
  onOpenMap?: (course: Course) => void;
  onClose: () => void;
  showToast: ShowToast;
}

export const CourseDetailModal: React.FC<CourseDetailModalProps> = ({
  course,
  isInCart,
  isInSchedule = false,
  onDropCourse,
  isFavorite,
  scheduleCourses,
  cartCourses,
  student,
  onToggleCart,
  onToggleFavorite,
  waitlistEntry,
  onToggleWaitlist,
  readOnly = false,
  onOpenMap,
  onClose,
  showToast,
}) => {
  const showWaitlist = !isInSchedule && !!onToggleWaitlist && !isInCart && (seatsLeft(course) === 0 || !!waitlistEntry);
  const [showWeekly, setShowWeekly] = useState(false);
  useEffect(() => setShowWeekly(false), [course.id]);

  useEscape(onClose);

  // 歷年開課（從選課頁切換學年度查到的）：只能查看，不能預選、收藏或退選
  const archived = course.archivedSemester;

  const conflictCourses = useMemo(() => {
    const combined = [...(scheduleCourses || []), ...(cartCourses || [])];
    const matching = combined.filter(c => coursesOverlap(course, c));
    return Array.from(new Map(matching.map(c => [c.id, c])).values());
  }, [course, scheduleCourses, cartCourses]);
  const hasConflict = conflictCourses.length > 0;

  const courseSdgs = course.sdgs ?? [];
  const activeSdgsList = SDG_LIST.filter(s => courseSdgs.includes(s.id));

  // 學分不一定等於每週節數（例如實習課），節數以實際排課時段計算
  const weeklyPeriods = slotsOf(course).reduce((sum, slot) => sum + slot.periods.length, 0);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${course.name} - 北護課程通`,
        text: `${course.code} ${course.name}（${course.teacher}，${formatCourseTime(course)}，${course.credits} 學分）`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(
        `【北護課程推薦】${course.name} (${course.code})\n授課: ${course.teacher}\n學分: ${course.credits}\n時段: ${formatCourseTime(course)}`
      );
      showToast('課程分享資訊已複製至剪貼簿');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-center items-end sm:items-center p-0 sm:p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-detail-title"
        className="bg-surface w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-border-subtle animate-in slide-in-from-bottom duration-200"
      >
        {/* Sticky Modal Top Bar */}
        <div className="px-5 pt-4 pb-3 bg-surface-card border-b border-border-subtle flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-medium text-xs">
              {course.code}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              {[course.college, course.program].filter(Boolean).join(' • ')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-primary active:scale-95 transition"
              aria-label="分享課程"
            >
              <span className="material-symbols-outlined text-[1.125rem]">share</span>
            </button>
            {!archived && !readOnly && (
            <button
              onClick={() => onToggleFavorite(course.id)}
              className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-primary active:scale-95 transition"
              aria-label="收藏"
            >
              <span
                className={`material-symbols-outlined text-[1.25rem] ${isFavorite ? 'text-amber-500' : 'text-text-muted'}`}
                style={{ fontVariationSettings: isFavorite ? "'FILL' 1" : "'FILL' 0" }}
              >
                star
              </span>
            </button>
            )}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-text-muted hover:text-on-surface active:scale-95 transition"
              aria-label="關閉"
            >
              <span className="material-symbols-outlined text-[1.25rem]">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto p-4 sm:p-6 space-y-5 flex-1">
          {/* Hero Details Card */}
          <div className="bg-surface-card rounded-2xl p-5 shadow-sm border border-border-subtle">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                  {activeSdgsList.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[0.875rem]">eco</span>
                      SDGs 課程
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-surface-container text-text-secondary">
                    {course.category}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-surface-container text-text-secondary">
                    {course.department}
                  </span>
                </div>
                <h2 id="course-detail-title" className="font-semibold text-xl sm:text-2xl text-primary tracking-tight">
                  {course.name}
                </h2>
                <p className="text-xs text-text-muted mt-0.5">{course.englishName}</p>
              </div>
              <div className="flex flex-col items-end shrink-0">
                <span className="text-primary font-semibold text-2xl leading-none">{course.credits.toFixed(1)}</span>
                <span className="text-text-muted text-[0.6875rem] mt-0.5 font-semibold">學分{weeklyPeriods > 0 && `（每週 ${weeklyPeriods} 節）`}</span>
              </div>
            </div>

            {/* Instructor & Location Row */}
            <div className="mt-4 pt-3.5 bg-surface-container-low rounded-xl p-3.5 flex flex-col gap-2.5 border border-border-subtle">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-primary font-medium text-xs">
                    {course.teacher.slice(0, 1)}
                  </div>
                  <div>
                    <span className="font-medium text-xs sm:text-sm text-primary block">{course.teacher}</span>
                    <span className="text-[0.6875rem] text-text-muted">{course.teacherTitle || [course.department, course.className].filter(Boolean).join(' ・ ')}</span>
                  </div>
                </div>
                {course.ratingCount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-surface-card text-secondary font-medium text-xs shadow-xs">
                    {course.rating.toFixed(1)} ★（{course.ratingCount} 人評分・模擬）
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-text-secondary pt-1 border-t border-border-subtle/60 flex-wrap gap-2">
                {onOpenMap && !archived ? (
                  <button
                    type="button"
                    onClick={() => onOpenMap(course)}
                    className="flex items-center gap-1.5 truncate text-primary font-medium hover:underline"
                    title="查看教室位置與步行時間"
                  >
                    <span className="material-symbols-outlined text-[1rem]">location_on</span>
                    <span className="truncate">{course.location}</span>
                    <span className="text-[0.6875rem] text-text-muted font-normal">查看位置</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="material-symbols-outlined text-text-muted text-[1rem]">domain</span>
                    <span className="truncate">{course.location}</span>
                  </div>
                )}
                {!archived ? (
                  <button
                    type="button"
                    onClick={() => setShowWeekly(true)}
                    className="flex items-center gap-1 text-primary font-semibold hover:underline shrink-0"
                    title="查看每週上課進度"
                  >
                    <span className="material-symbols-outlined text-[1rem]">schedule</span>
                    <span>{formatCourseTime(course)}</span>
                    <span className="text-[0.6875rem] text-text-muted font-normal">每週進度</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-primary font-semibold">
                    <span className="material-symbols-outlined text-[1rem]">schedule</span>
                    <span>{course.timeStr}</span>
                  </div>
                )}
              </div>

              {/* SDGs Badges in Hero */}
              <div className={`${activeSdgsList.length ? 'flex' : 'hidden'} items-center gap-1.5 flex-wrap pt-2 border-t border-border-subtle/60`}>
                <span className="text-[0.6875rem] font-semibold text-emerald-700 flex items-center gap-1 shrink-0">
                  <span className="material-symbols-outlined text-[0.9375rem]">eco</span>
                  SDGs 永續目標{course.sdgsAuto ? '（依課名自動對應・模擬）' : ''}：
                </span>
                {activeSdgsList.map(item => (
                  <span
                    key={item.id}
                    className="px-2 py-0.5 rounded-md text-[0.6875rem] font-medium text-text-secondary bg-surface-container-low border border-border-subtle flex items-center gap-1.5"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span>{item.code} {item.name}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <CourseDetailBody course={course} student={student} onOpenWeekly={() => setShowWeekly(true)} />
        </div>

        {/* Fixed Modal Bottom Action Bar */}
        {archived ? (
        <div className="p-4 pb-safe bg-surface-card border-t border-border-subtle shrink-0">
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-xs text-amber-900">
            <span className="material-symbols-outlined text-[1.125rem] shrink-0">history</span>
            <span>
              這是 {archived.slice(0, 3)} 學年度第 {archived.slice(3)} 學期的歷年開課紀錄，僅供查詢，不能預選。
              想選這門課，請把學年度切回 115 上學期查看本學期是否有開。
            </span>
          </div>
        </div>
        ) : !readOnly && (
        <div className="p-4 pb-safe bg-surface-card border-t border-border-subtle flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between text-xs flex-wrap gap-1">
            {hasConflict ? (
              <div className="flex items-center gap-1.5 text-rose-600 font-semibold min-w-0">
                <span className="material-symbols-outlined text-[1rem] shrink-0">warning</span>
                <span className="truncate">
                  與《{conflictCourses.map(c => c.name).join('、')}》時段衝突（{formatCourseTime(course)}）
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-secondary font-semibold">
                <span className="material-symbols-outlined text-[1rem]">verified</span>
                <span>與目前課表、預選清單不衝堂</span>
              </div>
            )}
            <span className={`text-[0.6875rem] font-semibold shrink-0 ${hasConflict ? 'text-rose-600' : 'text-text-muted'}`}>
              {hasConflict ? '時段重疊衝突' : '時段空檔正常'}
            </span>
          </div>

          <div className="flex gap-2">
            {isInSchedule ? (
            <>
              <div className="flex-1 py-3 rounded-xl bg-secondary/10 text-secondary border border-secondary/30 font-medium text-xs sm:text-sm flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[1.125rem]">event_available</span>
                <span>已選上，在您的課表中</span>
              </div>
              {onDropCourse && (
                <button
                  onClick={() => onDropCourse(course.id)}
                  className="px-4 py-3 rounded-xl border border-border-subtle text-text-secondary hover:text-conflict-danger hover:border-red-200 hover:bg-red-50 font-medium text-xs sm:text-sm flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">remove_circle</span>
                  退選
                </button>
              )}
            </>
            ) : showWaitlist ? (
            <button
              onClick={() => onToggleWaitlist!(course.id)}
              className={`flex-1 py-3 rounded-xl font-medium text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98] ${
                waitlistEntry ? 'bg-amber-50 text-amber-800 border border-amber-300' : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              <span className="material-symbols-outlined text-[1.125rem]">{waitlistEntry ? 'hourglass_top' : 'group_add'}</span>
              <span>
                {waitlistEntry
                  ? `候補中・第 ${waitlistEntry.ahead + 1} 位（點擊取消候補）`
                  : '已額滿，加入候補（名額釋出時自動遞補）'}
              </span>
            </button>
            ) : (
            <button
              onClick={() => onToggleCart(course.id)}
              className={`flex-1 py-3 rounded-xl font-medium text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98] ${
                isInCart ? 'bg-secondary text-white' : 'bg-primary text-white hover:bg-primary-container'
              }`}
            >
              <span className="material-symbols-outlined text-[1.125rem]">
                {isInCart ? 'check_circle' : 'add_circle'}
              </span>
              <span>{isInCart ? '已加入預選（點擊移出）' : '加入預選'}</span>
            </button>
            )}
          </div>
        </div>
        )}
      </div>
      {showWeekly && <WeeklyPlanModal course={course} onClose={() => setShowWeekly(false)} />}
    </div>
  );
};
