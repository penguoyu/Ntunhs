import React from 'react';
import { Course } from '../types';
import { DEPARTMENTS_BY_COLLEGE } from '../data/departments';
import { SEMESTER_CODE } from '../data/semester';
import { seatsLeft } from '../lib/schedule';

interface AdminAnalyticsProps {
  courses: Course[];
  onViewCourseDetail: (course: Course) => void;
}

/** 已選人數占名額的百分比 */
const fillRate = (enrolled: number, capacity: number) => (capacity > 0 ? Math.round((enrolled / capacity) * 100) : 0);

const isGeneral = (c: Course) => c.category === '博雅通識' || c.college === '通識中心';

export const AdminAnalytics: React.FC<AdminAnalyticsProps> = ({ courses, onViewCourseDetail }) => {
  // 依學院統計專業課程；博雅通識在真實資料中掛在各學院底下，另外以課程類別獨立統計
  const stat = (label: string, list: Course[]) => {
    const capacity = list.reduce((sum, c) => sum + c.capacity, 0);
    const enrolled = list.reduce((sum, c) => sum + c.enrolled, 0);
    return { label, count: list.length, capacity, enrolled, rate: fillRate(enrolled, capacity) };
  };
  const total = stat('全校', courses);
  const generalCourses = courses.filter(isGeneral);
  const majorCourses = courses.filter(c => !isGeneral(c));
  const collegeStats = [
    ...DEPARTMENTS_BY_COLLEGE.map(([college]) => stat(college, majorCourses.filter(c => c.college === college))),
    stat('通識教育（博雅通識課）', generalCourses),
  ].filter(c => c.count > 0);
  const departmentCount = new Set(majorCourses.map(c => c.department)).size;
  const fullCount = courses.filter(c => seatsLeft(c) === 0).length;
  const estimatedCount = courses.filter(c => c.capacityEstimated).length;

  // 滿額率最高的 8 門；滿額率相同時，修課人數多的排前面
  const fullestCourses = [...courses]
    .sort((a, b) => b.enrolled / b.capacity - a.enrolled / a.capacity || b.enrolled - a.enrolled)
    .slice(0, 8);

  const metrics = [
    {
      label: '開課總量',
      icon: 'menu_book',
      tone: 'text-primary',
      value: `${total.count.toLocaleString()} 門`,
      note: `${departmentCount} 個系所的專業課程，加上通識 ${generalCourses.length} 門`,
    },
    {
      label: '總名額',
      icon: 'chair_alt',
      tone: 'text-secondary',
      value: `${total.capacity.toLocaleString()} 席`,
      note: estimatedCount > 0 ? `其中 ${estimatedCount} 門的名額依歷年修課人數推估` : '各課程名額加總',
    },
    {
      label: '已選人次',
      icon: 'group_add',
      tone: 'text-amber-700',
      value: `${total.enrolled.toLocaleString()} 人`,
      note: `平均每門課 ${total.count > 0 ? Math.round(total.enrolled / total.count) : 0} 人`,
    },
    {
      label: '整體滿額率',
      icon: 'speed',
      tone: 'text-emerald-700',
      value: `${total.rate}%`,
      note: `${fullCount} 門已額滿`,
    },
  ];

  return (
    <div className="flex flex-col w-full max-w-[1680px] mx-auto">
      <section className="w-full bg-surface-card shadow-xs px-4 sm:px-6 py-4 sm:py-5 mb-6 rounded-2xl border border-border-subtle">
        <h1 className="text-xl sm:text-2xl font-semibold text-primary tracking-tight">選課狀況與名額分析</h1>
        <p className="text-xs text-text-muted mt-1">
          依目前的課程資料即時統計各學院的開課數、已選人數和滿額率，資料為 {SEMESTER_CODE} 學期。
        </p>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {metrics.map(m => (
          <div key={m.label} className="p-5 rounded-2xl bg-surface-card border border-border-subtle shadow-xs">
            <div className="flex items-center justify-between text-text-muted text-xs font-medium">
              <span>{m.label}</span>
              <span className={`material-symbols-outlined text-[1.25rem] ${m.tone}`} aria-hidden>
                {m.icon}
              </span>
            </div>
            <div className={`text-2xl font-semibold mt-2 ${m.tone}`}>{m.value}</div>
            <div className="text-[0.6875rem] text-text-muted mt-1">{m.note}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 各學院滿額率 */}
        <section className="bg-surface-card rounded-2xl p-5 shadow-xs border border-border-subtle">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-4">
            <h2 className="font-semibold text-sm text-primary flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[1.125rem]" aria-hidden>account_balance</span>
              <span>各學院開課規模與滿額率</span>
            </h2>
            <span className="text-xs text-text-muted">{SEMESTER_CODE} 學期</span>
          </div>

          <div className="space-y-4">
            {collegeStats.map(c => (
              <div key={c.label} className="p-3.5 rounded-xl bg-surface-container-low border border-border-subtle">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs mb-1.5">
                  <div className="font-semibold text-on-surface flex flex-wrap items-center gap-x-2">
                    <span>{c.label}</span>
                    <span className="text-text-muted font-normal">{c.count} 門課程</span>
                  </div>
                  <div className="font-mono font-semibold text-primary">
                    {c.enrolled.toLocaleString()} / {c.capacity.toLocaleString()} 席（{c.rate}%）
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-border-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      c.rate >= 90 ? 'bg-rose-500' : c.rate >= 75 ? 'bg-amber-500' : 'bg-primary'
                    }`}
                    style={{ width: `${Math.min(100, c.rate)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 滿額率最高的課程 */}
        <section className="bg-surface-card rounded-2xl p-5 shadow-xs border border-border-subtle">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle mb-4">
            <h2 className="font-semibold text-sm text-primary flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[1.125rem] text-tertiary" aria-hidden>local_fire_department</span>
              <span>滿額率最高的 8 門課</span>
            </h2>
            <span className="text-xs text-text-muted">可作為評估加開班次的參考</span>
          </div>

          <ol className="space-y-2">
            {fullestCourses.map((c, i) => {
              const fill = fillRate(c.enrolled, c.capacity);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onViewCourseDetail(c)}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-surface-container-low border border-transparent hover:border-border-subtle flex items-center justify-between text-xs transition"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center font-semibold text-[0.6875rem] shrink-0 ${
                          i < 3 ? 'bg-tertiary-container text-white' : 'bg-surface-container text-text-muted'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-on-surface truncate">{c.name}</span>
                        <span className="block text-[0.6875rem] text-text-muted truncate">
                          {c.teacher}・{c.department}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 ml-3 px-2 py-0.5 rounded-full font-semibold font-mono text-[0.6875rem] ${
                        fill >= 100
                          ? 'bg-rose-100 text-rose-800'
                          : fill >= 85
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {c.enrolled}/{c.capacity}（{fill}%）
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
};
