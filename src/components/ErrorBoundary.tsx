import React from 'react';
import { TriangleAlert } from 'lucide-react';
import { clearAppData } from '../lib/storage';

interface Props {
  children: React.ReactNode;
}
interface State {
  error: Error | null;
}

/**
 * 全站錯誤邊界：任何元件在繪製時拋出例外，不會整頁變白，
 * 而是顯示說明與兩個復原方式（重新載入、清除本機資料後重新載入）。
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary] 畫面發生錯誤：', error, info.componentStack);
  }

  private reload = () => window.location.reload();

  private resetAndReload = () => {
    clearAppData();
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" className="min-h-screen flex items-center justify-center bg-surface-bg p-6">
        <div className="w-full max-w-md rounded-2xl bg-surface-card shadow-xl p-8 text-center">
          <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-red-50 text-conflict-danger">
            <TriangleAlert size={28} />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-on-surface">畫面發生錯誤</h1>
          <p className="mt-2 text-sm text-text-muted">
            很抱歉，這個頁面暫時無法顯示。請先重新載入；若仍然出錯，可以清除這台裝置上的選課暫存資料後再試一次。
          </p>
          <p className="mt-3 text-xs text-text-muted break-all">錯誤訊息：{error.message || '未知錯誤'}</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.reload}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary"
            >
              重新載入
            </button>
            <button
              type="button"
              onClick={this.resetAndReload}
              className="rounded-xl border border-border-strong px-5 py-2.5 text-sm font-semibold text-on-surface"
            >
              清除本機資料並重新載入
            </button>
          </div>
        </div>
      </div>
    );
  }
}
