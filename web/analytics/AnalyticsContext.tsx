import React, { createContext, useState, useCallback, ReactNode, useContext } from 'react';
import { logAnalyticsEvent as apiLogEvent } from '../services/api';

interface AnalyticsContextType {
    logEvent: (eventType: string, properties?: Record<string, any>) => void;
    setAnalyticsUserId: (userId: string | null) => void;
}

export const AnalyticsContext = createContext<AnalyticsContextType>({
    logEvent: () => {},
    setAnalyticsUserId: () => {},
});

export const AnalyticsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [userId, setUserId] = useState<string | null>(null);

    const setAnalyticsUserId = useCallback((id: string | null) => {
        setUserId(id);
    }, []);

    const logEvent = useCallback((eventType: string, properties?: Record<string, any>) => {
        if (!userId) {
            // console.warn('Analytics: User ID not set, skipping event:', eventType);
            return;
        }
        // Fire-and-forget, don't block UI
        apiLogEvent(userId, eventType, properties).catch(error => {
            console.error('Failed to log analytics event:', error);
        });
    }, [userId]);
    
    return (
        <AnalyticsContext.Provider value={{ logEvent, setAnalyticsUserId }}>
            {children}
        </AnalyticsContext.Provider>
    );
};

export const useAnalytics = () => useContext(AnalyticsContext);
