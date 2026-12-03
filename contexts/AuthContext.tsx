"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  browserLocalPersistence, onAuthStateChanged, setPersistence,
  signInWithEmailAndPassword, signOut,
} from "firebase/auth";
import type { Timestamp } from "firebase/firestore";
import type { UserData } from "@/libs/userProfile";
import { auth } from "@/libs/firebaseApp";

interface AuthContextType {
  userData: UserData | null;
  prevLogin: Timestamp | null;
  setUserData: React.Dispatch<React.SetStateAction<UserData | null>>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [prevLogin, setPrevLogin] = useState<Timestamp | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileFailed, setProfileFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  const pathname = usePathname();
  const onLoginPage = pathname === "/login";

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      const current = ++generation;
      setUserData(null);
      setPrevLogin(null);
      setProfileFailed(false);
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const { loadProfile } = await import("@/libs/userProfile");
        if (generation !== current) return;
        const result = await loadProfile(user);
        if (generation === current && auth.currentUser?.uid === user.uid) {
          setUserData(result.profile);
          setPrevLogin(result.prevLogin);
        }
      } catch (error) {
        if (generation === current) {
          console.error("사용자 정보를 불러오지 못했습니다.", error);
          setProfileFailed(true);
        }
      } finally {
        if (generation === current) setLoading(false);
      }
    });
    return () => {
      generation++;
      unsubscribe();
    };
  }, [attempt]);

  useEffect(() => {
    if (!loading && !profileFailed && !userData && !onLoginPage) router.replace("/login");
  }, [loading, profileFailed, userData, onLoginPage, router]);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      setLoading(false);
      alert(`로그인 실패: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("로그아웃 실패:", error);
    }
  };

  if (profileFailed) {
    return (
      <div role="alert" className="p-8 text-center">
        <p>사용자 정보를 불러오지 못했습니다.</p>
        <button className="p-2 underline" onClick={() => setAttempt(value => value + 1)}>다시 시도</button>
        <button className="p-2 underline" onClick={logout}>로그아웃</button>
      </div>
    );
  }
  if (!onLoginPage && (loading || !userData)) {
    return <p role="status" className="p-8 text-center">로딩 중...</p>;
  }

  return (
    <AuthContext.Provider value={{ userData, prevLogin, login, logout, loading, setUserData }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
