'use client';

import { createContext, useContext, useState } from 'react';

const STORAGE_KEY = 'fz-privado';

const PrivacyContext = createContext({ oculto: false, alternar: () => {} });

export function PrivacyProvider({ children }) {
  const [oculto, setOculto] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch (_) {
      return false;
    }
  });

  const alternar = () => {
    setOculto((atual) => {
      const proximo = !atual;
      try {
        localStorage.setItem(STORAGE_KEY, proximo ? '1' : '0');
      } catch (_) {
        /* localStorage indisponivel (modo privado, etc.) — segue sem persistir */
      }
      return proximo;
    });
  };

  return <PrivacyContext.Provider value={{ oculto, alternar }}>{children}</PrivacyContext.Provider>;
}

export function usePrivacy() {
  return useContext(PrivacyContext);
}
