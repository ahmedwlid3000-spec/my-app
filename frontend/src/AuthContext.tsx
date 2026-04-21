import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, TOKEN_KEY, USER_KEY } from "./api";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "mechanic" | "admin";
  phone?: string;
};

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    role: "customer" | "mechanic";
    phone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(USER_KEY);
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (cached && token) {
          setUser(JSON.parse(cached));
          // refresh
          try {
            const me = await api.get("/auth/me");
            setUser(me.data);
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(me.data));
          } catch {
            await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
            setUser(null);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = async (token: string, u: User) => {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
    setUser(u);
  };

  const login = async (email: string, password: string) => {
    const r = await api.post("/auth/login", { email, password });
    await persist(r.data.token, r.data.user);
    return r.data.user as User;
  };

  const register = async (data: {
    name: string;
    email: string;
    password: string;
    role: "customer" | "mechanic";
    phone?: string;
  }) => {
    const r = await api.post("/auth/register", data);
    await persist(r.data.token, r.data.user);
    return r.data.user as User;
  };

  const logout = async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
