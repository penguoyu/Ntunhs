import React from 'react';
import { Course, ShowToast, StudentProfile } from '../types';
import { SEMESTER_CODE } from '../data/semester';
import { AuditCategoryKey } from '../data/graduation';
import { buildAudit } from '../lib/audit';
import { checkPrerequisite } from '../lib/schedule';
import printSheetCss from '../styles/print-sheet.css?url';

const RING = 251.2; // 圓環周長 2πr，r = 40

const CATEGORY_META: { key: AuditCategoryKey; label: string; icon: string; iconTone: string; bar: string }[] = [
  { key: 'common', label: '校訂共同必修', icon: 'school', iconTone: 'text-secondary', bar: 'bg-secondary' },
  { key: 'required', label: '系專業必修', icon: 'trending_up', iconTone: 'text-general-sky', bar: 'bg-general-sky' },
  { key: 'elective', label: '系專業選修', icon: 'pending_actions', iconTone: 'text-clinical-purple', bar: 'bg-clinical-purple' },
  { key: 'general', label: '博雅通識領域', icon: 'menu_book', iconTone: 'text-tertiary-container', bar: 'bg-tertiary-container' },
];

interface GraduationAuditProps {
  student: StudentProfile;
  /** 目前課表（本學期修習中） */
  scheduleCourses: Course[];
  /** 預選清單 */
  cartCourses: Course[];
  onFilterMissingCourses: () => void;
  showToast: ShowToast;
}

export const GraduationAudit: React.FC<GraduationAuditProps> = ({
  student,
  scheduleCourses,
  cartCourses,
  onFilterMissingCourses,
  showToast,
}) => {
  const audit = buildAudit(student, scheduleCourses);
  const sdgDone = audit.sdgCount >= audit.sdgRequired;
  const prereqCourses = cartCourses
    .filter(c => c.requires?.length)
    .map(course => ({ course, check: checkPrerequisite(course, student) }));

  /** 產生可列印的學分核算單，用瀏覽器「另存為 PDF」下載 */
  const handleDownloadPDF = () => {
    const w = window.open('', '_blank');
    if (!w) {
      showToast('瀏覽器擋住了新視窗，請允許彈出視窗後再試一次', 'error');
      return;
    }
    // 用 DOM API 組出核算單：所有資料都以 textContent 寫入，不拼接 HTML 字串，避免 XSS
    const doc = w.document;
    doc.documentElement.lang = 'zh-Hant';
    doc.title = `學分核算單_${student.studentId}`;
    // 樣式用打包後的 CSS 檔，不寫 inline <style>，網站的 CSP（style-src 'self'）才不會擋掉
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(printSheetCss, window.location.href).href;
    doc.head.appendChild(link);

    const el = (tag: string, text?: string | number, className?: string) => {
      const node = doc.createElement(tag);
      if (text !== undefined) node.textContent = String(text);
      if (className) node.className = className;
      return node;
    };
    const table = (headers: string[], rows: (string | number)[][]) => {
      const t = el('table');
      const headRow = el('tr');
      headers.forEach(h => headRow.appendChild(el('th', h)));
      t.appendChild(el('thead')).appendChild(headRow);
      const body = t.appendChild(el('tbody'));
      rows.forEach(r => {
        const tr = body.appendChild(el('tr'));
        r.forEach(cell => tr.appendChild(el('td', cell)));
      });
      return t;
    };

    const body = doc.body;
    body.appendChild(el('h1', '國立臺北護理健康大學　學分核算單（模擬）'));
    body.appendChild(el('p', `${student.name}　${student.studentId}　${student.department}`));
    body.appendChild(
      el(
        'p',
        `畢業門檻 ${audit.total} 學分，已取得 ${audit.earned}，本學期修習中 ${audit.inProgress}，全數通過後仍缺 ${audit.remaining} 學分`
      )
    );
    body.appendChild(
      table(
        ['類別', '應修', '已取得', '本學期修習中', '通過後仍缺'],
        CATEGORY_META.map(meta => {
          const cat = audit.categories[meta.key];
          return [meta.label, cat.required, cat.earned, cat.inProgress, cat.missing];
        })
      )
    );
    const courseRows = scheduleCourses.map(c => [c.code, c.name, c.credits, c.category]);
    body.appendChild(table(['課號', '本學期課程', '學分', '類別'], courseRows.length ? courseRows : [['無', '', '', '']]));
    body.appendChild(
      el(
        'p',
        `SDGs：已涵蓋 ${audit.sdgCount} 項（畢業需 ${audit.sdgRequired} 項）。本表為選課系統模擬資料，正式成績以教務處為準。產生時間：${new Date().toLocaleString('zh-TW')}`,
        'note'
      )
    );
    const printBtn = el('button', '列印／另存為 PDF');
    printBtn.addEventListener('click', () => w.print());
    body.appendChild(printBtn);
    // 等樣式載入後再跳出列印視窗，列印出來才有表格框線
    if (link.sheet) setTimeout(() => w.print(), 300);
    else link.addEventListener('load', () => w.print(), { once: true });
  };

  return (
    <div className="flex flex-col w-full max-w-3xl mx-auto">
      <div className="mb-4">
        <h1 className="text-xl font-semibold text-on-surface">畢業審查</h1>
        <p className="text-xs text-text-muted mt-0.5">依目前課表即時計算畢業學分缺額；已取得的學分、GPA 與排名為模擬資料。</p>
      </div>

      {/* Student Profile Identity Card */}
      <div className="relative overflow-hidden bg-primary-container text-white rounded-2xl p-5 sm:p-6 shadow-md mb-6">
        <div className="absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-surface-tint/30 pointer-events-none blur-xl"></div>
        <div className="flex items-start justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 rounded-full bg-primary-fixed-dim/30 flex items-center justify-center text-primary-fixed">
                <span className="material-symbols-outlined text-[2rem]">account_circle</span>
              </div>
              <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-secondary-container flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary"></span>
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-semibold text-lg sm:text-xl text-white tracking-tight">{student.name}</h2>
                <span className="text-xs bg-secondary-container text-on-secondary-container px-2.5 py-0.5 rounded-full font-medium">
                  {student.status}
                </span>
              </div>
              <span className="text-xs text-on-primary-container truncate mt-1">
                {student.department} • 學號 {student.studentId}
              </span>
            </div>
          </div>

          <button
            onClick={() => showToast('已依目前課表重新計算學分（模擬資料，尚未串接 e-Portfolio）', 'info')}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 transition shrink-0"
            aria-label="重新同步學分"
            title="重新同步學分"
          >
            <span className="material-symbols-outlined text-[1.25rem]">sync</span>
          </button>
        </div>

        {/* 3 Metric Pills */}
        <div className="mt-4 pt-3 grid grid-cols-3 gap-2 text-center relative z-10 bg-primary/40 rounded-xl p-3 backdrop-blur-sm border border-white/10">
          <div className="flex flex-col">
            <span className="text-[0.6875rem] text-on-primary-container">當前學期</span>
            <span className="font-semibold text-sm sm:text-base text-white mt-0.5">{SEMESTER_CODE}</span>
          </div>
          <div className="flex flex-col border-x border-white/15">
            <span className="text-[0.6875rem] text-on-primary-container">累積 GPA</span>
            <span className="font-semibold text-sm sm:text-base text-secondary-fixed mt-0.5">
              {student.gpa.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[0.6875rem] text-on-primary-container">班排名</span>
            <span className="font-semibold text-sm sm:text-base text-white mt-0.5">{student.rank}</span>
          </div>
        </div>
      </div>

      {/* Total Credit Progress Card */}
      <div className="bg-surface-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border-subtle flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
          <h2 className="flex items-center gap-1.5 text-primary font-semibold text-base">
            <span className="material-symbols-outlined text-[1.375rem]">donut_large</span>
            <span>總修業學分進度</span>
          </h2>
          <span className="text-xs text-text-muted font-medium">畢業門檻 {audit.total} 學分</span>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
          {/* 圓環：外圈為已取得 + 本學期修習中，內層為已取得 */}
          <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="40" fill="transparent" className="stroke-border-subtle" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="#0f4c81"
                strokeWidth="10"
                strokeDasharray={RING}
                strokeDashoffset={RING * (1 - Math.min(1, (audit.earned + audit.inProgress) / audit.total))}
                className="opacity-90"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="#006b5f"
                strokeWidth="10"
                strokeDasharray={RING}
                strokeDashoffset={RING * (1 - Math.min(1, audit.earned / audit.total))}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-semibold text-2xl text-primary leading-none">
                {Math.round((audit.earned / audit.total) * 100)}%
              </span>
              <span className="text-[0.6875rem] text-text-muted mt-1 font-semibold">已取得</span>
            </div>
          </div>

          {/* Breakdown bars */}
          <div className="flex flex-col justify-center gap-3 flex-1 w-full text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low border border-border-subtle">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary shrink-0"></span>
                <span className="font-semibold text-text-secondary">已取得實得學分</span>
              </div>
              <span className="font-semibold text-sm text-on-surface">
                {audit.earned} <span className="text-xs text-text-muted font-normal">分</span>
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low border border-border-subtle">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0"></span>
                <span className="font-semibold text-text-secondary">本學期修習中（{scheduleCourses.length} 門）</span>
              </div>
              <span className="font-semibold text-sm text-primary">
                +{audit.inProgress} <span className="text-xs text-text-muted font-normal">分</span>
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low border border-border-subtle">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-conflict-danger shrink-0"></span>
                <span className="font-semibold text-text-secondary">未來尚缺學分</span>
              </div>
              <span className="font-semibold text-sm text-conflict-danger">
                {audit.remaining} <span className="text-xs text-text-muted font-normal">分</span>
              </span>
            </div>
          </div>
        </div>

        {/* Estimation Banner */}
        <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between text-xs border border-border-subtle">
          <div className="flex items-center gap-2 text-text-secondary">
            <span className="material-symbols-outlined text-secondary text-[1.125rem]">verified</span>
            <span>本學期全數通過後</span>
          </div>
          <span className="text-secondary font-semibold text-sm">
            {(((audit.earned + audit.inProgress) / audit.total) * 100).toFixed(1)}% ({audit.earned + audit.inProgress} /{' '}
            {audit.total})
          </span>
        </div>
      </div>

      {/* 各類別學分 */}
      <div className="bg-surface-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border-subtle flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
          <h2 className="flex items-center gap-1.5 text-primary font-semibold text-base">
            <span className="material-symbols-outlined text-[1.25rem]">bar_chart</span>
            <span>各類別學分</span>
          </h2>
          <span className="text-xs text-text-muted">修習中的課來自目前課表</span>
        </div>

        <div className="flex flex-col gap-3 text-xs">
          {CATEGORY_META.map(meta => {
            const cat = audit.categories[meta.key];
            const done = cat.earned >= cat.required;
            return (
              <div
                key={meta.key}
                className="bg-surface-container-lowest p-4 rounded-xl border border-border-subtle flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`material-symbols-outlined text-[1.125rem] ${meta.iconTone}`}>
                      {done ? 'check_circle' : meta.icon}
                    </span>
                    <span className="font-semibold text-sm text-on-surface">{meta.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[0.6875rem] font-semibold px-2 py-0.5 rounded-full ${
                        done
                          ? 'text-on-secondary-container bg-secondary-container'
                          : cat.missing === 0
                            ? 'text-primary bg-primary-fixed'
                            : 'text-on-error-container bg-error-container'
                      }`}
                    >
                      {done ? '已修畢' : cat.missing === 0 ? '本學期通過後修畢' : `尚缺 ${cat.missing} 學分`}
                    </span>
                    <span className="font-semibold text-sm text-on-surface">
                      {cat.earned} / {cat.required}
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden flex">
                  <div className={`h-full ${meta.bar}`} style={{ width: `${cat.percent}%` }}></div>
                  <div
                    className={`h-full ${meta.bar} opacity-40`}
                    style={{ width: `${Math.min(100 - cat.percent, (cat.inProgress / cat.required) * 100)}%` }}
                  ></div>
                </div>
                <span className="text-text-muted">
                  {cat.inProgress > 0
                    ? `本學期修習中：${cat.inProgressCourses.map(c => c.name).join('、')}（共 ${cat.inProgress} 學分）`
                    : done
                      ? '此類別已修畢。'
                      : '本學期沒有修習此類別的課程。'}
                </span>
                {meta.key === 'general' && audit.generalMissing.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    {audit.generalMissing.map(m => (
                      <span
                        key={m.area}
                        title={m.taking.length ? `本學期修習中：${m.taking.map(c => c.name).join('、')}` : undefined}
                        className={`text-[0.6875rem] px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1 ${
                          m.remaining === 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        <span className={`material-symbols-outlined text-[0.875rem] ${m.remaining === 0 ? 'text-emerald-600' : 'text-conflict-danger'}`}>
                          {m.remaining === 0 ? 'check' : 'priority_high'}
                        </span>
                        {m.remaining === 0
                          ? `${m.area} 修習中可補足`
                          : `缺 ${m.area} ${m.remaining} 學分${m.inProgress ? `（修習中 ${m.inProgress}）` : ''}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* SDGs 永續課程門檻 */}
          <div className="bg-surface-container-lowest p-4 rounded-xl border border-emerald-200/80 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-600 text-[1.125rem]">eco</span>
                <span className="font-semibold text-sm text-on-surface">SDGs 永續課程門檻</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[0.6875rem] font-semibold px-2 py-0.5 rounded-full ${
                    sdgDone ? 'text-emerald-800 bg-emerald-100' : 'text-on-error-container bg-error-container'
                  }`}
                >
                  {sdgDone ? '已達標' : `尚缺 ${audit.sdgRequired - audit.sdgCount} 項`}
                </span>
                <span className="font-semibold text-sm text-emerald-800">
                  {audit.sdgCount} / {audit.sdgRequired} 項
                </span>
              </div>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full"
                style={{ width: `${Math.min(100, (audit.sdgCount / audit.sdgRequired) * 100)}%` }}
              ></div>
            </div>
            <span className="text-text-muted text-xs">
              已修課程涵蓋 {audit.sdgEarned} 項
              {audit.sdgNew.length > 0 && `，本學期課表再新增 ${audit.sdgNew.map(id => `SDG ${id}`).join('、')}`}
              ，合計 {audit.sdgCount} 項 SDGs 目標（畢業需 {audit.sdgRequired} 項；本學期課程的 SDGs 依課名自動對應，模擬）。
            </span>
          </div>
        </div>
      </div>

      {/* 先修條件：依預選清單與已及格科目即時檢核 */}
      <div className="bg-surface-card rounded-2xl p-5 sm:p-6 shadow-sm border border-border-subtle flex flex-col gap-4 mb-6">
        <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
          <h2 className="flex items-center gap-1.5 text-primary font-semibold text-base">
            <span className="material-symbols-outlined text-[1.25rem]">account_tree</span>
            <span>預選課程的先修條件</span>
          </h2>
        </div>

        {prereqCourses.length === 0 ? (
          <p className="text-xs text-text-muted py-2">預選清單中沒有設先修條件的課程。</p>
        ) : (
          <div className="space-y-3 text-xs">
            {prereqCourses.map(({ course, check }) => (
              <div
                key={course.id}
                className="p-3.5 rounded-xl bg-surface-container-low border border-border-subtle flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${check.met ? 'bg-secondary' : 'bg-amber-500'}`}></span>
                    <span className="font-semibold text-sm text-on-surface truncate">{course.name}</span>
                    <span className="text-text-muted shrink-0">{course.credits} 學分</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-semibold text-[0.6875rem] flex items-center gap-1 shrink-0 ${
                      check.met ? 'bg-secondary-container text-on-secondary-container' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[0.875rem]">{check.met ? 'lock_open' : 'lock'}</span>
                    {check.met ? '可修' : '未符先修'}
                  </span>
                </div>
                {(course.requires ?? []).map(group => {
                  const ok = !check.missing.includes(group);
                  return (
                    <div key={group.join('|')} className="flex items-center gap-1.5 text-text-secondary pl-4">
                      <span
                        className={`material-symbols-outlined text-[1rem] ${ok ? 'text-secondary' : 'text-amber-600'}`}
                      >
                        {ok ? 'check_circle' : 'error'}
                      </span>
                      <span>
                        《{group.join('》或《')}》{ok ? '已及格' : '尚未及格'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom CTA Buttons */}
      <div className="flex flex-col gap-3">
        <button
          onClick={onFilterMissingCourses}
          className="w-full py-3.5 bg-primary text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-sm hover:bg-primary-container active:scale-[0.98] transition"
        >
          <span className="material-symbols-outlined text-[1.25rem]">filter_alt</span>
          <span>查看可補足通識缺額的課程</span>
        </button>

        <button
          onClick={handleDownloadPDF}
          className="w-full py-3 bg-surface-card hover:bg-surface-container text-primary font-medium text-xs sm:text-sm rounded-xl border border-border-subtle flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition"
        >
          <span className="material-symbols-outlined text-[1.125rem]">download</span>
          <span>下載學分核算單（PDF）</span>
        </button>
      </div>
    </div>
  );
};
