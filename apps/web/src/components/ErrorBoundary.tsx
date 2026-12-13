// Catches a crash inside a page so the whole app doesn't go blank (spec S21 "Unexpected error").
// React only supports this as a class component; it shows "Something went wrong" with a Reload button.
import { Component, type ReactNode } from 'react'

type State = { crashed: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { crashed: false }

  static getDerivedStateFromError(): State {
    return { crashed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error) // shows the real error in the browser console for debugging
  }

  render() {
    if (!this.state.crashed) return this.props.children
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-2 rounded-card border border-danger/30 bg-white p-6">
        <p className="font-semibold">Something went wrong</p>
        <p className="text-sm text-muted">This page hit an error. Reloading usually fixes it.</p>
        <button type="button" onClick={() => location.reload()}
          className="mt-2 inline-flex h-10 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">
          Reload
        </button>
      </div>
    )
  }
}
