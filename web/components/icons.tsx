import React from 'react';

const Icon: React.FC<{ size?: number; children: React.ReactNode }> = ({ size = 28, children }) => (
    <svg
        width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
        fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
    >
        {children}
    </svg>
);

export const ChevronIcon: React.FC<{ direction?: 'left' | 'right'; size?: number }> = ({ direction = 'right', size = 24 }) => (
    <Icon size={size}><path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></Icon>
);
export const DiaryIcon = () => (
    <Icon><path d="M7 3v7a2.5 2.5 0 0 1-5 0V3M4.500 3v18M20 3c-3 1-4.500 4-4.500 8v2H20M20 3v18" /></Icon>
);
export const ActivityIcon = () => (
    <Icon><path d="M12 21c3.900 0 6.500-2.600 6.500-6.300C18.500 9 13.500 7.500 13 3c-3.500 2-4.700 5-4 8-1.300-.4-2-1.400-2.200-2.600C5.900 10 5.500 12.200 5.500 14.700 5.500 18.400 8.100 21 12 21z" /></Icon>
);
export const WaterIcon = () => (
    <Icon><path d="M12 3c4 4.800 6.500 8 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 11 8 7.800 12 3z" /></Icon>
);
export const ProfileIcon = () => (
    <Icon><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c.8-3.600 3.800-5.500 7.500-5.500s6.700 1.900 7.500 5.500" /></Icon>
);
export const DeleteIcon = () => (
    <Icon size={20}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Icon>
);
export const PlusIcon = () => (
    <Icon size={20}><path d="M12 5v14M5 12h14" /></Icon>
);
export const MinusIcon = () => (
    <Icon size={20}><path d="M5 12h14" /></Icon>
);
