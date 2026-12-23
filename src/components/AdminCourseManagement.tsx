import React, { useState, useMemo, useEffect } from 'react';
import { COURSE_CATEGORIES, Course, ShowToast } from '../types';
import { COLLEGES, collegeLabel } from '../data/departments';
import { SEMESTER_LABEL } from '../data/semester';
import { formatCourseTime } from '../lib/schedule';
import { ConfirmDialog } from './ConfirmDialog';
import { CourseFormModal } from './CourseFormModal';
import { StatCard } from './StatCard';

const PAGE_SIZE = 60;

interface AdminCourseManagementProps {
  courses: Course[];
  onAddCourse: (newCourse: Course) => void;
  onUpdateCourse: (updatedCourse: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  onViewCourseDetail: (course: Course) => void;
  showToast: ShowToast;
}

export const AdminCourseManagement: React.FC<AdminCourseManagementProps> = ({
  courses,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  onViewCourseDetail,
  showToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollege, setSelectedCollege] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<'id' | 'name' | 'enrolled' | 'credits'>('id');
  const [viewLayout, setViewLayout] = useState<'table' | 'cards'>('cards');
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [deletingCourse, setDeletingCourse] = useState<Course | null>(null);

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Filter courses
  const filteredCourses = useMemo(() => {
    return courses.filter(c => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          c.teacher.toLowerCase().includes(q) ||
          c.department.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (selectedCollege !== 'ALL' && c.college !== selectedCollege) {
        return false;
      }
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'id') return a.id.localeCompare(b.id);
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'zh-TW');
      if (sortBy === 'credits') return b.credits - a.credits;
      if (sortBy === 'enrolled') return (b.enrolled / b.capacity) - (a.enrolled / a.capacity);
      return 0;
    });
  }, [courses, searchQuery, selectedCollege, selectedCategory, sortBy]);

  // 771 門課分批顯示，篩選條件一變就回到第一批
  useEffect(() => setVisibleCount(PAGE_SIZE), [searchQuery, selectedCollege, selectedCategory, sortBy]);
  const visibleCourses = filteredCourses.slice(0, visibleCount);
  const sumOf = (pick: (c: Course) => number) => courses.reduce((sum, c) => sum + pick(c), 0);

  const closeForm = () => {
    setIsAddModalOpen(false);
    setEditingCourse(null);
  };

  const handleSave = (course: Course) => {
    if (editingCourse) onUpdateCourse(course);
    else onAddCourse(course);
    showToast(`${editingCourse ? '已儲存' : '已新增'}《${course.name}》`);
    closeForm();
  };

  const confirmDelete = () => {
    if (!deletingCourse) return;
    onDeleteCourse(deletingCourse.id);
    showToast(`已刪除《${deletingCourse.name}》`);
    setDeletingCourse(null);
  };

  return (
    <div className="flex flex-col w-full max-w-[1680px] mx-auto">
      {/* Top Banner / Actions Bar */}
      <section className="w-full bg-surface-card shadow-xs px-6 py-5 mb-6 rounded-2xl border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-[1rem]">admin_panel_settings</span>
              <span>課務管理工作台</span>
            </span>
            <span className="text-text-muted text-xs">•</span>
            <span className="text-xs text-text-muted">{SEMESTER_LABEL}</span>
          </div>
          <h1 className="text-2xl font-semibold text-primary tracking-tight mt-1">課程維護與開課管理</h1>
          <p className="text-xs text-text-muted mt-0.5">
            新增、修改、刪除開課資料，調整名額
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[1.25rem]">add_circle</span>
            <span>新增開課科目</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard icon="library_books" label="開課總門數" value={`${courses.length.toLocaleString()} 門`} tone="primary" />
        <StatCard icon="group" label="總名額" value={`${sumOf(c => c.capacity).toLocaleString()} 席`} tone="secondary" />
        <StatCard icon="how_to_reg" label="已選人次" value={`${sumOf(c => c.enrolled).toLocaleString()} 人`} tone="amber" />
        <StatCard icon="translate" label="全英語授課" value={`${courses.filter(c => c.isEMI).length} 門`} tone="indigo" />
      </div>

      {/* Filter / Query Toolbar */}
      <div className="bg-surface-card rounded-2xl p-4 shadow-xs border border-border-subtle mb-6 flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full lg:w-96">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[1.25rem] text-text-muted">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="搜尋課程"
            placeholder="搜尋課名、代碼、課號、教師、系所、教室"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <select
            aria-label="學院"
            value={selectedCollege}
            onChange={e => setSelectedCollege(e.target.value)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-xs font-medium"
          >
            <option value="ALL">全部學院</option>
            {COLLEGES.map(c => (
              <option key={c} value={c}>{collegeLabel(c)}</option>
            ))}
          </select>

          <select
            aria-label="類別"
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-xs font-medium"
          >
            <option value="ALL">全部類別</option>
            {COURSE_CATEGORIES.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="排序方式"
            value={sortBy}
            onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-xs font-medium"
          >
            <option value="id">依課程代碼排序</option>
            <option value="name">依課程名稱排序</option>
            <option value="enrolled">依滿額率高至低</option>
            <option value="credits">依學分數高至低</option>
          </select>

          {/* View Mode Switcher: Cards vs Table */}
          <div className="flex items-center bg-surface-container-low p-1 rounded-xl shrink-0">
            <button
              onClick={() => setViewLayout('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                viewLayout === 'cards'
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-text-muted hover:text-on-surface'
              }`}
              title="卡片檢視 (適合手機)"
            >
              <span className="material-symbols-outlined text-[1rem]">grid_view</span>
              <span>卡片</span>
            </button>
            <button
              onClick={() => setViewLayout('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                viewLayout === 'table'
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-text-muted hover:text-on-surface'
              }`}
              title="表格檢視"
            >
              <span className="material-symbols-outlined text-[1rem]">table_rows</span>
              <span>表格</span>
            </button>
          </div>
        </div>
      </div>

      {/* Courses Master View (Cards for mobile / Table for desktop) */}
      {viewLayout === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleCourses.map(course => {
            const fillPercent = Math.min(100, Math.round((course.enrolled / course.capacity) * 100));
            return (
              <div
                key={course.id}
                className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-xs border border-border-subtle flex flex-col justify-between gap-3 hover:shadow-md transition-shadow relative overflow-hidden"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-xs font-mono font-medium bg-primary/10 text-primary">
                        {course.id}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold ${
                        course.category.includes('必修')
                          ? 'bg-rose-100 text-rose-800'
                          : course.category === '博雅通識'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {course.category} {course.credits}學分
                      </span>
                      {course.isEMI && (
                        <span className="px-1.5 py-0.2 rounded text-[0.6875rem] bg-indigo-100 text-indigo-800 font-semibold">
                          EMI
                        </span>
                      )}
                    </div>
                    <h2
                      onClick={() => onViewCourseDetail(course)}
                      className="font-semibold text-base text-on-surface hover:text-primary transition-colors cursor-pointer mt-1 truncate"
                    >
                      {course.name}
                    </h2>
                    <p className="text-xs text-text-muted truncate">{course.englishName}</p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setEditingCourse(course)}
                      className="w-8 h-8 rounded-lg bg-surface-container hover:bg-primary/10 text-primary flex items-center justify-center transition-colors"
                      title="編輯此課程"
                      aria-label={`編輯《${course.name}》`}
                    >
                      <span className="material-symbols-outlined text-[1.125rem]">edit</span>
                    </button>
                    <button
                      onClick={() => setDeletingCourse(course)}
                      className="w-8 h-8 rounded-lg bg-surface-container hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors"
                      title="刪除此課程"
                      aria-label={`刪除《${course.name}》`}
                    >
                      <span className="material-symbols-outlined text-[1.125rem]">delete</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-surface-container-low p-2.5 rounded-xl text-on-surface-variant">
                  <div>
                    <span className="text-text-muted text-[0.6875rem] block">開課單位</span>
                    <span className="font-semibold truncate block">{course.department}</span>
                  </div>
                  <div>
                    <span className="text-text-muted text-[0.6875rem] block">授課教師</span>
                    <span className="font-semibold truncate block">{course.teacher}</span>
                  </div>
                  <div>
                    <span className="text-text-muted text-[0.6875rem] block">時段</span>
                    <span className="font-semibold truncate block">{formatCourseTime(course)}</span>
                  </div>
                  <div>
                    <span className="text-text-muted text-[0.6875rem] block">教室</span>
                    <span className="font-semibold truncate block">{course.location}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-border-subtle text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold font-mono">
                      {course.enrolled} / {course.capacity} 席
                    </span>
                    <span className="text-[0.6875rem] text-text-muted">({fillPercent}%)</span>
                  </div>
                  <button
                    onClick={() => onViewCourseDetail(course)}
                    className="text-primary font-medium hover:underline flex items-center gap-0.5 text-xs"
                  >
                    <span>大綱與評分</span>
                    <span className="material-symbols-outlined text-[0.875rem]">arrow_forward</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface-card rounded-2xl shadow-sm border border-border-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-container-low text-text-muted font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">課程代碼 / 編號</th>
                  <th className="py-3 px-4 whitespace-nowrap">課程名稱</th>
                  <th className="py-3 px-4 whitespace-nowrap">開課系所 / 學院</th>
                  <th className="py-3 px-4 whitespace-nowrap">類別 / 學分</th>
                  <th className="py-3 px-4 whitespace-nowrap">授課教師</th>
                  <th className="py-3 px-4 whitespace-nowrap">時段與教室</th>
                  <th className="py-3 px-4 whitespace-nowrap">預選 / 上限</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">操作維護</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {visibleCourses.map(course => {
                  const fillPercent = Math.min(100, Math.round((course.enrolled / course.capacity) * 100));
                  return (
                    <tr key={course.id} className="hover:bg-surface-container-low transition-colors group">
                      <td className="py-3.5 px-4 font-mono font-semibold text-primary whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{course.id}</span>
                          {course.isEMI && (
                            <span className="px-1.5 py-0.5 rounded text-[0.6875rem] bg-indigo-100 text-indigo-800 font-semibold">
                              EMI
                            </span>
                          )}
                        </div>
                        <div className="text-[0.6875rem] text-text-muted font-normal">{course.code}</div>
                      </td>

                      <td className="py-3.5 px-4 min-w-52">
                        <button
                          onClick={() => onViewCourseDetail(course)}
                          className="font-semibold text-sm text-on-surface hover:text-primary transition-colors text-left"
                        >
                          {course.name}
                        </button>
                        <div className="text-[0.6875rem] text-text-muted truncate max-w-52 xl:max-w-xs" title={course.englishName}>
                          {course.englishName}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-on-surface">{course.department}</div>
                        <div className="text-[0.6875rem] text-text-muted">{course.college}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold ${
                          course.category.includes('必修')
                            ? 'bg-rose-100 text-rose-800'
                            : course.category === '博雅通識'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {course.category}
                        </span>
                        <div className="text-[0.6875rem] text-text-muted mt-1">{course.credits} 學分</div>
                      </td>

                      <td className="py-3.5 px-4 min-w-32 font-semibold text-on-surface">
                        {/* 多位教師共同授課時只在姓名之間換行，不把名字拆開 */}
                        {course.teacher.split('、').map((name, i, all) => (
                          <span key={i} className="inline-block">
                            {name}{i < all.length - 1 && '、'}
                          </span>
                        ))}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {/* 一門課有多個時段時，每個時段各佔一行 */}
                        {formatCourseTime(course).split('、週').map((slot, i) => (
                          <div key={slot} className="font-semibold text-on-surface">{i > 0 ? `週${slot}` : slot}</div>
                        ))}
                        <div className="text-[0.6875rem] text-text-muted">{course.location}</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold font-mono">
                            {course.enrolled} / {course.capacity}
                          </span>
                          <span className="text-[0.6875rem] text-text-muted">({fillPercent}%)</span>
                        </div>
                        <div className="w-20 h-1.5 rounded-full bg-border-subtle mt-1 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              fillPercent >= 100
                                ? 'bg-rose-500'
                                : fillPercent >= 80
                                ? 'bg-amber-500'
                                : 'bg-secondary'
                            }`}
                            style={{ width: `${fillPercent}%` }}
                          ></div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setEditingCourse(course)}
                            className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                            title="編輯此課程"
                            aria-label={`編輯《${course.name}》`}
                          >
                            <span className="material-symbols-outlined text-[1.125rem]">edit</span>
                          </button>
                          <button
                            onClick={() => setDeletingCourse(course)}
                            className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition-colors"
                            title="刪除此課程"
                            aria-label={`刪除《${course.name}》`}
                          >
                            <span className="material-symbols-outlined text-[1.125rem]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredCourses.length > visibleCount && (
        <div className="flex flex-col items-center gap-1 mt-4">
          <button
            onClick={() => setVisibleCount(n => n + PAGE_SIZE)}
            className="px-5 py-2.5 rounded-xl border border-border-subtle bg-surface-card text-xs font-semibold text-primary hover:bg-primary/5"
          >
            再載入 {Math.min(PAGE_SIZE, filteredCourses.length - visibleCount)} 門
          </button>
          <span className="text-[0.6875rem] text-text-muted">
            已顯示 {visibleCount} / {filteredCourses.length} 門
          </span>
        </div>
      )}

      {filteredCourses.length === 0 && (
        <div className="p-12 text-center text-text-muted bg-surface-card rounded-2xl border border-border-subtle mt-4">
          <span className="material-symbols-outlined text-[3rem] text-text-muted/60 mb-2">
            search_off
          </span>
          <p className="font-semibold text-sm">查無符合條件的課程</p>
          <p className="text-xs mt-1">請嘗試變更搜尋關鍵字或清除篩選條件</p>
        </div>
      )}

      {(isAddModalOpen || editingCourse) && (
        <CourseFormModal
          course={editingCourse ?? undefined}
          courses={courses}
          onSave={handleSave}
          onClose={closeForm}
        />
      )}

      {deletingCourse && (
        <ConfirmDialog
          danger
          icon="warning"
          title="要刪除這門課嗎？"
          confirmLabel="刪除課程"
          onConfirm={confirmDelete}
          onCancel={() => setDeletingCourse(null)}
        >
          刪除 <strong className="text-primary font-semibold">{deletingCourse.name}</strong>（{deletingCourse.id}）後，
          學生的課表、預選、收藏和候補裡的這門課也會一起移除，無法復原。
        </ConfirmDialog>
      )}
    </div>
  );
};
