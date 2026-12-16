import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { forgetState } from '../../state/lastState';
import { MessageScreen } from './MessageScreen';

export const loadHome = () => window.location.assign('/');

/**
 * The last safety net: a render error or a lazy chunk that failed to load would leave a white page,
 * and an app on the Home Screen has no reload button. The fallback uses no provider (the providers
 * may be what failed) and starts over with a full page load.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; reload?: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  startAgain = () => {
    // It may be the remembered home that can't be shown: it must not lock her out.
    forgetState();
    (this.props.reload ?? loadHome)();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <MessageScreen emoji="🤔" title="Something went wrong">
        <Button icon="🔄" onClick={this.startAgain}>
          Start again
        </Button>
      </MessageScreen>
    );
  }
}
