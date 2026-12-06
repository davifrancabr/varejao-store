import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';

import { Button } from '@/components/ui/button';

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Desktop UI error', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="splash">
          <h1>Algo deu errado</h1>
          <p className="page-description">{this.state.error.message}</p>
          <Button type="button" onClick={() => window.location.reload()}>
            Recarregar
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
