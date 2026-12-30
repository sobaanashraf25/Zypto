import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw, Home } from 'lucide-react';
import { motion } from 'motion/react';
import { APP_MODE } from '../config';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const isDynamicImportError = this.state.error?.message.includes('dynamically imported module');
      const homePath =
        APP_MODE === 'delivery'
          ? '/delivery-dashboard'
          : APP_MODE === 'shop'
            ? '/shop-dashboard'
            : '/';
      
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 text-center">
          <div className="w-full max-w-sm bg-white rounded-[2.5rem] p-10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)] border border-gray-100">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="mb-8 w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto"
            >
              <AlertTriangle className="text-red-500" size={32} />
            </motion.div>
            
            <h1 className="text-2xl font-black text-gray-900 tracking-tight mb-2 uppercase italic">
              Failed to load app
            </h1>
            
            <p className="text-gray-500 font-bold text-[10px] uppercase tracking-widest mb-8 leading-relaxed">
              {isDynamicImportError 
                ? "A connection error occurred while loading app components. This usually happens on slow networks or after an update."
                : "Please contact app owner as we encountered an unexpected error."}
            </p>

            <div className="flex flex-col gap-3">
              <button
                onClick={() => window.location.reload()}
                className="w-full bg-primary text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <RefreshCcw size={16} /> Refresh Page
              </button>
              
              <button
                onClick={async () => {
                  try {
                    localStorage.clear();
                    sessionStorage.clear();
                    if ('caches' in window) {
                      const names = await caches.keys();
                      await Promise.all(names.map(name => caches.delete(name)));
                    }
                    if ('serviceWorker' in navigator) {
                      const registrations = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(registrations.map(r => r.unregister()));
                    }
                    window.location.href = homePath;
                  } catch (e) {
                    window.location.href = homePath;
                  }
                }}
                className="w-full bg-gray-900 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <RefreshCcw size={16} className="rotate-180" /> Force Full Reset
              </button>

              <button
                onClick={() => (window.location.href = homePath)}
                className="w-full bg-gray-50 text-gray-400 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Home size={16} /> Go to Home
              </button>
            </div>

            {process.env.NODE_ENV === 'development' && (
              <div className="mt-8 pt-8 border-t border-gray-50">
                <p className="text-[10px] font-mono text-gray-300 text-left break-words overflow-auto max-h-20 hide-scrollbar">
                  {this.state.error?.message}
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default ErrorBoundary;
