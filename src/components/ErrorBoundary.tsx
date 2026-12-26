import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface"
        >
          <div className="max-w-md w-full rounded-[20px] p-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-md flex flex-col items-center text-center gap-3">
            <AlertTriangle
              className="w-10 h-10 text-light-error dark:text-dark-error"
              aria-hidden="true"
            />
            <h1 className="font-headline font-bold text-[20px]">
              حدث خطأ أثناء تشغيل التطبيق
            </h1>
            <p className="font-body text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant break-words max-h-24 overflow-y-auto">
              يرجى إعادة المحاولة أو تحديث الصفحة.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[12px] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body font-bold text-[14px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>إعادة تحميل التطبيق</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
