import { createContext, useContext } from 'react';

export interface HeroStageContextValue {
  heroHeight: number | null;
  setHeroHeight: (height: number | null) => void;
}

export const HeroStageContext = createContext<HeroStageContextValue>({
  heroHeight: null,
  setHeroHeight: () => {},
});

export function useHeroStage() {
  return useContext(HeroStageContext);
}
