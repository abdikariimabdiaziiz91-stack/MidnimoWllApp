import React from 'react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unexpected application error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#060D1A] p-6 text-[#0B1528] dark:text-[#F1F5F9]">
          <Card className="max-w-lg w-full space-y-4">
            <h1 className="text-lg font-bold">MidnimoWllApp — Khalad ayaa dhacay / Error</h1>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] break-words">
              {this.state.message}
            </p>
            <Button
              variant="primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              Ku noqo bogga hore / Return Home
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
