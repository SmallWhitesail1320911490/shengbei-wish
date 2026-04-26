import type { CupPair, CupResult, CupSide, ThrowOutcome } from './types';

type ResultMessage = {
  title: string;
  line: string;
  guidance: string;
};

export function evaluateCupResult(cupSides: CupPair): CupResult {
  const [first, second] = cupSides;

  if (first !== second) {
    return 'sheng';
  }

  return first === 'up' ? 'xiao' : 'yin';
}

export function createThrow(random: () => number = Math.random): ThrowOutcome {
  const cupSides: CupPair = [toCupSide(random()), toCupSide(random())];

  return {
    cupSides,
    result: evaluateCupResult(cupSides),
  };
}

export function isWishReady(wishText: string): boolean {
  return wishText.trim().length > 0;
}

export function getResultMessage(result: CupResult): ResultMessage {
  const messages: Record<CupResult, ResultMessage> = {
    sheng: {
      title: '圣杯',
      line: '一俯一仰，所问得允。',
      guidance: '愿望已有回应，可以安静向前。',
    },
    xiao: {
      title: '笑杯',
      line: '两杯皆仰，心意尚未定。',
      guidance: '此问未明，可换一个更清楚的说法再问。',
    },
    yin: {
      title: '阴杯',
      line: '两杯皆俯，此刻不宜。',
      guidance: '暂缓所求，待心境与时机再齐。',
    },
  };

  return messages[result];
}

export function describeCupSide(side: CupSide): string {
  return side === 'up' ? '仰' : '俯';
}

function toCupSide(value: number): CupSide {
  return value < 0.5 ? 'up' : 'down';
}
