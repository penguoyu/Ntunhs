import React, { useEffect, useState, useMemo } from 'react';
import { Course, SDG_LIST, StudentProfile, WaitlistEntry } from '../types';
import { RealCourseBody } from './RealCourseBody';
import { WeeklyPlanModal } from './WeeklyPlanModal';
import { coursesOverlap, formatCourseTime, gradingStyle, registeredCount, seatsLeft, seniorsTaken, starText } from '../lib/schedule';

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
  onOpenMap?: (course: Course) => void;
  onClose: () => void;
  showToast: (msg: string) => void;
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
  onOpenMap,
  onClose,
  showToast,
}) => {
  const showWaitlist = !isInSchedule && !!onToggleWaitlist && !isInCart && (seatsLeft(course) === 0 || !!waitlistEntry);
  const [activeTab, setActiveTab] = useState<'syllabus' | 'sdgs' | 'competencies' | 'grading' | 'prereq' | 'reviews'>('syllabus');
  const [showWeekly, setShowWeekly] = useState(false);
  useEffect(() => setShowWeekly(false), [course.id]);

  // 真實開課資料沒有評價、成績、週次等欄位，改顯示歷年開課紀錄
  const isReal = course.source === 'school';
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

  const competencies = course.coreCompetencies || [
    { code: 'a', name: '專業核心知識', percentage: 30 },
    { code: 'b', name: '溝通表達與協作', percentage: 25 },
    { code: 'c', name: '實務問題解決', percentage: 20 },
    { code: 'd', name: '持續自我學習', percentage: 15 },
    { code: 'e', name: '社會關懷與倫理', percentage: 10 },
  ];

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${course.name} - 北護課程通`,
        text: `推薦 ${course.teacher} 的 ${course.code} ${course.name}，快來看看大綱與評價`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(
        `【北護課程推薦】${course.name} (${course.code})\n授課: ${course.teacher}\n學分: ${course.credits}\n時段: ${course.timeStr}`
      );
      showToast('課程分享資訊已複製至剪貼簿');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-center items-end sm:items-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-surface w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-border-subtle animate-in slide-in-from-bottom duration-200">
        {/* Sticky Modal Top Bar */}
        <div className="px-5 pt-4 pb-3 bg-surface-card border-b border-border-subtle flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary font-medium text-xs">
              {isReal ? course.code : course.id}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-medium flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              {isReal ? [course.college, course.program].filter(Boolean).join(' • ') : course.department.includes('護理') ? '護理學院 • 必修' : '資訊管理系 • 專業'}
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
            {!archived && (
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
                <h2 className="font-semibold text-xl sm:text-2xl text-primary tracking-tight">
                  {course.name}
                </h2>
                <p className="text-xs text-text-muted mt-0.5">{course.englishName}</p>
              </div>
              <div className="flex flex-col items-end shrink-0">
                <span className="text-primary font-semibold text-2xl leading-none">{course.credits.toFixed(1)}</span>
                <span className="text-text-muted text-[0.6875rem] mt-0.5 font-semibold">學分 (週{course.credits}h)</span>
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
                    {course.rating.toFixed(1)} ★（{course.ratingCount} 人評分{isReal ? '・模擬' : ''}）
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
                {isReal && !archived ? (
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

              {course.officeHours && (
                <div className="flex items-center gap-1.5 text-[0.6875rem] text-text-secondary pt-1.5 border-t border-border-subtle/60">
                  <span className="material-symbols-outlined text-text-muted text-[0.9375rem]">contact_support</span>
                  <span className="font-semibold text-primary">提供諮詢時間：</span>
                  <span className="font-medium text-on-surface">{course.officeHours}</span>
                </div>
              )}
            </div>
          </div>

          {isReal && <RealCourseBody course={course} student={student} onOpenWeekly={() => setShowWeekly(true)} />}

          {!isReal && (<>
          {/* 3 Metric Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            {/* Metric 1: Capacity Strain */}
            <div className="bg-surface-card rounded-xl p-3.5 flex flex-col justify-between shadow-xs border border-border-subtle">
              <div className="flex items-center justify-between">
                <span className="text-[0.6875rem] text-text-muted font-semibold">剩餘名額</span>
              </div>
              <div className="my-1.5">
                <div className="flex items-baseline gap-1">
                  <span className="font-semibold text-xl sm:text-2xl text-conflict-danger">
                    {course.capacity - course.enrolled}
                  </span>
                  <span className="text-[0.6875rem] text-text-muted">/ {course.capacity} 席</span>
                </div>
                <div className="w-full bg-surface-container rounded-full h-1.5 mt-1.5 overflow-hidden">
                  <div
                    className="bg-conflict-danger h-full rounded-full"
                    style={{ width: `${Math.min(100, (course.enrolled / course.capacity) * 100)}%` }}
                  ></div>
                </div>
              </div>
              <span className="text-[0.6875rem] text-text-muted">
                {seatsLeft(course) === 0 ? '已額滿' : `本階段登記 ${registeredCount(course)} 人`}
              </span>
            </div>

            {/* Metric 2: Grade Stats */}
            <div className="bg-surface-card rounded-xl p-3.5 flex flex-col justify-between shadow-xs border border-border-subtle">
              <span className="text-[0.6875rem] text-text-muted font-semibold">歷年平均</span>
              <div className="my-1.5">
                <div className="flex items-baseline gap-0.5">
                  <span className="font-semibold text-xl sm:text-2xl text-primary">{course.averageScore || 82.4}</span>
                  <span className="text-[0.6875rem] text-text-muted">分</span>
                </div>
                <p className="text-[0.6875rem] text-secondary font-semibold mt-0.5">
                  當率 {course.passRate ? (100 - course.passRate).toFixed(1) : 3.2}%
                </p>
              </div>
              <span className="text-[0.6875rem] text-text-muted">{gradingStyle(course)}</span>
            </div>

            {/* Metric 3: Student Ratings */}
            <div className="bg-surface-card rounded-xl p-3.5 flex flex-col justify-between shadow-xs border border-border-subtle">
              <span className="text-[0.6875rem] text-text-muted font-semibold">學長姐評價</span>
              <div className="my-1.5">
                <div className="flex items-baseline gap-1">
                  <span className="font-semibold text-xl sm:text-2xl text-primary">{course.rating.toFixed(1)}</span>
                  <span className="text-[0.6875rem] text-text-muted">/ 5</span>
                </div>
                <div className="text-amber-500 text-[0.6875rem] mt-0.5">{starText(course.rating)}</div>
              </div>
              <span className="text-[0.6875rem] text-text-muted">{course.ratingCount} 人評分</span>
            </div>
          </div>

          {/* Interactive Navigation Tabs */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'syllabus', label: '課程大綱與週次' },
              { id: 'sdgs', label: `SDGs 永續目標 (${activeSdgsList.length})` },
              { id: 'competencies', label: '核心能力指標' },
              { id: 'grading', label: '成績評定標準' },
              { id: 'prereq', label: '先修與擋修規則' },
              { id: 'reviews', label: '學長姐修課參考' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition shadow-xs ${
                  activeTab === tab.id
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-surface-card text-text-secondary hover:bg-surface-container'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab: SDGs 永續目標 */}
          {activeTab === 'sdgs' && (
            <div className="space-y-4 text-xs animate-in fade-in">
              <div className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border-subtle">
                <div className="flex items-center justify-between pb-2.5 border-b border-border-subtle mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-semibold text-sm">
                      <span className="material-symbols-outlined text-[1.25rem]">eco</span>
                    </span>
                    <div>
                      <h4 className="font-medium text-xs sm:text-sm text-primary flex items-center gap-1.5 flex-wrap">
                        <span>本課程對應的 SDGs 目標</span>
                      </h4>
                      <p className="text-[0.6875rem] text-text-muted">
                        本校落實教育部與聯合國永續發展藍圖 (SDGs)，本門課已認列 {activeSdgsList.length} 項核心永續指標
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {activeSdgsList.length} 項
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  {activeSdgsList.map(item => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl border border-border-subtle bg-surface-container-low flex items-start gap-3 shadow-2xs"
                    >
                      <div
                        className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: item.color }}
                      >
                        <span className="material-symbols-outlined text-[1.25rem]">{item.icon}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="font-medium text-xs text-on-surface">
                            {item.code} {item.name}
                          </span>
                        </div>
                        <span className="text-[0.6875rem] text-text-muted block font-mono">{item.enName}</span>
                        <p className="text-[0.6875rem] text-text-secondary mt-1 line-clamp-2 leading-relaxed">
                          {item.id === 3
                            ? '致力於提升全民健康與福祉，培育醫療照護、臨床技能與健康促進專業人才。'
                            : item.id === 4
                            ? '提供包容、公平的優質教育與專業培訓，落實臨床終身學習與高階實作演練。'
                            : item.id === 9
                            ? '促進醫療科技創新、資訊科技應用與智慧醫院基礎建設之研發落地。'
                            : item.id === 10
                            ? '消弭健康照護資源不平等，推廣弱勢族群、偏鄉醫療與長照可及性。'
                            : item.id === 17
                            ? '促進跨領域、跨學院與跨醫療院所多元夥伴合作，深化產學研鏈結。'
                            : '落實永續發展目標精神，融入專業課程教學設計與實習活動。'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab: 核心能力指標 (Core Competencies matching IMG_0342.png) */}
          {activeTab === 'competencies' && (
            <div className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border-subtle space-y-4 text-xs animate-in fade-in">
              <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <span className="material-symbols-outlined text-[1.25rem]">psychology</span>
                  </span>
                  <div>
                    <h4 className="font-medium text-xs sm:text-sm text-primary">
                      {course.department} 實施之科系所（專業）核心能力指標
                    </h4>
                    <p className="text-[0.6875rem] text-text-muted">
                      依教育部技職專業核心能力指標與校級五大素養評量
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                  小計：100%
                </span>
              </div>

              {/* Competency Indicators Bar List matching IMG_0342.png */}
              <div className="space-y-3 pt-1">
                {competencies.map(c => (
                  <div key={c.code} className="flex items-center gap-3">
                    <div className="w-28 sm:w-36 flex items-center gap-1.5 shrink-0">
                      <span className="text-emerald-600 font-medium text-xs">✓</span>
                      <span className="text-text-muted font-medium text-xs font-mono">{c.code}</span>
                      <span className="text-text-muted text-xs">—</span>
                      <span className="font-medium text-on-surface text-xs truncate">{c.name}</span>
                    </div>

                    <div className="w-10 text-right font-medium text-xs text-primary shrink-0">
                      {c.percentage}%
                    </div>

                    <div className="flex-1 bg-surface-container rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          c.percentage > 0 ? 'bg-primary' : 'bg-transparent'
                        }`}
                        style={{ width: `${c.percentage}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Office Hours Info Card */}
              {course.officeHours && (
                <div className="mt-4 p-3.5 rounded-xl bg-surface-container-low border border-border-subtle flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[1.125rem] text-primary">schedule</span>
                    <div>
                      <span className="font-medium text-xs text-on-surface block">授課教師課後諮詢時間</span>
                      <span className="text-[0.6875rem] text-text-muted">歡迎學生於諮詢時段至研究室研討課業或生涯輔導</span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-lg bg-surface-card text-xs font-medium text-primary border border-border-subtle">
                    {course.officeHours}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Tab 1: Syllabus */}
          {activeTab === 'syllabus' && (
            <div className="space-y-4 text-xs animate-in fade-in">
              <div className="bg-surface-card rounded-2xl p-4 shadow-sm border border-border-subtle">
                <div className="flex items-center gap-1.5 mb-1.5 text-primary font-medium text-xs sm:text-sm">
                  <span className="material-symbols-outlined text-[1.125rem] text-clinical-purple">clinical_notes</span>
                  <span>教學核心目標與 OSCE 規劃</span>
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {course.syllabus?.objectives || course.description}
                </p>
              </div>

              {/* Weekly Timeline */}
              <div className="bg-surface-card rounded-2xl p-4 shadow-sm border border-border-subtle">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-medium text-xs sm:text-sm text-primary">學期週次進度摘要</h4>
                  <span className="text-[0.6875rem] text-text-muted">共 18 週課程</span>
                </div>

                <div className="space-y-2.5">
                  {(course.syllabus?.weeks || [
                    { week: '1-4', tag: '核心學理', title: '臨床護理評估與急重症處置思維', desc: '心血管急症、心電圖判讀與緊急藥物實務。' },
                    { week: '5-8', tag: '模擬教學', title: '高階假人 (SimMan 3G) 重症跑台實作', desc: '人工氣道抽痰照護與胸腔水封引流管處置。' },
                    { week: '9', tag: '期中考核', title: '期中紙筆測驗與跨領域病歷研討', desc: '40題單選、2題護理計畫與團隊討論。' },
                    { week: '10+', tag: 'OSCE考評', title: '神經急重症與臨床全真 OSCE 總結評量', desc: 'GCS評估、急診插管應變綜合跑台測驗。' }
                  ]).map((w, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-surface-container-low flex items-start gap-3 border border-border-subtle">
                      <div className="w-10 h-10 rounded-lg bg-surface-container-high text-primary flex flex-col items-center justify-center shrink-0">
                        <span className="text-[0.6875rem] font-semibold text-text-muted">W</span>
                        <span className="font-medium text-xs leading-none">{w.week}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="px-1.5 py-0.2 rounded bg-primary-fixed text-primary text-[0.6875rem] font-semibold">
                            {w.tag}
                          </span>
                        </div>
                        <h5 className="font-medium text-xs text-on-surface truncate">{w.title}</h5>
                        <p className="text-[0.6875rem] text-text-secondary mt-0.5 line-clamp-2">{w.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Grading */}
          {activeTab === 'grading' && (
            <div className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border-subtle space-y-4 text-xs animate-in fade-in">
              <h4 className="font-medium text-xs sm:text-sm text-primary">成績評量佔比規劃</h4>

              <div className="space-y-3">
                {[
                  { item: '期末臨床技術考 (OSCE)', percent: 35, desc: '客觀結構式情境跑台與無菌侵入技術操作評量', color: 'bg-primary' },
                  { item: '期中筆試測驗', percent: 30, desc: '第 1 至 8 週心肺急重症學理單選與案例申論', color: 'bg-general-sky' },
                  { item: '平時案例分析與小組報告', percent: 25, desc: '護理個案概念圖擬定、臨床文獻實證研討 (EBN)', color: 'bg-secondary' },
                  { item: '課堂出席與隨堂小考', percent: 10, desc: '北護數位學院自主學習點名與隨機 Kahoot! 提問', color: 'bg-clinical-purple' },
                ].map((g, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between font-semibold mb-1">
                      <span className="text-on-surface">{g.item}</span>
                      <span className="text-primary font-semibold">{g.percent}%</span>
                    </div>
                    <div className="w-full bg-surface-container rounded-full h-2.5 overflow-hidden">
                      <div className={`${g.color} h-full rounded-full`} style={{ width: `${g.percent}%` }}></div>
                    </div>
                    <span className="text-[0.6875rem] text-text-muted mt-1 block">{g.desc}</span>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-surface-container-low flex items-start gap-2 text-text-secondary mt-2 border border-border-subtle">
                <span className="material-symbols-outlined text-[1rem] text-primary shrink-0 mt-0.5">info</span>
                <span>注意：期末 OSCE 技術考成績未達 60 分者，須於學期末第 18 週統一參加臨床技術輔導補測。</span>
              </div>
            </div>
          )}

          {/* Tab 3: Prerequisites */}
          {activeTab === 'prereq' && (
            <div className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border-subtle space-y-3 text-xs animate-in fade-in">
              <div className="flex items-center gap-1.5 text-primary font-medium text-xs sm:text-sm">
                <span className="material-symbols-outlined text-[1.125rem] text-general-sky">shield</span>
                <span>先修科目檢核狀態</span>
              </div>
              <p className="text-[0.6875rem] text-text-muted">
                系統已自動比對您在教務處修課歷史，您的擋修判定結果如下：
              </p>

              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-border-subtle">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-secondary-container text-secondary flex items-center justify-center font-semibold">
                      ✓
                    </div>
                    <div>
                      <h5 className="font-medium text-xs text-on-surface">解剖生理學 (含實驗)</h5>
                      <span className="text-[0.6875rem] text-text-muted">112-1 • 必修 4.0 學分</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary font-semibold text-[0.6875rem]">
                    已通過 (86分)
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between border border-border-subtle">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-secondary-container text-secondary flex items-center justify-center font-semibold">
                      ✓
                    </div>
                    <div>
                      <h5 className="font-medium text-xs text-on-surface">基本護理學及實習</h5>
                      <span className="text-[0.6875rem] text-text-muted">112-2 • 必修 5.0 學分</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary font-semibold text-[0.6875rem]">
                    已通過 (89分)
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-secondary-container/30 flex items-center gap-2 text-on-secondary-container font-semibold mt-2">
                <span className="material-symbols-outlined text-[1.125rem] text-secondary">verified</span>
                <span>先修條件全部吻合，您具備本課程合法加選資格</span>
              </div>
            </div>
          )}

          {/* Tab 4: Reviews */}
          {activeTab === 'reviews' && (
            <div className="space-y-3 text-xs animate-in fade-in">
              <div className="bg-surface-card rounded-2xl p-4 shadow-sm border border-border-subtle flex items-center gap-5">
                <div className="text-center flex flex-col items-center">
                  <span className="font-semibold text-3xl text-primary leading-none">{course.rating.toFixed(1)}</span>
                  <div className="flex text-amber-500 text-xs my-1">{starText(course.rating)}</div>
                  <span className="text-[0.6875rem] text-text-muted">{course.ratingCount} 人評分</span>
                </div>
                <dl className="flex-1 grid grid-cols-2 gap-x-4 gap-y-2 text-[0.6875rem]">
                  <div>
                    <dt className="text-text-muted">本系學長姐修過</dt>
                    <dd className="font-semibold text-on-surface">{seniorsTaken(course)} 人</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">歷年平均分數</dt>
                    <dd className="font-semibold text-on-surface">{course.averageScore ?? '—'} 分</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">及格率</dt>
                    <dd className="font-semibold text-on-surface">{course.passRate != null ? `${course.passRate}%` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">給分</dt>
                    <dd className="font-semibold text-on-surface">{gradingStyle(course)}</dd>
                  </div>
                </dl>
              </div>

              <div className="bg-surface-card rounded-2xl p-4 shadow-sm border border-border-subtle space-y-3">
                {course.syllabus?.reviews?.length ? (
                  course.syllabus.reviews.map(rev => (
                    <div key={rev.id} className="p-3 rounded-xl bg-surface-container-low flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-xs text-on-surface">{rev.author}</span>
                        <span className="text-amber-500 text-xs">{starText(rev.rating)}</span>
                      </div>
                      <span className="text-[0.6875rem] text-text-muted">{rev.semester} 修習</span>
                      <p className="text-xs text-text-secondary mt-1 leading-relaxed">{rev.content}</p>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-center text-text-muted">這門課還沒有修課心得。</p>
                )}
              </div>
            </div>
          )}

          {/* Textbook Card */}
          <div className="bg-surface-card rounded-2xl p-4 shadow-sm border border-border-subtle">
            <h4 className="font-medium text-xs sm:text-sm text-primary mb-2.5">指定教材與參考文獻</h4>
            <div className="flex items-center gap-3">
              <div className="w-14 h-18 bg-surface-container rounded-lg overflow-hidden shrink-0 shadow-xs border border-border-subtle flex items-center justify-center relative">
                <img
                  alt="教科書封面"
                  className="w-full h-full object-cover"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDd6ngvTN1ezFh1VlzS94FFI8ie2w5Qt0sgJoG-Hh8FctBrtKX67GmBe4-JXt2Hu_jcOF3o0NFP9_2k8ZziFL8DtPsYsVCtMvTW7Y9O97DEMD23773MlGLPavitegRDQ7scSNAg4xyVL2-kMJUG9xs70JfvsSmC9uGbJws7gJ1jlWKX4lR6abi7oGfa8CmVDr6e7_22YB6AO5TPgOgl8exSZxHxXVB05xkUrt3nIx-vZFwHjWX5qdBg"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <span className="material-symbols-outlined text-primary text-[1.5rem] absolute pointer-events-none">
                  menu_book
                </span>
              </div>
              <div className="flex-1 min-w-0 text-xs">
                <h5 className="font-semibold text-on-surface line-clamp-1">
                  {course.syllabus?.textbook?.title || "Brunner & Suddarth's Textbook of Medical-Surgical Nursing"}
                </h5>
                <p className="text-[0.6875rem] text-text-muted mt-0.5">
                  {course.syllabus?.textbook?.edition || '15th Edition • Wolters Kluwer'}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[0.6875rem] font-semibold">
                    圖書館有紙本 4 冊
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-primary text-[0.6875rem] font-semibold">
                    電子書在庫
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SDGs 聯合國永續發展目標 (SDGs 目標) - Official NTUNHS system10.ntunhs.edu.tw format */}
          <div className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-sm border border-border-subtle">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-semibold text-sm shrink-0">
                  <span className="material-symbols-outlined text-[1.25rem]">eco</span>
                </span>
                <div>
                  <h4 className="font-medium text-xs sm:text-sm text-primary flex items-center gap-1.5 flex-wrap">
                    <span>SDGs 目標</span>
                  </h4>
                  <p className="text-[0.6875rem] text-text-muted mt-0.5">
                    本校培育具備永續發展關懷之專業人才，本課程已通過校級永續指標對應檢核
                  </p>
                </div>
              </div>
              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 shrink-0">
                已對應 {activeSdgsList.length} 項指標
              </span>
            </div>

            {/* Active SDGs Highlight Badges */}
            <div className="flex flex-wrap gap-2 mb-3.5 p-3 rounded-xl bg-surface-container-low border border-border-subtle">
              {activeSdgsList.map(item => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-card border border-border-subtle text-on-surface font-medium text-xs"
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span>{item.code} {item.name}</span>
                </div>
              ))}
            </div>

            {/* 17 SDGs Official Checklist Table (Matching NTUNHS system10.ntunhs.edu.tw) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              {SDG_LIST.map(sdg => {
                const isChecked = courseSdgs.includes(sdg.id);
                return (
                  <div
                    key={sdg.id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition ${
                      isChecked
                        ? 'bg-emerald-50/80 border-emerald-300 font-medium text-emerald-950'
                        : 'bg-surface-container-lowest/50 border-border-subtle/60 text-text-muted opacity-70'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center text-[0.75rem] shrink-0 ${
                        isChecked
                          ? 'bg-emerald-600 text-white font-semibold'
                          : 'border border-border-subtle bg-white text-transparent'
                      }`}
                    >
                      {isChecked ? '✓' : ''}
                    </span>
                    <span className="truncate" title={`${sdg.code} ${sdg.name}`}>
                      {sdg.code} {sdg.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          </>)}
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
        ) : (
        <div className="p-4 pb-safe bg-surface-card border-t border-border-subtle flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between text-xs flex-wrap gap-1">
            {hasConflict ? (
              <div className="flex items-center gap-1.5 text-rose-600 font-semibold min-w-0">
                <span className="material-symbols-outlined text-[1rem] shrink-0">warning</span>
                <span className="truncate">
                  與《{conflictCourses.map(c => c.name).join('、')}》時段衝突（週{['一','二','三','四','五','六','日'][course.day! - 1]} 第{course.periods?.join(',')}節）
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
              <span>{isInCart ? '已在模擬課表中 (點擊移出)' : '加入選課模擬車'}</span>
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
