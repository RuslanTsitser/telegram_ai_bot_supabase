import React, { createContext, useState, useCallback, ReactNode } from 'react';
import { en, TranslationKeys } from './locales/en';
import { ru } from './locales/ru';

// Using a type assertion because `ru` is typed to `typeof en`, ensuring keys match.
const translations = { en, ru };

interface LocalizationContextType {
    language: string;
    setLanguage: (language: string) => void;
    t: (key: TranslationKeys, options?: { [key: string]: string | number }) => string;
}

export const LocalizationContext = createContext<LocalizationContextType>({
    language: 'ru',
    setLanguage: () => {},
    t: () => '',
});

export const LocalizationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [language, setLanguageState] = useState('ru');

    const setLanguage = useCallback((lang: string) => {
        if (lang && lang.startsWith('en')) {
            setLanguageState('en');
        } else if (lang && lang.startsWith('ru')) {
            setLanguageState('ru');
        } else {
            setLanguageState('ru'); // Default to Russian
        }
    }, []);

    const t = useCallback((key: TranslationKeys, options?: { [key: string]: string | number }): string => {
        // Determine the current language dictionary, fallback to Russian
        const langDict = translations[language as keyof typeof translations] || translations.ru;
        
        let translation = langDict[key] || translations.en[key];
        
        if (typeof translation !== 'string') {
            console.warn(`Translation for key "${key}" is not a string.`);
            return key; // Fallback to key
        }

        if (options) {
            Object.keys(options).forEach(optionKey => {
                const regex = new RegExp(`{{${optionKey}}}`, 'g');
                translation = translation.replace(regex, String(options[optionKey]));
            });
        }
        
        return translation || key;
    }, [language]);

    return (
        <LocalizationContext.Provider value={{ language, setLanguage, t }}>
            {children}
        </LocalizationContext.Provider>
    );
};