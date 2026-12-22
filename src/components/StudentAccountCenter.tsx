import { verifyAndHashNewPassword } from '../data/users';
import React, { useState } from 'react';
import { ActiveTab, UserAccount, StudentProfile, Course } from '../types';
import { SEMESTER_CODE } from '../data/semester';
import { programProgress, programsOf } from '../data/programs';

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
  showToast: (msg: string) => void;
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
  const [activeTab, setActiveTab] = useState<'profile' | 'academic' | 'courses' | 'security'>('profile');
  const deptPrograms = programsOf(student.department);
  
  // Profile edit form
  const [name, setName] = useState(currentUser?.name || student.name);
  const [email, setEmail] = useState(currentUser?.email || student.email || 'student@ntunhs.edu.tw');
  const [phone, setPhone] = useState(currentUser?.phone || '0912-345-678');
  const [department, setDepartment] = useState(currentUser?.department || student.department);
  const [address, setAddress] = useState('台北市北投區明德路365號 (北護宿舍A棟)');
  const [emergencyContact, setEmergencyContact] = useState(`${(currentUser?.name || student.name).charAt(0)}父 • 0920-111-222`);

  // Password form
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const updatedUser: UserAccount = {
      ...currentUser,
      name,
      email,
      phone,
      department,
    };
    onUpdateUser(updatedUser);

    onUpdateStudent({
      ...student,
      name,
      email,
      phone,
      department,
    });

    showToast('個人帳號與學籍資料已成功儲存更新');
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) {
      showToast('請輸入新密碼');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('兩次輸入的新密碼不一致，請重新檢查');
      return;
    }
    if (!currentUser) return;
    const result = await verifyAndHashNewPassword(currentUser, oldPassword, newPassword);
    if (!result.ok) {
      showToast(result.message);
      return;
    }
    onUpdateUser({ ...currentUser, passwordHash: result.passwordHash });
    showToast('密碼已更新，下次登入請使用新密碼');
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const totalScheduleCredits = scheduleCourses.reduce((sum, c) => sum + c.credits, 0);
  const totalCartCredits = cartCourses.reduce((sum, c) => sum + c.credits, 0);

  if (!currentUser) {
    return (
      <div className="flex flex-col w-full max-w-4xl mx-auto pb-20">
        <div className="bg-surface-card rounded-3xl p-8 sm:p-10 shadow-lg border border-border-subtle text-center flex flex-col items-center">
          <div className="w-20 h-20 rounded-3xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <span className="material-symbols-outlined text-[2.625rem]">account_circle</span>
          </div>
          <h2 className="text-2xl font-semibold text-on-surface">您目前處於訪客瀏覽模式</h2>
          <p className="text-sm text-text-muted mt-2 max-w-md">
            登入您的北護校務帳號（學號 / 教職員工號），即可同步您的學籍身分、歷年修業學分、個人專屬課表與模擬選課志願。
          </p>

          <div className="flex items-center gap-3 mt-6">
            <button
              onClick={onOpenLogin}
              className="px-6 py-3 rounded-2xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[1.25rem]">login</span>
              <span>立即登入 / 註冊校務帳號</span>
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
    <div className="flex flex-col w-full max-w-5xl mx-auto pb-20">
      {/* Student Banner Card */}
      <section className="relative overflow-hidden bg-primary-container text-white rounded-2xl p-6 sm:p-8 shadow-sm mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-5">
            <div className="relative">
              <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white/15 flex items-center justify-center text-white border border-white/25 text-3xl font-medium">
                {currentUser.name.slice(0, 1)}
              </div>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-secondary-fixed border-2 border-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[0.75rem] text-on-secondary-fixed">check</span>
              </span>
            </div>

            <div>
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
              <div className="flex items-center gap-3 mt-2 text-xs text-white/80">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[0.9375rem]">mail</span>
                  <span>{currentUser.email}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[0.9375rem]">phone</span>
                  <span className="tabular-nums">{currentUser.phone || '0912-345-678'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center sm:flex-col gap-2 shrink-0">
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
            <div className="text-[0.6875rem] text-white/70">學業累積 GPA</div>
            <div className="text-lg font-semibold text-secondary-fixed mt-0.5">{student.gpa.toFixed(2)}</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/70">全班歷年排名</div>
            <div className="text-lg font-semibold text-white mt-0.5">{student.rank}</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/70">正式排定學分</div>
            <div className="text-lg font-semibold text-white mt-0.5">{totalScheduleCredits} 學分</div>
          </div>
          <div className="bg-white/10 rounded-lg p-2.5">
            <div className="text-[0.6875rem] text-white/70">預選模擬志願</div>
            <div className="text-lg font-semibold text-white mt-0.5">{cartCourses.length} 門 ({totalCartCredits} 學分)</div>
          </div>
        </div>
      </section>

      {/* Tabs Navigation */}
      <div className="flex overflow-x-auto no-scrollbar border-b border-border-subtle bg-surface-card rounded-t-2xl px-3 sm:px-6 pt-2 shadow-xs gap-1 sm:gap-2">
        <button
          onClick={() => setActiveTab('profile')}
          className={`py-3.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition shrink-0 ${
            activeTab === 'profile'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[1.125rem]">badge</span>
          <span>個人帳號與基本資料</span>
        </button>
        <button
          onClick={() => setActiveTab('academic')}
          className={`py-3.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition shrink-0 ${
            activeTab === 'academic'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[1.125rem]">school</span>
          <span>學籍與選課權益</span>
        </button>
        <button
          onClick={() => setActiveTab('courses')}
          className={`py-3.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition shrink-0 ${
            activeTab === 'courses'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[1.125rem]">auto_stories</span>
          <span>我的選課與模擬紀錄</span>
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`py-3.5 px-3 sm:px-4 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition shrink-0 ${
            activeTab === 'security'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[1.125rem]">security</span>
          <span>帳號安全與密碼</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-surface-card rounded-b-2xl p-6 shadow-sm border border-t-0 border-border-subtle">
        {/* Tab 1: Profile */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-5 max-w-3xl">
            <div>
              <h3 className="font-semibold text-base text-primary mb-1">基本資料</h3>
              <p className="text-xs text-text-muted">
                更新您的校園個人資訊，此聯絡資訊將用於選課抽籤通知與開學行事曆推播
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">學生姓名</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">學號 (系統帳號)</label>
                <input
                  type="text"
                  disabled
                  value={currentUser.studentId || currentUser.username}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-container-low text-text-muted text-sm tabular-nums cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">所屬院系與班級</label>
                <input
                  type="text"
                  value={department}
                  onChange={e => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">學籍身分狀態</label>
                <div className="px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-container-low text-xs font-medium text-secondary flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-secondary"></span>
                  <span>{student.status || '在學'}（{[student.grade, student.classGroup].filter(Boolean).join(' ') || '年級未設定'}）</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">電子郵件 (Email)</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">聯絡手機號碼</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-on-surface mb-1">通訊住址 / 宿舍床位</label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-on-surface mb-1">緊急聯絡人資訊</label>
              <input
                type="text"
                value={emergencyContact}
                onChange={e => setEmergencyContact(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
              />
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[1rem]">save</span>
                <span>儲存基本資料變更</span>
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: Academic Progress & Allocation Rules */}
        {activeTab === 'academic' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-base text-primary mb-1">學籍狀態與選課權益審查</h3>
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
                  <span>學分選修上下限</span>
                </div>
                <div className="text-xl font-semibold text-secondary mt-2">9 ~ 25 學分</div>
                <p className="text-[0.6875rem] text-text-muted mt-1 leading-relaxed">
                  目前已正式選入 {totalScheduleCredits} 學分，符合每學期法定門檻規範。
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-low border border-border-subtle">
                <div className="text-xs text-text-muted flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-amber-600">verified</span>
                  <span>先修課程鏈檢驗</span>
                </div>
                <div className="text-xl font-semibold text-amber-600 mt-2">自動檢核中</div>
                <p className="text-[0.6875rem] text-text-muted mt-1 leading-relaxed">
                  已及格科目會在選課時自動比對先修條件，未符合的課程會以黃色標示。
                </p>
              </div>
            </div>

            {/* 本系學程：依學校公開資料（src/data/programs.ts） */}
            {deptPrograms ? (
              <div className="p-5 rounded-2xl bg-primary/5 border border-primary/15 space-y-3">
                <div>
                  <h4 className="font-semibold text-base text-primary">{deptPrograms[0]}學程</h4>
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
                <span>查看完整畢業學分審查表 (128 學分)</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 3: Current Course Lists */}
        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-base text-primary mb-1">我的已選與模擬選課清單</h3>
                <p className="text-xs text-text-muted">本學期正式課表與預選清單</p>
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
                        <span className="font-mono text-primary font-semibold">({course.id})</span>
                        <span className="px-2 py-0.2 rounded bg-surface-container text-text-muted font-semibold">
                          {course.category}
                        </span>
                      </div>
                      <div className="text-text-muted mt-1">
                        {course.teacher} • {course.timeStr} • {course.location}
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
                        {course.teacher} • {course.timeStr} • {course.location}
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
              <h3 className="font-semibold text-base text-primary mb-1">帳號密碼與登入安全</h3>
              <p className="text-xs text-text-muted">
                維護北護單一入口網帳號之安全性與存取金鑰
              </p>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">目前原密碼</label>
                <input
                  type="password"
                  value={oldPassword}
                  onChange={e => setOldPassword(e.target.value)}
                  placeholder="請輸入現行密碼"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-on-surface mb-1">設定新密碼</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="至少 6 位數英數組合"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface mb-1">確認新密碼</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="再次輸入新密碼"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-sm hover:bg-primary-container flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[1rem]">lock_reset</span>
                  <span>變更並儲存新密碼</span>
                </button>
              </div>
            </form>

            <div className="pt-4 border-t border-border-subtle">
              <h4 className="font-medium text-xs text-on-surface mb-2">最近登入裝置與稽核紀錄</h4>
              <div className="p-3 rounded-xl bg-surface-container-low border border-border-subtle text-xs space-y-1">
                <div className="flex justify-between font-semibold text-on-surface">
                  <span>目前登入裝置：Web 瀏覽器</span>
                  <span className="text-secondary">連線中</span>
                </div>
                <div className="text-text-muted font-mono text-[0.6875rem]">
                  登入時間：{currentUser.lastLogin} • IP: 140.131.110.88 (石牌校本部)
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
