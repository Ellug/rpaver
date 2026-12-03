"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

interface YearContextType {
  currentYear: string;
  setCurrentYear: (year: string) => void;
}

const YearContext = createContext<YearContextType | undefined>(undefined);
const storageKey = "rpaver.characterYear";

export const YearProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentYear, setYear] = useState("576");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved && /^\d+$/.test(saved)) setYear(saved);
    } catch {
      // Storage can be unavailable in a privacy-restricted browser.
    }
  }, []);

  function setCurrentYear(year: string) {
    if (!/^\d+$/.test(year)) return;
    setYear(year);
    try {
      window.localStorage.setItem(storageKey, year);
    } catch {
      // The setting still works in this tab when storage is blocked or full.
    }
  }

  return (
    <YearContext.Provider value={{ currentYear, setCurrentYear }}>
      {children}
    </YearContext.Provider>
  );
};

export const useYearContext = () => {
  const context = useContext(YearContext);
  if (!context) {
    throw new Error("useYearContext must be used within a YearProvider");
  }
  return context;
};
