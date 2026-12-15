
import React, { useContext } from 'react';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ currentPage, totalPages, onPageChange }) => {
    const { t } = useContext(LocalizationContext);

    if (totalPages <= 1) {
        return null;
    }

    const handlePrev = () => {
        if (currentPage > 1) {
            onPageChange(currentPage - 1);
        }
    };

    const handleNext = () => {
        if (currentPage < totalPages) {
            onPageChange(currentPage + 1);
        }
    };

    return (
        <div className="flex justify-center items-center space-x-2 sm:space-x-4 mt-8">
            <button
                onClick={handlePrev}
                disabled={currentPage === 1}
                className="px-4 py-2 bg-surface border border-gray-600 rounded-md text-sm font-medium text-text-primary hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                <span className="sm:hidden" aria-hidden="true">←</span>
                <span className="hidden sm:inline">{t('previous')}</span>
            </button>
            <span className="text-sm text-text-secondary px-2">
                {t('pageCounter', { currentPage, totalPages })}
            </span>
            <button
                onClick={handleNext}
                disabled={currentPage === totalPages}
                className="px-4 py-2 bg-surface border border-gray-600 rounded-md text-sm font-medium text-text-primary hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
                <span className="sm:hidden" aria-hidden="true">→</span>
                <span className="hidden sm:inline">{t('next')}</span>
            </button>
        </div>
    );
};
