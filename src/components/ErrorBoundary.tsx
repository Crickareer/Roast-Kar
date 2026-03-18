import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFD700] flex items-center justify-center p-4">
          <div className="bg-white border-4 border-black p-8 max-w-md w-full shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
            <h1 className="font-display text-3xl uppercase mb-4">Locha Ho Gaya!</h1>
            <p className="font-sans font-bold mb-6">
              Something went wrong. Don't worry, it's probably the AI being too savage.
            </p>
            <div className="bg-red-100 border-2 border-black p-4 mb-6 overflow-auto max-h-40">
              <code className="text-xs">{this.state.error?.message}</code>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full border-4 border-black bg-black text-[#FFD700] py-3 font-display text-xl uppercase hover:bg-zinc-800 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
