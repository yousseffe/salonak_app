import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { settingsAPI, Settings } from '../services/api';

interface SettingsContextType {
    settings: Settings | null;
    loading: boolean;
    error: string | null;
    refreshSettings: () => Promise<void>;
    updateSettings: (data: Partial<Settings>) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (!context) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};

interface SettingsProviderProps {
    children: ReactNode;
}

export const SettingsProvider: React.FC<SettingsProviderProps> = ({ children }) => {
    const [settings, setSettings] = useState<Settings | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchSettings = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await settingsAPI.get();
            setSettings(response.data);
        } catch (err: any) {
            console.error('Error fetching settings:', err);
            setError(err.message || 'Failed to load settings');
        } finally {
            setLoading(false);
        }
    };

    const refreshSettings = async () => {
        await fetchSettings();
    };

    const updateSettings = async (data: Partial<Settings>) => {
        try {
            setLoading(true);
            setError(null);
            const response = await settingsAPI.update(data);
            setSettings(response.data);
        } catch (err: any) {
            console.error('Error updating settings:', err);
            setError(err.message || 'Failed to update settings');
            throw err;
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSettings();
    }, []);

    return (
        <SettingsContext.Provider
            value={{
                settings,
                loading,
                error,
                refreshSettings,
                updateSettings,
            }}
        >
            {children}
        </SettingsContext.Provider>
    );
};
