import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI crashed:', error, info)
  }

  override render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#FEE4E8] p-6 font-mono text-[#111]">
          <h5 className="mb-3 fs-16 font-semibold">UI crashed</h5>
          <p className="mb-2 fs-16">{this.state.error.message}</p>
          <pre className="whitespace-pre-wrap overflow-auto max-h-[70vh] rounded-lg bg-white p-3">
            {this.state.error.stack}
          </pre>
        </div>
      )
    }
    return this.props.children
  }
}
