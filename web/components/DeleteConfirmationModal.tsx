import React, { useContext } from 'react';
import { LocalizationContext } from '../i18n/LocalizationContext';

interface DeleteConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    isDeleting: boolean;
    title: string;
    confirmMessage: string;
    itemDescription: string;
}

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({ isOpen, onClose, onConfirm, isDeleting, title, confirmMessage, itemDescription }) => {
    const { t } = useContext(LocalizationContext);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50 animate-fade-in"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
        >
            <div
                className="bg-surface rounded-xl shadow-2xl p-6 w-full max-w-md border border-gray-700"
                onClick={e => e.stopPropagation()}
            >
                <h2 id="delete-modal-title" className="text-2xl font-bold text-red-400 mb-4">{title}</h2>
                <p className="text-text-secondary mb-2">{confirmMessage}</p>
                <p className="text-text-secondary mb-6" dangerouslySetInnerHTML={{ __html: itemDescription }}></p>
                

                <div className="flex justify-end space-x-4">
                    <button 
                        type="button" 
                        onClick={onClose} 
                        disabled={isDeleting}
                        className="px-4 py-2 bg-gray-600 rounded-md text-sm font-medium text-text-primary hover:bg-gray-700 transition-colors disabled:opacity-50"
                    >
                        {t('cancel')}
                    </button>
                    <button 
                        type="button" 
                        onClick={onConfirm} 
                        disabled={isDeleting}
                        className="px-4 py-2 bg-red-600 rounded-md text-sm font-bold text-white hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-wait flex items-center"
                    >
                         {isDeleting && (
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                        )}
                        {isDeleting ? t('deleting') : t('confirmDelete')}
                    </button>
                </div>
            </div>
        </div>
    );
};