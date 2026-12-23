import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { failed: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }
  static getDerivedStateFromError(): State { return { failed: true } }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Fieldwork render error', error, info) }
  render() {
    if (!this.state.failed) return this.props.children
    return <main className="error-fallback" role="alert"><div><h1>Something went wrong</h1><p>Your workspace is safe locally. Reload to try again.</p><button className="button primary" onClick={() => location.reload()}>Reload Fieldwork</button></div></main>
  }
}
