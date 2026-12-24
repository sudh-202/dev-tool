import { Component, type ReactNode } from 'react';

/**
 * Without this, one error while drawing leaves a blank page. The usual one: a new version was
 * released while this tab was open, so a page part it now asks for (sign-in, admin…) is gone.
 * Reloading fetches the new version.
 */
export class LoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-md text-sm font-semibold text-foreground">
          This page did not load. DevTools may have been updated since you opened it.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
        >
          Reload
        </button>
      </div>
    );
  }
}
