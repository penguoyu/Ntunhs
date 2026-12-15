import React, { useEffect, useRef } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Course } from '../types';
import { formatCourseTime } from '../lib/schedule';

/** 退選前再確認一次，避免誤按 */
export const ConfirmDropModal: React.FC<{
  course: Course;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ course, onConfirm, onCancel }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  // 預設焦點放在「取消」，按 Esc 也是取消
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-drop-title"
    >
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-2xl bg-surface-card shadow-2xl p-6 text-center">
        <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-red-50 text-conflict-danger">
          <TriangleAlert size={28} />
        </div>
        <h2 id="confirm-drop-title" className="mt-3 text-lg font-semibold text-on-surface">
          真的要退選嗎？
        </h2>
        <p className="mt-1 text-sm font-semibold text-primary">《{course.name}》</p>
        <p className="text-xs text-text-muted">
          {formatCourseTime(course)} ・ {course.room || course.location} ・ {course.credits} 學分
        </p>
        <p className="mt-3 text-sm text-text-secondary leading-relaxed">
          退選後名額會釋出給其他同學{course.category.includes('必修') ? '，這是必修課，之後可能要重修' : ''}，想再選回來不一定有名額。
        </p>
        <div className="mt-5 flex gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-lg border border-border-subtle text-sm font-semibold text-text-secondary hover:bg-surface-container-low"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded-lg bg-conflict-danger text-white text-sm font-semibold hover:opacity-90"
          >
            確定退選
          </button>
        </div>
      </div>
    </div>
  );
};
