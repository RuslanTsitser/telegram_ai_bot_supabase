import React, { useContext } from 'react';
import { LocalizationContext } from '../i18n/LocalizationContext';

type ViewType = 'dashboard' | 'profile' | 'water' | 'activities';

interface BottomNavProps {
    activeView: ViewType;
    setView: (view: ViewType) => void;
}

const DashboardIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h7.5" />
    </svg>
);

const ActivityIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.657 7.343A8 8 0 0117.657 18.657z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 16.5c1.5 1.5 3.791 1.5 5 0" />
    </svg>
);


const WaterIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 3.522c-3.324 4.43-6.5 8.163-6.5 10.956C3.5 17.306 6.39 20 10 20s6.5-2.694 6.5-5.522C16.5 11.685 13.324 7.952 10 3.522z" />
    </svg>
);

const ProfileIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
);


export const BottomNav: React.FC<BottomNavProps> = ({ activeView, setView }) => {
    const { t } = useContext(LocalizationContext);

    const navItems = [
        { id: 'dashboard', label: t('overview'), icon: <DashboardIcon /> },
        { id: 'activities', label: t('activities'), icon: <ActivityIcon /> },
        { id: 'water', label: t('water'), icon: <WaterIcon /> },
        { id: 'profile', label: t('profile'), icon: <ProfileIcon /> },
    ];

    return (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-gray-700 shadow-lg z-50">
            <div className="flex justify-around items-center h-16">
                {navItems.map(item => (
                    <button
                        key={item.id}
                        onClick={() => setView(item.id as ViewType)}
                        className={`flex flex-col items-center justify-center w-full h-full transition-colors duration-200 focus:outline-none ${
                            activeView === item.id ? 'text-primary' : 'text-text-secondary hover:text-primary'
                        }`}
                        aria-label={item.label}
                    >
                        {item.icon}
                        <span className="text-xs font-medium mt-1">{item.label}</span>
                    </button>
                ))}
            </div>
        </nav>
    );
};