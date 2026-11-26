import './safeStorage';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';

// VITE_ROUTER=hash: dùng cho hosting tĩnh không hỗ trợ rewrite SPA
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter;
import App from './App';
import { AuthProvider } from './store/AuthContext';
import { ToastProvider } from './store/ToastContext';
import { ThemeProvider } from './store/ThemeContext';
import { GuestProvider } from './store/GuestContext';
import './styles/tokens.css';
import './styles/global.css';
import './styles/layout.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <GuestProvider>
              <App />
            </GuestProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </Router>
  </React.StrictMode>,
);
