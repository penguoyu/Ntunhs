import React, { useMemo, useState } from 'react';
import { Course, ShowToast } from '../types';
import { SAMPLE_CSV, coursesToCsv } from '../lib/courseCsv';
import { ImportResult, ImportStatus, parseCourseImport } from '../lib/courseImport';
import { formatCourseTime } from '../lib/schedule';

/** 預覽表最多列出幾門，避免整學期的檔案把頁面拖慢 */
const PREVIEW_LIMIT = 50;

const STATUS_STYLE: Record<ImportStatus, { label: string; className: string }> = {
  new: { label: '新增', className: 'bg-emerald-100 text-emerald-800' },
  updated: { label: '更新', className: 'bg-amber-100 text-amber-800' },
  same: { label: '沒有變動', className: 'bg-surface-container text-text-secondary' },
};

const SAMPLE_JSON = JSON.stringify(
  [
    {
      id: 'IM9004',
      name: '智慧照護虛擬實境應用',
      englishName: 'Virtual Reality in Smart Healthcare',
      teacher: '林冠華',
      credits: 3,
      category: '專業選修',
      department: '資訊管理系',
      day: 2,
      periods: [7, 8, 9],
      room: 'I502',
      capacity: 35,
      enrolled: 15,
      description: '以虛擬實境設計病房火災疏散與急救訓練情境，並評估學習成效。',
    },
    {
      id: 'NUR9005',
      name: '腫瘤免疫治療與照護',
      englishName: 'Immuno-Oncology Nursing',
      teacher: '許美惠',
      credits: 2,
      category: '專業選修',
      department: '護理系',
      day: 4,
      periods: [3, 4],
      room: 'F402',
      capacity: 30,
      enrolled: 20,
      prerequisite: '內外科護理學',
      description: '認識免疫治療的常見反應與臨床監測重點。',
    },
  ],
  null,
  2
);

/** Excel 在中文 Windows 預設把 CSV 存成 Big5，不是 UTF-8 時改用 Big5 讀 */
const decode = (buffer: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('big5').decode(buffer);
  }
};

const downloadFile = (content: string, type: string, extension: string) => {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `NTUNHS_Courses_${new Date().toISOString().slice(0, 10)}.${extension}`;
  link.click();
  // 立刻釋放的話，部分瀏覽器會來不及下載
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

interface AdminCourseImportProps {
  currentCourses: Course[];
  /** 寫入課程：代碼相同的覆蓋，其餘新增 */
  onImport: (courses: Course[]) => void;
  showToast: ShowToast;
}

export const AdminCourseImport: React.FC<AdminCourseImportProps> = ({ currentCourses, onImport, showToast }) => {
  const [content, setContent] = useState('');
  const [overwriteExisting, setOverwriteExisting] = useState(true);

  const { result, error } = useMemo((): { result?: ImportResult; error?: string } => {
    if (!content.trim()) return {};
    try {
      return { result: parseCourseImport(content, currentCourses) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
    }
  }, [content, currentCourses]);

  const countOf = (status: ImportStatus) => result?.courses.filter(c => c.status === status).length ?? 0;
  const newCount = countOf('new');
  const updatedCount = countOf('updated');
  const toWrite = (result?.courses ?? []).filter(c => c.status === 'new' || (c.status === 'updated' && overwriteExisting));
  const issues = result?.issues ?? [];
  const lineUnit = result?.format === 'JSON' ? '筆' : '列';
  // 有變動的排前面，方便檢查
  const preview = (result?.courses ?? []).filter(c => c.status !== 'same');

  const loadFile = async (file?: File) => {
    if (!file) return;
    setContent(decode(await file.arrayBuffer()));
    showToast(`已讀取 ${file.name}`);
  };

  const handleImport = () => {
    onImport(toWrite.map(c => c.course));
    showToast(`匯入完成：新增 ${newCount} 門、更新 ${toWrite.length - newCount} 門課程`);
    setContent('');
  };

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto">
      {/* 標題與匯出 */}
      <section className="w-full bg-surface-card shadow-xs px-4 sm:px-6 py-4 sm:py-5 mb-6 rounded-2xl border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-secondary/10 text-secondary text-xs font-medium items-center gap-1">
            <span className="material-symbols-outlined text-[1rem]">sync_alt</span>
            <span>支援 CSV 和 JSON</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-primary tracking-tight mt-1">匯入課程資料</h1>
          <p className="text-xs text-text-muted mt-0.5">上傳課程查詢系統匯出的開課資料，檢查格式並比對差異後再套用</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              downloadFile(JSON.stringify(currentCourses, null, 2), 'application/json', 'json');
              showToast(`已將 ${currentCourses.length} 門課程匯出為 JSON 檔案`);
            }}
            className="px-3.5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-border-subtle text-xs font-medium text-on-surface flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[1rem]">download</span>
            <span>匯出 JSON</span>
          </button>
          <button
            onClick={() => {
              downloadFile(coursesToCsv(currentCourses), 'text/csv', 'csv');
              showToast(`已將 ${currentCourses.length} 門課程匯出為 CSV 檔案`);
            }}
            className="px-3.5 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-border-subtle text-xs font-medium text-on-surface flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[1rem]">table_chart</span>
            <span>匯出 CSV</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左側：選擇檔案或貼上內容 */}
        <div className="lg:col-span-2 bg-surface-card rounded-2xl p-5 shadow-xs border border-border-subtle self-start">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border-subtle mb-4">
            <h2 className="flex items-center gap-2 text-primary font-semibold text-sm">
              <span className="material-symbols-outlined text-[1.25rem]">upload_file</span>
              <span>選擇檔案或貼上內容</span>
            </h2>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setContent(SAMPLE_CSV)}
                className="text-xs font-medium text-secondary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[1rem]">table_chart</span>
                <span>載入 CSV 範例</span>
              </button>
              <button
                onClick={() => setContent(SAMPLE_JSON)}
                className="text-xs font-medium text-secondary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[1rem]">data_object</span>
                <span>載入 JSON 範例</span>
              </button>
            </div>
          </div>

          <label
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              void loadFile(e.dataTransfer.files[0]);
            }}
            className="mb-4 flex flex-col items-center justify-center p-6 border-2 border-dashed border-border-subtle hover:border-primary/50 focus-within:border-primary rounded-2xl cursor-pointer bg-surface-container-low hover:bg-surface-container transition text-center"
          >
            <span className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
              <span className="material-symbols-outlined text-[1.75rem]">file_upload</span>
            </span>
            <span className="text-sm font-semibold text-on-surface">點擊選擇或拖曳檔案到這裡（.csv／.json）</span>
            <span className="text-xs text-text-muted mt-1">
              CSV 第一列放欄位名稱；Excel 檔請先「另存新檔」成 CSV
            </span>
            <input
              type="file"
              accept=".csv,.json,.txt"
              onChange={e => {
                void loadFile(e.target.files?.[0]);
                // 清掉選取，修正檔案後才能再選同一個檔名
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          <div className="flex items-center justify-between mb-1.5 gap-2">
            <label htmlFor="import-content" className="text-xs font-medium text-on-surface">
              或直接貼上 CSV、JSON 內容（自動判斷格式）
            </label>
            {result && issues.length === 0 && (
              <span className="text-xs font-medium text-secondary flex items-center gap-1 shrink-0">
                <span className="material-symbols-outlined text-[1rem]">check_circle</span>
                <span>{result.format} 格式正確，共 {result.courses.length} 門</span>
              </span>
            )}
          </div>
          <textarea
            id="import-content"
            rows={10}
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="課程代碼,課程名稱,授課教師,學分,系所,星期,節次,上課教室"
            className="w-full p-3.5 rounded-xl border border-border-subtle bg-surface-bg text-xs font-mono text-on-surface focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />

          {result && result.ignoredHeaders.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 mt-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-[1.125rem]">info</span>
              <span>以下欄位無法對應，已略過：{result.ignoredHeaders.join('、')}</span>
            </div>
          )}
          {error && (
            <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 mt-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-[1.125rem]">error</span>
              <span>檔案讀取失敗：{error}</span>
            </div>
          )}
        </div>

        {/* 右側：差異與套用 */}
        <div className="space-y-4">
          <div className="bg-surface-card rounded-2xl p-5 shadow-xs border border-border-subtle">
            <h2 className="font-semibold text-sm text-primary mb-3 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[1.25rem]">difference</span>
              <span>差異與套用</span>
            </h2>

            {result ? (
              <div className="space-y-3">
                <dl className="p-3.5 rounded-xl bg-surface-container-low border border-border-subtle text-xs grid grid-cols-[1fr_auto] gap-y-2">
                  <dt className="text-secondary">新增</dt>
                  <dd className="font-semibold font-mono text-secondary text-right">{newCount} 門</dd>
                  <dt className="text-amber-700">更新（代碼相同、內容不同）</dt>
                  <dd className="font-semibold font-mono text-amber-700 text-right">{updatedCount} 門</dd>
                  <dt className="text-text-muted">沒有變動</dt>
                  <dd className="font-semibold font-mono text-text-muted text-right">{countOf('same')} 門</dd>
                  <dt className={issues.length ? 'text-rose-700' : 'text-text-muted'}>需要修正</dt>
                  <dd className={`font-semibold font-mono text-right ${issues.length ? 'text-rose-700' : 'text-text-muted'}`}>
                    {issues.length} {lineUnit}
                  </dd>
                </dl>

                <label className="flex items-start gap-2 text-xs font-medium text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overwriteExisting}
                    onChange={e => setOverwriteExisting(e.target.checked)}
                    className="rounded accent-primary w-4 h-4 mt-0.5 shrink-0"
                  />
                  <span>
                    更新代碼相同的課程
                    <span className="block text-[0.6875rem] text-text-muted font-normal mt-0.5">
                      只改檔案裡有的欄位；取消勾選就只新增，不動原本的課
                    </span>
                  </span>
                </label>

                <button
                  onClick={handleImport}
                  disabled={issues.length > 0 || toWrite.length === 0}
                  className="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[1.25rem]">published_with_changes</span>
                  <span>
                    {issues.length > 0
                      ? '請先修正下方的資料'
                      : toWrite.length === 0
                        ? '沒有需要匯入的課程'
                        : `確認匯入 ${toWrite.length} 門課程`}
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-6 text-center text-text-muted text-xs">
                <span className="material-symbols-outlined text-[2.25rem] text-text-muted/60 mb-2">pending_actions</span>
                <p>選擇檔案後，這裡會列出新增和更新的門數</p>
              </div>
            )}
          </div>

          <div className="bg-primary/5 rounded-2xl p-4 border border-primary/10 text-xs text-primary space-y-2">
            <h2 className="font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-[1rem]">info</span>
              <span>檔案格式</span>
            </h2>
            <ul className="list-disc pl-4 space-y-1 text-[0.6875rem] text-on-surface-variant leading-relaxed">
              <li>必填：課程代碼、課程名稱、授課教師；新課程還要有學分和系所</li>
              <li>選填：類別、星期、節次、上課教室、其他時段、名額、已選人數、先修科目、備註</li>
              <li>先修科目用「、」分開；擇一時用「或」，例如：資料結構、程式設計或計算機概論</li>
              <li>本頁匯出的 CSV 可以用 Excel 修改後再匯入</li>
            </ul>
          </div>
        </div>
      </div>

      {/* 匯入失敗明細表：有任何一筆有問題，整份檔案都不寫入 */}
      {issues.length > 0 && (
        <section className="mt-6 bg-surface-card rounded-2xl p-5 shadow-xs border border-rose-200" aria-labelledby="import-issues-title">
          <h2 id="import-issues-title" className="font-semibold text-sm text-rose-700 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[1.25rem]">error</span>
            <span>匯入失敗明細表（{issues.length} {lineUnit}）</span>
          </h2>
          <p className="text-xs text-text-muted mt-1 mb-3">這份檔案還沒有寫入任何資料，請修正後重新選擇檔案，或直接在上面的欄位修改。</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-container-low text-text-muted font-semibold border-b border-border-subtle">
                  <th className="py-2.5 px-3 whitespace-nowrap">位置</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">課程代碼</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">課程名稱</th>
                  <th className="py-2.5 px-3">原因</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {issues.map(issue => (
                  <tr key={issue.line} className="align-top">
                    <td className="py-2 px-3 font-mono whitespace-nowrap">第 {issue.line} {lineUnit}</td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">{issue.id || '（空白）'}</td>
                    <td className="py-2 px-3 min-w-28">{issue.name || '（空白）'}</td>
                    <td className="py-2 px-3 min-w-56 text-rose-700">
                      {issue.reasons.map(reason => (
                        <div key={reason}>{reason}</div>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {issues.length === 0 && preview.length > 0 && (
        <section className="mt-6 bg-surface-card rounded-2xl p-5 shadow-xs border border-border-subtle" aria-labelledby="import-preview-title">
          <h2 id="import-preview-title" className="font-semibold text-sm text-primary flex items-center gap-1.5 pb-3 border-b border-border-subtle mb-3">
            <span className="material-symbols-outlined text-[1.25rem]">preview</span>
            <span>
              有變動的課程（{preview.length} 門{preview.length > PREVIEW_LIMIT && `，只列出前 ${PREVIEW_LIMIT} 門`}）
            </span>
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-surface-container-low text-text-muted font-semibold border-b border-border-subtle whitespace-nowrap">
                  <th className="py-2.5 px-3">狀態</th>
                  <th className="py-2.5 px-3">課程代碼</th>
                  <th className="py-2.5 px-3">課程名稱</th>
                  <th className="py-2.5 px-3">系所</th>
                  <th className="py-2.5 px-3">授課教師</th>
                  <th className="py-2.5 px-3">學分／類別</th>
                  <th className="py-2.5 px-3">時段／教室</th>
                  <th className="py-2.5 px-3">名額</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {preview.slice(0, PREVIEW_LIMIT).map(({ course: c, status }) => (
                  <tr key={c.id} className="hover:bg-surface-container-low">
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`px-1.5 py-0.5 rounded font-semibold ${STATUS_STYLE[status].className}`}>
                        {STATUS_STYLE[status].label}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono font-semibold text-primary">{c.id}</td>
                    <td className="py-2 px-3 font-semibold text-on-surface min-w-32">{c.name}</td>
                    <td className="py-2 px-3 text-text-muted min-w-24">{c.department}</td>
                    <td className="py-2 px-3 min-w-20">{c.teacher}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{c.credits} 學分 • {c.category}</td>
                    <td className="py-2 px-3 text-text-muted min-w-32">{formatCourseTime(c)} • {c.location}</td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">{c.capacity} 席</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
