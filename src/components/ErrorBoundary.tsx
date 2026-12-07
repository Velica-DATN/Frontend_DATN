import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Result, Button } from 'antd';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import i18n from '../i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, error: null, errorInfo: null });
    }
  }

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    // Production logging service could be wired here (e.g. Sentry, Datadog)
    console.error('Velica ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public handleReload = () => {
    window.location.reload();
  };

  public handleGoHome = () => {
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="d-flex items-center justify-center p-4 min-vh-75">
          <div className="card shadow-sm border-0 rounded-4 p-4 p-md-5 max-w-2xl w-100 bg-white">
            <Result
              status="warning"
              icon={<AlertTriangle size={56} className="text-amber-500" />}
              title={<span className="fw-bold fs-4">{i18n.t('components.errorBoundary.title')}</span>}
              subTitle={
                <span className="text-secondary-color text-sm">
                  {i18n.t('components.errorBoundary.subtitle')}
                </span>
              }
              extra={[
                <Button
                  key="retry"
                  type="primary"
                  icon={<RefreshCw size={15} />}
                  onClick={this.handleReset}
                  className="velica-btn-primary"
                >
                  {i18n.t('components.errorBoundary.retry')}
                </Button>,
                <Button key="reload" onClick={this.handleReload}>
                  {i18n.t('components.errorBoundary.reload')}
                </Button>,
                <Button key="home" icon={<Home size={15} />} onClick={this.handleGoHome}>
                  {i18n.t('components.errorBoundary.home')}
                </Button>,
              ]}
            />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
