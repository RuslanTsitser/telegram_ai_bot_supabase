import React from 'react';
import ReactDOM from 'react-dom/client';
import '@telegram-apps/telegram-ui/dist/styles.css';
import './index.css';
import App from './App';
import { LocalizationProvider } from './i18n/LocalizationContext';
import { AnalyticsProvider } from './analytics/AnalyticsContext';
import { initFields } from './services/fields';
import { initTelegram } from './services/telegram';

initTelegram();
initFields();

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <LocalizationProvider>
            <AnalyticsProvider>
                <App />
            </AnalyticsProvider>
        </LocalizationProvider>
    </React.StrictMode>
);
