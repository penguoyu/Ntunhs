import React, { useState } from 'react';
import { ActiveTab, StudentProfile, UserAccount } from '../types';

interface HeaderProps {
  currentTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  student: StudentProfile;
  currentUser: UserAccount | null;
  semester: string;
  onSelectSemester?: (sem: string) => void;
  deviceMode: 'desktop' | 'mobile';
  onToggleDeviceMode: () => void;
  unreadCount?: number;
  onOpenNotifications?: () => void;
  onOpenLogin: () => void;
  onOpenUserProfile: () => void;
  onQuickSwitchRole: () => void;
  onLogout: () => void;
  /** 開啟顯示設定（深色模式、字級） */
  onOpenDisplaySettings: () => void;
  isDark?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  student,
  currentUser,
  semester,
  deviceMode,
  onToggleDeviceMode,
  unreadCount = 0,
  onOpenNotifications,
  onOpenLogin,
  onOpenUserProfile,
  onQuickSwitchRole,
  onLogout,
  onOpenDisplaySettings,
  isDark = false,
}) => {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileUserMenuOpen, setIsMobileUserMenuOpen] = useState(false);
  const isAdmin = currentUser?.role === 'admin';

  return (
    <>
      {/* Desktop Header Bar (xl and up) */}
      <header className={`fixed top-0 left-0 w-full z-50 bg-white/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-border-subtle ${
        deviceMode === 'mobile' ? 'hidden' : 'hidden xl:block'
      }`}>
        <div className="h-20 w-full px-6 flex items-center justify-between gap-4 max-w-[1920px] mx-auto">
          {/* 學期（左上角不放 logo） */}
          <div 
            className="flex items-center gap-3 shrink-0 cursor-pointer" 
            onClick={() => onSelectTab(isAdmin ? 'admin-courses' : 'search-courses')}
          >
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-container-low rounded-lg text-primary text-xs font-medium shrink-0">
              <span className="material-symbols-outlined text-general-sky text-[1.125rem]">calendar_month</span>
              <span>{semester}</span>
            </div>
          </div>

          {/* Desktop Navigation Tabs - Role-Adaptive */}
          <nav className="flex items-center gap-1 xl:gap-1.5 shrink-0">
            {isAdmin ? (
              // Admin Navigation
              <>
                <button
                  onClick={() => onSelectTab('admin-courses')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'admin-courses'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="課程維護管理 (CRUD)"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">edit_calendar</span>
                  <span>開課維護</span>
                </button>
                <button
                  onClick={() => onSelectTab('admin-import')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'admin-import'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="匯入課查系統結果"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">upload_file</span>
                  <span>匯入課查</span>
                </button>
                <button
                  onClick={() => onSelectTab('admin-users')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'admin-users'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="全校帳號管理"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">manage_accounts</span>
                  <span>帳號管理</span>
                </button>
                <button
                  onClick={() => onSelectTab('admin-analytics')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'admin-analytics'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="選課監控儀表板"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">analytics</span>
                  <span>選課監控</span>
                </button>
                <div className="h-5 w-px bg-border-subtle mx-1"></div>
                <button
                  onClick={() => onSelectTab('search-courses')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1 text-secondary hover:bg-secondary/10 whitespace-nowrap shrink-0`}
                  title="切換至學生端選課視角預覽"
                >
                  <span className="material-symbols-outlined text-[1rem]">visibility</span>
                  <span>學生視角</span>
                </button>
              </>
            ) : (
              // Student Navigation
              <>
                <button
                  onClick={() => onSelectTab('search-courses')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'search-courses'
                      ? 'bg-primary-container text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="查詢課程、預選與即時課表"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">explore</span>
                  <span>選課</span>
                </button>
                <button
                  onClick={() => onSelectTab('graduation-audit')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'graduation-audit'
                      ? 'bg-primary-container text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="歷年修業與畢業學分審查"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">school</span>
                  <span>畢業審查</span>
                </button>
                <button
                  onClick={() => onSelectTab('user-profile')}
                  className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    currentTab === 'user-profile'
                      ? 'bg-primary-container text-white shadow-sm'
                      : 'text-text-secondary hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                  title="個人帳號與學籍資料中心"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">account_circle</span>
                  <span>帳號中心</span>
                </button>
              </>
            )}
          </nav>

          {/* Right Status Indicators & Profile */}
          <div className="flex items-center gap-3 shrink-0">
            {/* 展示工具：身分切換與版型切換，集中在一組安靜的控制項 */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg border border-border-subtle" title="發表展示用的快速切換">
              <span className="px-2 text-[0.6875rem] text-text-muted">展示</span>
              {currentUser && (
                <button
                  onClick={onQuickSwitchRole}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium text-text-secondary hover:bg-surface-container-low hover:text-primary flex items-center gap-1 transition-colors"
                  title="在課程管理者與學生身分間快速切換"
                >
                  <span className="material-symbols-outlined text-[1rem]">
                    {isAdmin ? 'switch_account' : 'admin_panel_settings'}
                  </span>
                  <span>{isAdmin ? '學生端' : '管理端'}</span>
                </button>
              )}
              <button
                onClick={onToggleDeviceMode}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-text-secondary hover:bg-surface-container-low hover:text-primary flex items-center gap-1 transition-colors"
                title="切換行動版 / 桌面版版型視圖"
              >
                <span className="material-symbols-outlined text-[1rem]">
                  {deviceMode === 'desktop' ? 'smartphone' : 'computer'}
                </span>
                <span>{deviceMode === 'desktop' ? '手機版' : '桌面版'}</span>
              </button>
            </div>

            {/* 顯示設定：深色模式與字級 */}
            <button
              onClick={onOpenDisplaySettings}
              className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
              aria-label="顯示設定（深色模式、字級）"
              title="顯示設定（深色模式、字級）"
            >
              <span className="material-symbols-outlined text-[1.375rem]">{isDark ? 'dark_mode' : 'light_mode'}</span>
            </button>

            {/* Notifications Button */}
            <button
              onClick={onOpenNotifications}
              className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition-colors"
              aria-label={unreadCount > 0 ? `通知，${unreadCount} 則未讀` : '通知'}
              title="通知中心"
            >
              <span className="material-symbols-outlined text-[1.375rem]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-conflict-danger text-white text-[0.6875rem] font-semibold leading-4 text-center ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* User Profile or Login Button */}
            {currentUser ? (
              <div className="relative">
                <div
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2.5 px-3 py-1.5 bg-surface-container-low hover:bg-surface-container rounded-xl cursor-pointer transition-colors border border-border-subtle"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium ${
                    isAdmin ? 'bg-amber-600' : 'bg-primary'
                  }`}>
                    {currentUser.name.slice(0, 1)}
                  </div>
                  <div className="flex flex-col text-left">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface">
                      <span>{currentUser.name}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[0.6875rem] font-semibold ${
                        isAdmin ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                      }`}>
                        {isAdmin ? '課程管理者' : '學生'}
                      </span>
                    </div>
                    <div className="text-[0.6875rem] text-text-muted truncate max-w-[120px]">
                      {currentUser.department}
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-text-muted text-[1rem]">
                    expand_more
                  </span>
                </div>

                {/* Dropdown Menu */}
                {isUserMenuOpen && (
                  <div 
                    className="absolute right-0 top-full mt-2 w-56 bg-surface-card rounded-2xl shadow-xl border border-border-subtle p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                    onClick={() => setIsUserMenuOpen(false)}
                  >
                    <div className="px-3 py-2 border-b border-border-subtle mb-1">
                      <div className="text-xs font-medium text-on-surface">{currentUser.name}</div>
                      <div className="text-[0.6875rem] text-text-muted font-mono">{currentUser.email}</div>
                    </div>
                    <button
                      onClick={onOpenUserProfile}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-on-surface hover:bg-surface-container flex items-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[1.125rem] text-primary">person</span>
                      <span>個人帳號資料與設定</span>
                    </button>
                    <button
                      onClick={onOpenLogin}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-on-surface hover:bg-surface-container flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[1.125rem] text-secondary">switch_account</span>
                      <span>切換身分 / 更換帳號</span>
                    </button>
                    <div className="border-t border-border-subtle my-1"></div>
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[1.125rem]">logout</span>
                      <span>登出</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="px-2.5 py-1 rounded-lg bg-surface-container-low text-text-muted text-xs font-medium">
                  訪客模式
                </div>
                <button
                  onClick={onOpenLogin}
                  className="px-4 py-2 rounded-xl bg-primary text-white hover:bg-primary-container font-medium text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <span className="material-symbols-outlined text-[1.125rem]">login</span>
                  <span>帳號登入 / 註冊</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Top Header Bar */}
      <header className={`z-40 pt-safe bg-surface-card/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-border-subtle ${
        deviceMode === 'mobile'
          ? 'sticky top-0 w-full max-w-[430px]'
          : 'fixed top-0 left-0 w-full xl:hidden'
      }`}>
        <div className="h-16 px-3.5 flex items-center justify-between gap-2">
          {/* Brand & Subtitle */}
          <div 
            className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer"
            onClick={() => onSelectTab(isAdmin ? 'admin-courses' : 'search-courses')}
          >
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`shrink-0 whitespace-nowrap text-[0.6875rem] px-1.5 py-0.2 rounded-full font-semibold ${
                  isAdmin
                    ? 'bg-amber-100 text-amber-900'
                    : currentUser 
                      ? 'bg-primary-fixed text-on-primary-fixed'
                      : 'bg-surface-container-high text-text-muted'
                }`}>
                  {isAdmin ? '管理者' : currentUser ? '學生' : '訪客'}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[0.6875rem] text-text-muted">
                <span className="truncate">{currentUser ? currentUser.name : '未登入'}</span>
                <span>•</span>
                <span className="text-primary-container truncate font-semibold">
                  {currentTab === 'admin-courses' && '開課管理'}
                  {currentTab === 'admin-import' && '匯入課查'}
                  {currentTab === 'admin-users' && '帳號管理'}
                  {currentTab === 'admin-analytics' && '選課監控'}
                  {currentTab === 'search-courses' && '選課'}
                  {currentTab === 'graduation-audit' && '畢業審查'}
                  {currentTab === 'user-profile' && '個人帳號中心'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Quick Switch Button (when logged in) */}
            {currentUser && (
              <button
                onClick={onQuickSwitchRole}
                className="w-10 py-1 rounded-lg hover:bg-surface-container text-text-secondary transition-colors flex flex-col items-center gap-0.5 active:scale-95"
                title={isAdmin ? '切換為學生身分' : '切換為管理者身分'}
              >
                <span className="material-symbols-outlined text-[1.0625rem] leading-none">
                  {isAdmin ? 'school' : 'admin_panel_settings'}
                </span>
                <span className="text-[0.6875rem] font-medium leading-none">{isAdmin ? '學生端' : '管理端'}</span>
              </button>
            )}

            <button
              onClick={onToggleDeviceMode}
              className="w-10 py-1 rounded-lg hover:bg-surface-container text-text-secondary transition-colors flex flex-col items-center gap-0.5 active:scale-95"
              title={deviceMode === 'desktop' ? '切換為手機版面' : '切換為桌面版面'}
            >
              <span className="material-symbols-outlined text-[1.125rem] leading-none">
                {deviceMode === 'desktop' ? 'devices' : 'desktop_mac'}
              </span>
              <span className="text-[0.6875rem] font-medium leading-none">{deviceMode === 'desktop' ? '手機版' : '桌面版'}</span>
            </button>

            <button
              onClick={onOpenNotifications}
              className="w-9 py-1 flex flex-col items-center gap-0.5 rounded-lg text-on-surface-variant hover:bg-surface-container active:scale-95 transition relative"
              aria-label={unreadCount > 0 ? `通知中心，${unreadCount} 則未讀` : '通知中心'}
              title="通知中心"
            >
              <span className="material-symbols-outlined text-[1.1875rem] leading-none">notifications</span>
              <span className="text-[0.6875rem] font-semibold leading-none">通知</span>
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-conflict-danger text-white text-[0.6875rem] font-semibold leading-4 text-center ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Mobile User Avatar / Login Button */}
            {currentUser ? (
              <div
                onClick={() => setIsMobileUserMenuOpen(!isMobileUserMenuOpen)}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-95 transition-transform text-xs font-medium shadow-xs ${
                  isAdmin ? 'bg-amber-600' : 'bg-primary'
                }`}
              >
                {currentUser.name.slice(0, 1)}
              </div>
            ) : (
              <button
                onClick={onOpenLogin}
                className="px-2.5 py-1.5 rounded-xl bg-primary text-white font-medium text-xs flex items-center gap-1 shadow-xs active:scale-95 transition"
              >
                <span className="material-symbols-outlined text-[0.9375rem]">login</span>
                <span>登入</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Sub-Navigation Bar for Admin */}
        {isAdmin && (
          <div className="flex items-center overflow-x-auto no-scrollbar px-3 py-1.5 bg-surface-container-low border-t border-border-subtle text-xs gap-1.5">
            <button
              onClick={() => onSelectTab('admin-courses')}
              className={`px-3 py-1 rounded-full whitespace-nowrap font-medium text-xs transition ${
                currentTab === 'admin-courses' ? 'bg-primary text-white shadow-xs' : 'text-text-muted hover:text-on-surface'
              }`}
            >
              開課維護
            </button>
            <button
              onClick={() => onSelectTab('admin-import')}
              className={`px-3 py-1 rounded-full whitespace-nowrap font-medium text-xs transition ${
                currentTab === 'admin-import' ? 'bg-primary text-white shadow-xs' : 'text-text-muted hover:text-on-surface'
              }`}
            >
              匯入課查
            </button>
            <button
              onClick={() => onSelectTab('admin-users')}
              className={`px-3 py-1 rounded-full whitespace-nowrap font-medium text-xs transition ${
                currentTab === 'admin-users' ? 'bg-primary text-white shadow-xs' : 'text-text-muted hover:text-on-surface'
              }`}
            >
              帳號管理
            </button>
            <button
              onClick={() => onSelectTab('admin-analytics')}
              className={`px-3 py-1 rounded-full whitespace-nowrap font-medium text-xs transition ${
                currentTab === 'admin-analytics' ? 'bg-primary text-white shadow-xs' : 'text-text-muted hover:text-on-surface'
              }`}
            >
              選課監控
            </button>
            <button
              onClick={() => onSelectTab('search-courses')}
              className="px-3 py-1 rounded-full whitespace-nowrap font-medium text-xs text-secondary hover:bg-secondary/10 transition-colors"
            >
              學生視角
            </button>
          </div>
        )}

        {/* Mobile User Dropdown Sheet */}
        {isMobileUserMenuOpen && currentUser && (
          <div 
            className="border-t border-border-subtle bg-surface-card p-3 shadow-xl animate-in slide-in-from-top-2 duration-150"
            onClick={() => setIsMobileUserMenuOpen(false)}
          >
            <div className="flex items-center justify-between p-2 rounded-xl bg-surface-container-low mb-2">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-medium ${
                  isAdmin ? 'bg-amber-600' : 'bg-primary'
                }`}>
                  {currentUser.name.slice(0, 1)}
                </div>
                <div>
                  <div className="text-xs font-medium text-on-surface flex items-center gap-1.5">
                    <span>{currentUser.name}</span>
                    <span className={`text-[0.6875rem] px-1.5 py-0.2 rounded-full font-semibold ${
                      isAdmin ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                    }`}>
                      {isAdmin ? '課程管理者' : '學生'}
                    </span>
                  </div>
                  <div className="text-[0.6875rem] text-text-muted truncate max-w-[200px]">
                    {currentUser.department}
                  </div>
                </div>
              </div>
              <span className="text-[0.6875rem] font-mono text-text-muted">{currentUser.username}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-2">
              <button
                onClick={onOpenUserProfile}
                className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-medium text-primary flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[1rem]">person</span>
                <span>個人資料</span>
              </button>
              <button
                onClick={onOpenLogin}
                className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-medium text-secondary flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[1rem]">switch_account</span>
                <span>切換帳號</span>
              </button>
              <button
                onClick={onOpenDisplaySettings}
                className="p-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-xs font-medium text-on-surface flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[1rem]">{isDark ? 'dark_mode' : 'light_mode'}</span>
                <span>顯示</span>
              </button>
            </div>

            <button
              onClick={() => {
                setIsMobileUserMenuOpen(false);
                onLogout();
              }}
              className="w-full p-2.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[1rem]">logout</span>
              <span>登出</span>
            </button>
          </div>
        )}
      </header>
    </>
  );
};
