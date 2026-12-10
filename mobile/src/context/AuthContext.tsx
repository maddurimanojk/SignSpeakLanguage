import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../types';

const USERS_STORAGE_KEY = '@signspeak_users_v1';
const ACTIVE_USER_KEY = '@signspeak_active_user_v1';

interface StoredAccount {
  id: string;
  fullName: string;
  email: string;
  password: string;
  createdAt: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (fullName: string, email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  login: async () => ({ ok: false, error: 'Not initialized' }),
  register: async () => ({ ok: false, error: 'Not initialized' }),
  logout: async () => {},
});

const toProfile = (acc: StoredAccount): UserProfile => ({
  id: acc.id,
  fullName: acc.fullName,
  email: acc.email,
  createdAt: acc.createdAt,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ACTIVE_USER_KEY);
        if (active && raw) {
          setUser(JSON.parse(raw) as UserProfile);
        }
      } catch (err) {
        console.error('Failed to restore mobile auth session:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const readAccounts = async (): Promise<StoredAccount[]> => {
    try {
      const raw = await AsyncStorage.getItem(USERS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const register = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<AuthResult> => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || cleanName.length < 2) {
      return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!password || password.length < 4) {
      return { ok: false, error: 'Password must be at least 4 characters.' };
    }

    const accounts = await readAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists. Please Login.' };
    }

    const newAcc: StoredAccount = {
      id: `usr_${Date.now()}`,
      fullName: cleanName,
      email: cleanEmail,
      password,
      createdAt: new Date().toISOString(),
    };

    const updated = [...accounts, newAcc];
    await AsyncStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updated));
    const profile = toProfile(newAcc);
    await AsyncStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return { ok: true };
  };

  const login = async (email: string, password: string): Promise<AuthResult> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Enter both email and password to login.' };
    }

    const accounts = await readAccounts();
    const found = accounts.find((a) => a.email === cleanEmail);
    if (!found) {
      return { ok: false, error: 'No account found for this email. Please Register first.' };
    }
    if (found.password !== password) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }

    const profile = toProfile(found);
    await AsyncStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return { ok: true };
  };

  const logout = async (): Promise<void> => {
    await AsyncStorage.removeItem(ACTIVE_USER_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => useContext(AuthContext);
