import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LocalizationProvider } from './i18n/LocalizationContext';
import { GoalsProvider } from './i18n/GoalsContext';
import { AnalyticsProvider } from './analytics/AnalyticsContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <LocalizationProvider>
      <GoalsProvider>
        <AnalyticsProvider>
          <App />
        </AnalyticsProvider>
      </GoalsProvider>
    </LocalizationProvider>
  </React.StrictMode>
);