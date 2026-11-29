import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, errorMessage: '' };
    }
    static getDerivedStateFromError(error) {
        return { hasError: true, errorMessage: error?.message || 'Unknown UI error' };
    }
    componentDidCatch(error, info) {
        console.error('[UI ErrorBoundary]', error, info);
    }
    render() {
        if (this.state.hasError) {
            return (_jsxs("div", { className: "w-screen h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-8 text-center", children: [_jsx("h1", { className: "text-3xl font-bold text-rose-500 mb-3", children: "UI Terkendala" }), _jsx("p", { className: "text-gray-300 font-mono text-sm mb-6 max-w-lg", children: this.state.errorMessage }), _jsx("button", { onClick: () => window.location.reload(), className: "px-6 py-3 bg-pink-600 rounded-xl font-bold text-white", children: "Muat Ulang Layar" })] }));
        }
        return this.props.children;
    }
}
ReactDOM.createRoot(document.getElementById('root')).render(_jsx(React.StrictMode, { children: _jsx(ErrorBoundary, { children: _jsx(App, {}) }) }));
