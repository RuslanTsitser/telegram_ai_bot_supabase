

import React, { createContext, useState, useEffect, ReactNode, useContext, useCallback } from 'react';
import { Goals } from '../types';

interface GoalsContextType {
    goals: Goals;
    setGoals: (goals: Goals) => void;
}

const defaultGoals: Goals = {
    calories: 2000,
    protein: 120,
    carbs: 250,
    fats: 65,
    waterGoal: 2500,
};

// Function to safely get goals from localStorage
const getInitialGoals = (): Goals => {
    try {
        const item = window.localStorage.getItem('userGoals');
        const storedGoals = item ? JSON.parse(item) : defaultGoals;
        // Ensure waterGoal has a default value if it's missing from old storage
        return { ...defaultGoals, ...storedGoals };
    } catch (error) {
        console.error("Error reading goals from localStorage", error);
        return defaultGoals;
    }
};

export const GoalsContext = createContext<GoalsContextType>({
    goals: defaultGoals,
    setGoals: () => {},
});

export const GoalsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [goals, setGoalsState] = useState<Goals>(getInitialGoals);

    // Effect to update localStorage whenever goals change
    useEffect(() => {
        try {
            window.localStorage.setItem('userGoals', JSON.stringify(goals));
        } catch (error) {
            console.error("Error saving goals to localStorage", error);
        }
    }, [goals]);

    const setGoals = useCallback((newGoals: Goals) => {
        setGoalsState(newGoals);
    }, []);

    return (
        <GoalsContext.Provider value={{ goals, setGoals }}>
            {children}
        </GoalsContext.Provider>
    );
};

export const useGoals = () => useContext(GoalsContext);