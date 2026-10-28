import { createContext, useContext, useState, type ReactNode } from "react";

// Browser-only demo accounts (no backend). Accounts are kept in this browser's local storage.
interface LocalUser { email: string; fullName: string; }
interface AuthContextType {
  user: LocalUser | null;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const USERS_KEY = "promptly_users";
const SESSION_KEY = "promptly_session";
const AuthContext = createContext<AuthContextType | undefined>(undefined);

const readUsers = (): Record<string, { password: string; fullName: string }> =>
  JSON.parse(localStorage.getItem(USERS_KEY) || "{}");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LocalUser | null>(() => JSON.parse(localStorage.getItem(SESSION_KEY) || "null"));

  const start = (u: LocalUser) => { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); setUser(u); };

  const signUp = async (email: string, password: string, fullName: string) => {
    const users = readUsers();
    const key = email.trim().toLowerCase();
    if (users[key]) return { error: new Error("An account with this email already exists") };
    users[key] = { password, fullName };
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    start({ email: key, fullName });
    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    const key = email.trim().toLowerCase();
    const u = readUsers()[key];
    if (!u || u.password !== password) return { error: new Error("Invalid email or password") };
    start({ email: key, fullName: u.fullName });
    return { error: null };
  };

  const signOut = async () => { localStorage.removeItem(SESSION_KEY); setUser(null); };

  return <AuthContext.Provider value={{ user, signUp, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
