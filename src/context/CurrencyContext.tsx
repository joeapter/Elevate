"use client";
import { createContext, useContext, useState, useEffect } from "react";

type Currency = "ils" | "gbp" | "usd";

const CurrencyContext = createContext<{
  currency: Currency;
  setCurrency: (c: Currency) => void;
}>({
  currency: "ils",
  setCurrency: () => {},
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrency] = useState<Currency>("ils");

  useEffect(() => {
    const saved = localStorage.getItem("currency");
    if (saved && ["ils", "gbp", "usd"].includes(saved)) {
      setCurrency(saved as Currency);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("currency", currency);
  }, [currency]);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
