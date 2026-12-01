'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  screenName: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class DashboardScreenErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[TeacherDashboard] ${this.props.screenName} screen failed to render`, error, errorInfo);
  }

  private retryScreen = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <section
          role="alert"
          className="mx-auto w-full max-w-4xl rounded-3xl border border-rose-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-rose-700">Layar tidak dapat ditampilkan</p>
          <h1 className="mt-1 text-lg font-black text-slate-900">{this.props.screenName}</h1>
          <p className="mt-2 break-words text-sm text-slate-600">{this.state.error.message}</p>
          <button
            type="button"
            onClick={this.retryScreen}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Coba lagi
          </button>
        </section>
      );
    }

    return this.props.children;
  }
}
