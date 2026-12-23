import React, { useState } from 'react';
import { ActiveTab, Course, ShowToast, StudentProfile, UserAccount } from '../types';
import { SEMESTER_CODE } from '../data/semester';
import { programProgress, programsOf } from '../data/programs';
import { CREDIT_LIMIT, formatCourseTime } from '../lib/schedule';
import { ChangePasswordForm, LoginRecord } from './AccountSecurity';
import { Field } from './Field';

const TABS = [
  { key: 'profile', label: '個人帳號與基本資料', icon: 'badge' },
  { key: 'academic', label: '學籍與選課權益', icon: 'school' },
  { key: 'courses', label: '我的選課與模擬紀錄', icon: 'auto_stories' },
  { key: 'security', label: '帳號安全與密碼', icon: 'security' },
] as const;

const INPUT = 'w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm disabled:bg-surface-container-low disabled:text-text-muted';

interface StudentAccountCenterProps {
  currentUser: UserAccount | null;
  student: StudentProfile;
  scheduleCourses: Course[];
  cartCourses: Course[];
  onUpdateUser: (updatedUser: UserAccount) => void;
  onUpdateStudent: (updatedStudent: StudentProfile) => void;
  onOpenLogin: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onSwitchToAdmin: () => void;
  onLogout: () => void;
  showToast: ShowToast;
}

export const StudentAccountCenter: React.FC<StudentAccountCenterProps> = ({
  currentUser,
  student,
  scheduleCourses,
  cartCourses,
  onUpdateUser,
  onUpdateStudent,
  onOpenLogin,
  onNavigateTab,
  onSwitchToAdmin,
  onLogout,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]['key']>('profile');
  const deptPrograms = programsOf(student.department);
  
  // Profile edit form
  const [name, setName] = useState(currentUser?.name ?? student.name);
  const [email, setEmail] = useState(currentUser?.email ?? student.email ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [address, setAddress] = useState(student.address ?? '');
  const [emergencyContact, setEmergencyContact] = useState(student.emergencyContact ?? '');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const contact = { name: name.trim(), email: email.trim(), phone: phone.trim() };
    onUpdateUser({ ...currentUser, ...contact });
    onUpdateStudent({
      ...student,
      ...contact,
      address: address.trim(),
      emergencyContact: emergencyContact.trim(),
    });
    showToast('基本資料已儲存');
  };

  const totalScheduleCredits = scheduleCourses.reduce((sum, c) => sum + c.credits, 0);
  const totalCartCredits = cartCourses.reduce((sum, c) => sum + c.credits, 0);
  const creditsLeft = CREDIT_LIMIT - totalScheduleCredits;

  if (!currentUser) {
    return (
      <div className="flex flex-col w-full max-w-4xl mx-auto">
        <div className="bg-surface-card rounded-3xl p-8 sm:p-10 shadow-lg border border-border-subtle text-center flex flex-col items-center">
          <div className="w-20 h-20 rounded-3xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-[2.625rem]">account_circle</span>
          </div>
          <h1 className="text-2xl font-semibold text-on-surface">目前是訪客瀏覽</h1>
          <p className="text-sm text-text-muted mt-2 max-w-md">
            登入示範帳號或自己註冊的帳號，就能看到個人課表、預選志願和畢業學分。
          </p>

          <div className="flex items-center gap-3 mt-6">
            <button
              onClick={onOpenLogin}
              className="px-6 py-3 rounded-2xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[1.25rem]">login</span>
              <span>登入或註冊</span>
            </button>
            <button
              onClick={() => onNavigateTab('search-courses')}
              className="px-5 py-3 rounded-2xl bg-surface-container hover:bg-surface-container-high text-xs font-medium text-on-surface transition-colors"
            >
              繼續瀏覽課程
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto">
      {/* Student Banner Card */}
      <section className="relative overflow-hidden bg-primary-container text-white rounded-2xl p-6 sm:p-8 shadow-sm mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-white/15 flex items-center justify-center text-white border border-white/25 text-3xl font-medium">
                {currentUser.name.slice(0, 1)}
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-secondary-fixed border-2 border-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[0.75rem] text-on-secondary-fixed">check</span>
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-semibold text-white">
                  {currentUser.name}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-md text-xs font-medium ${
                  currentUser.role === 'admin'
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-white/15 text-white'
                }`}>
                  {currentUser.role === 'admin' ? '課程管理者' : '在學中'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-primary-fixed-dim mt-1 tabular-nums">
                {currentUser.role === 'student' ? `學號：${currentUser.studentId || currentUser.username}` : `帳號：${currentUser.username}`} • {currentUser.department}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-white/80">
                <span className="flex items-center gap-1 min-w-0">
                  <span className="material-symbols-outlined text-[0.9375rem]">mail</span>
                  <span className="break-all">{currentUser.email}</span>
                </span>
                {currentUser.phone && (
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <span className="material-symbols-outlined text-[0.9375rem]">phone</span>
                    <span className="tabular-nums">{currentUser.phone}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center sm:flex-col gap-2 shrink-0 whitespace-nowrap">
            <button
              onClick={onOpenLogin}
              className="px-4 py-2 rounded-lg bg-white text-primary hover:bg-primary-fixed font-medium text-xs flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[1rem]">switch_account</span>
              <span>切換帳號</span>
            </button>
            <button
              onClick={onLogout}
              className="px-4 py-2 rounded-lg hover:bg-white/10 text-white/90 font-medium text-xs flex items-center gap-1.5 transition-colors border border-white/20"
            >
              <span className="material-symbols-outlined text-[1rem]">logout</span>
              <span>登出</span>
            </button>
            <button
              onClick={onSwitchToAdmin}
              className="px-4 py-2 rounded-lg hover:bg-white/10 text-white/90 font-medium text-xs flex items-center gap-1.5 transition-colors border border-white/20"
              title="切換至教務處課務管理員視角"
            >
              <span className="material-symbols-outlined text-[1rem]">admin_panel_settings</span>
              <span>管理端（展示用）</span>
            </button>
          </div>
        </div>

        {/* 4 Academic Mini Badges */}
        <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10 text-center">
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/80">累積 GPA（模擬）</div>
            <div className="text-lg font-semibold text-secondary-fixed mt-0.5">{student.gpa ? student.gpa.toFixed(2) : '-'}</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/80">班排名（模擬）</div>
            <div className="text-lg font-semibold text-white mt-0.5">{student.rank}</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/80">正式排定學分</div>
            <div className="text-lg font-semibold text-white mt-0.5">{totalScheduleCredits} 學分</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/80">預選模擬志願</div>
            <div className="text-lg font-semibold text-white mt-0.5">{cartCourses.length} 門 ({totalCartCredits} 學分)</div>
          </div>
        </div>
      </section>

      {/* Tabs Navigation */}
      <div className="flex overflow-x-auto no-scrollbar border-b border-border-subtle bg-surface-card rounded-t-2xl px-3 sm:px-6 pt-2 shadow-xs gap-1 sm:gap-2">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            aria-pressed={activeTab === t.key}
            className={`py-3.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition shrink-0 ${
              activeTab === t.key
                ? 'border-primary text-primary'
                : 'border-transparent text-text-muted hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[1.125rem]">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      <div className="bg-surface-card rounded-b-2xl p-6 shadow-sm border border-t-0 border-border-subtle">
        {/* Tab 1: Profile */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-5 max-w-3xl">
            <div>
              <h2 className="font-semibold text-base text-primary mb-1">基本資料</h2>
              <p className="text-xs text-text-muted">
                資料只存在這台裝置，不會傳到學校。
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="姓名">
                <input type="text" required value={name} onChange={e => setName(e.target.value)} className={INPUT} />
              </Field>
              <Field label={currentUser.role === 'student' ? '學號（登入帳號）' : '登入帳號'}>
                <input
                  type="text"
                  disabled
                  value={currentUser.studentId || currentUser.username}
                  className={`${INPUT} tabular-nums`}
                />
              </Field>
              <Field label="系所與班級" hint="由學籍資料帶入，不能自行修改">
                <input type="text" disabled value={currentUser.department} className={INPUT} />
              </Field>
              <div>
                <p className="block text-xs font-medium text-on-surface mb-1">學籍狀態</p>
                <div className="px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-container-low text-xs font-medium text-secondary flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>
                  <span>{student.status || '在學'}（{[student.grade, student.classGroup].filter(Boolean).join(' ') || '年級未設定'}）</span>
                </div>
              </div>
              <Field label="Email">
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className={INPUT} />
              </Field>
              <Field label="手機">
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={`${INPUT} tabular-nums`} />
              </Field>
            </div>

            <Field label="通訊地址（可留空）">
              <input type="text" autoComplete="off" value={address} onChange={e => setAddress(e.target.value)} className={INPUT} />
            </Field>

            <Field label="緊急聯絡人（可留空）">
              <input
                type="text"
                autoComplete="off"
                value={emergencyContact}
                onChange={e => setEmergencyContact(e.target.value)}
                placeholder="稱謂與電話"
                className={INPUT}
              />
            </Field>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[1rem]">save</span>
                <span>儲存基本資料</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Academic Progress & Allocation Rules */}
        {activeTab === 'academic' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-semibold text-base text-primary mb-1">學籍與選課權益</h2>
              <p className="text-xs text-text-muted">
                {SEMESTER_CODE} 修業狀況、選課分發方式與學程進度
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-surface-container-low border border-border-subtle">
                <div className="text-xs text-text-muted flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-primary">shuffle</span>
                  <span>選課分發方式</span>
                </div>
                <div className="text-xl font-semibold text-primary mt-2">志願序隨機分發</div>
                <p className="text-[0.6875rem] text-text-muted mt-1 leading-relaxed">
                  截止後依學分上限與志願序電腦隨機分發，不分等級、不加權，也不看登記先後。
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-low border border-border-subtle">
                <div className="text-xs text-text-muted flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-secondary">credit_card</span>
                  <span>每學期學分上限</span>
                </div>
                <div className="text-xl font-semibold text-secondary mt-2">{CREDIT_LIMIT} 學分</div>
                <p className="text-[0.6875rem] text-text-muted mt-1 leading-relaxed">
                  目前已選上 {totalScheduleCredits} 學分，
                  {creditsLeft > 0 ? `還可以再選 ${creditsLeft} 學分。` : '已達上限。'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-low border border-border-subtle">
                <div className="text-xs text-text-muted flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-amber-600">verified</span>
                  <span>先修檢查</span>
                </div>
                <div className="text-xl font-semibold text-amber-600 mt-2">自動比對</div>
                <p className="text-[0.6875rem] text-text-muted mt-1 leading-relaxed">
                  已及格科目會在選課時自動比對先修條件，未符合的課程會以黃色標示。
                </p>
              </div>
            </div>

            {/* 本系學程：依學校公開資料（src/data/programs.ts） */}
            {deptPrograms ? (
              <div className="p-5 rounded-2xl bg-primary/5 border border-primary/15 space-y-3">
                <div>
                  <h3 className="font-semibold text-base text-primary">{deptPrograms[0]}學程</h3>
                  {deptPrograms[1].rule && <p className="text-xs text-text-secondary mt-0.5">{deptPrograms[1].rule}</p>}
                </div>
                {deptPrograms[1].programs.map(p => {
                  const enrolled = student.microDegree === p.name;
                  const prog = p.courses ? programProgress(p, student.passedCourses ?? [], scheduleCourses.map(c => c.name)) : null;
                  const target = p.credits ?? student.microDegreeTarget;
                  const done = prog ? prog.doneCredits : student.microDegreeCredits;
                  const going = prog ? prog.inProgressCredits : 0;
                  return (
                    <div
                      key={p.name}
                      className={`p-4 rounded-xl border ${enrolled ? 'bg-surface-card border-primary/30' : 'bg-surface-card/60 border-border-subtle'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-on-surface">{p.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold ${
                                enrolled ? 'bg-primary text-white' : 'bg-surface-container-low text-text-muted'
                              }`}
                            >
                              {enrolled ? '修讀中' : '未修讀'}
                            </span>
                          </div>
                          <p className="text-[0.6875rem] text-text-muted mt-0.5">
                            {[p.credits && `最低 ${p.credits} 學分`, p.creditNote].filter(Boolean).join('，')}
                          </p>
                        </div>
                        {enrolled && target > 0 && (
                          <div className="text-right shrink-0">
                            <div className="text-[0.6875rem] text-text-muted">已及格{going > 0 ? '＋修課中' : ''}</div>
                            <div className="text-lg font-semibold font-mono text-primary">
                              {done}{going > 0 && <span className="text-secondary">+{going}</span>} / {target}
                            </div>
                          </div>
                        )}
                      </div>
                      {enrolled && target > 0 && (
                        <>
                          <div className="w-full h-2 rounded-full bg-border-subtle mt-3 overflow-hidden flex">
                            <div className="h-full bg-primary" style={{ width: `${Math.min(100, (done / target) * 100)}%` }}></div>
                            <div className="h-full bg-secondary/60" style={{ width: `${Math.min(100 - Math.min(100, (done / target) * 100), (going / target) * 100)}%` }}></div>
                          </div>
                          <div className="flex justify-between items-center gap-3 text-[0.6875rem] text-text-muted mt-2">
                            <span>
                              {prog
                                ? `已及格：${prog.done.map(c => c.name).join('、') || '無'}${prog.inProgress.length ? `；本學期修課中：${prog.inProgress.map(c => c.name).join('、')}` : ''}`
                                : '學分進度為示範資料'}
                            </span>
                            <span className="shrink-0">{done + going >= target ? '修完本學期即達門檻' : `還差 ${target - done - going} 學分`}</span>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
                <div className="flex justify-between items-center text-[0.6875rem] text-text-muted">
                  <span>資料來源：{deptPrograms[1].source}</span>
                  <button onClick={() => onNavigateTab('search-courses')} className="text-primary font-semibold hover:underline">
                    搜尋學程課程 →
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-surface-container-low border border-border-subtle text-xs text-text-muted">
                尚未申請修讀學程。可到「課程查詢」搜尋有興趣的跨領域課程。
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => onNavigateTab('graduation-audit')}
                className="px-5 py-2.5 rounded-xl bg-secondary text-white font-medium text-xs shadow-sm hover:bg-secondary/90 flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[1rem]">school</span>
                <span>查看畢業審查</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Current Course Lists */}
        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-base text-primary mb-1">本學期課表與預選清單</h2>
                <p className="text-xs text-text-muted">要調整課程請到選課頁</p>
              </div>
              <button
                onClick={() => onNavigateTab('simulation-cart')}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-medium shadow-xs hover:bg-primary-container flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[1rem]">tune</span>
                <span>前往預選清單</span>
              </button>
            </div>

            {/* Official Schedule Courses */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-on-surface flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-secondary">event_available</span>
                  <span>{SEMESTER_CODE} 週課表 ({scheduleCourses.length} 門，共 {totalScheduleCredits} 學分)</span>
                </span>
                <button
                  onClick={() => onNavigateTab('my-schedule')}
                  className="text-xs text-primary font-medium hover:underline"
                >
                  檢視本學期課表 →
                </button>
              </div>

              <div className="space-y-2">
                {scheduleCourses.map(course => (
                  <div
                    key={course.id}
                    className="p-3.5 rounded-xl bg-surface-container-low border border-border-subtle flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-on-surface">{course.name}</span>
                        <span className="font-mono text-primary font-semibold">{course.code}</span>
                        <span className="px-2 py-0.2 rounded bg-surface-container text-text-muted font-semibold">
                          {course.category}
                        </span>
                      </div>
                      <div className="text-text-muted mt-1">
                        {course.teacher} • {formatCourseTime(course)} • {course.location}
                      </div>
                    </div>
                    <span className="font-semibold text-primary font-mono text-sm">
                      {course.credits} 學分
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Simulation Cart Courses */}
            <div className="pt-2">
              <span className="text-xs font-medium text-on-surface flex items-center gap-1 mb-2">
                <span className="material-symbols-outlined text-[1rem] text-amber-600">auto_awesome</span>
                <span>預選清單 ({cartCourses.length} 門)</span>
              </span>

              <div className="space-y-2">
                {cartCourses.map(course => (
                  <div
                    key={course.id}
                    className="p-3 rounded-xl bg-surface-container-low border border-border-subtle flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-on-surface">{course.name}</div>
                      <div className="text-text-muted mt-0.5">
                        {course.teacher} • {formatCourseTime(course)} • {course.location}
                      </div>
                    </div>
                    <span className="font-semibold text-secondary font-mono">
                      {course.credits} 學分
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Security */}
        {activeTab === 'security' && (
          <div className="space-y-6 max-w-xl">
            <div>
              <h2 className="font-semibold text-base text-primary mb-1">修改密碼</h2>
              <p className="text-xs text-text-muted">密碼會加鹽雜湊後存在這台裝置，不會保存原文。</p>
            </div>
            <ChangePasswordForm user={currentUser} onUpdateUser={onUpdateUser} showToast={showToast} />
            <div className="pt-4 border-t border-border-subtle">
              <h2 className="font-semibold text-base text-primary mb-2">登入紀錄</h2>
              <LoginRecord user={currentUser} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
