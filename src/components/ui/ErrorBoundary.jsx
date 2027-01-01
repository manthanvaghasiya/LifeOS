import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

/**
 * Global React ErrorBoundary — prevents a single component crash from white-screening LifeOS.
 * Displays an accessible, forgiving recovery UI with 1-tap reload or return-to-dashboard actions.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 180) : 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[LifeOS ErrorBoundary]', error?.message, errorInfo?.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="min-h-[60dvh] flex items-center justify-center p-6"
      >
        <div className="w-full max-w-md rounded-3xl bg-surface border border-line p-6 sm:p-8 text-center shadow-elevated space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-negative-soft text-negative mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-[19px] font-bold text-ink tracking-[-0.02em]">
              Something went wrong
            </h1>
            <p className="text-[13px] text-ink-secondary leading-relaxed">
              This screen hit an unexpected error, but your saved data is completely safe.
            </p>
            {this.state.errorMessage && (
              <p className="mt-2 px-3 py-2 rounded-xl bg-subtle border border-line text-[11.5px] font-mono text-ink-muted break-words">
                {this.state.errorMessage}
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="w-full sm:w-auto h-11 px-5 rounded-xl bg-accent hover:bg-accent-hover text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Try Again</span>
            </button>
            <a
              href="/"
              onClick={this.handleRetry}
              className="w-full sm:w-auto h-11 px-5 rounded-xl bg-subtle hover:bg-line/60 text-ink text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Go Home</span>
            </a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
