export type CupSide = 'up' | 'down';

export type CupPair = [CupSide, CupSide];

export type CupResult = 'sheng' | 'xiao' | 'yin';

export type GesturePhase = 'idle' | 'charging' | 'armed' | 'throwing' | 'revealed';

export type InputMode = 'text' | 'gesture' | 'manual';

export type WishRecord = {
  id: string;
  wishText: string;
  result: CupResult;
  cupSides: CupPair;
  createdAt: string;
  inputMode: InputMode;
};

export type ThrowOutcome = {
  cupSides: CupPair;
  result: CupResult;
};
