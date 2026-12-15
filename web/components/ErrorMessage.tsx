
import React, { useContext } from 'react';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface ErrorMessageProps {
    message: string;
}

export const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
    const { t } = useContext(LocalizationContext);
    return (
        <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg relative text-center" role="alert">
            <strong className="font-bold">{t('error')}: </strong>
            <span className="block sm:inline">{message}</span>
        </div>
    );
};
