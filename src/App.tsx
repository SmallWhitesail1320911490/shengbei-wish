import { Camera, Hand, History, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import ShengbeiScene, { detectWebglSupport } from './components/ShengbeiScene';
import { addWishRecord, clearWishHistory, readWishHistory } from './domain/history';
import { createThrow, describeCupSide, getResultMessage, isWishReady } from './domain/shengbei';
import { THROW_SETTLE_MS } from './domain/throwMotion';
import type { CupPair, CupResult, GesturePhase, InputMode, WishRecord } from './domain/types';
import { detectCameraSupport, useGestureRecognizer } from './hooks/useGestureRecognizer';
import './styles.css';

const WISH_EXAMPLES = [
  '这件事现在适合推进吗？',
  '我与对方的关系该如何安放？',
  '这个选择是否合乎时机？',
  '眼前的困难该从哪里突破？',
];

export const REVEAL_DELAY_MS = THROW_SETTLE_MS + 260;

type AppProps = {
  cameraSupported?: boolean;
  webglSupported?: boolean;
};

export default function App({
  cameraSupported,
  webglSupported,
}: AppProps = {}) {
  const supportsCamera = cameraSupported ?? detectCameraSupport();
  const supportsWebgl = webglSupported ?? detectWebglSupport();
  const [wishText, setWishText] = useState('');
  const [phase, setPhase] = useState<GesturePhase>('idle');
  const [cupSides, setCupSides] = useState<CupPair | null>(null);
  const [result, setResult] = useState<CupResult | null>(null);
  const [history, setHistory] = useState<WishRecord[]>([]);
  const [lastSavedRecordId, setLastSavedRecordId] = useState<string | null>(null);

  const ready = isWishReady(wishText);
  const resultMessage = result ? getResultMessage(result) : null;
  const canThrow = ready && phase !== 'throwing' && phase !== 'revealed';
  const showInterpretation = phase === 'revealed' && Boolean(result && cupSides && resultMessage);

  useEffect(() => {
    setHistory(readWishHistory());
  }, []);

  function castThrow(source: InputMode) {
    if (!canThrow) {
      return;
    }

    const outcome = createThrow();
    setCupSides(outcome.cupSides);
    setResult(outcome.result);
    setPhase('throwing');
    setLastSavedRecordId(null);

    window.setTimeout(() => {
      setPhase('revealed');
      const record = addWishRecord({
        wishText: wishText.trim(),
        result: outcome.result,
        cupSides: outcome.cupSides,
        inputMode: source,
        createdAt: new Date().toISOString(),
      });
      setLastSavedRecordId(record.id);
      setHistory(readWishHistory());
    }, REVEAL_DELAY_MS);
  }

  const gestures = useGestureRecognizer({
    enabled: supportsCamera,
    active: ready && phase !== 'throwing' && phase !== 'revealed',
    onPhaseChange: (nextPhase) => {
      if (phase !== 'throwing' && phase !== 'revealed') {
        setPhase(nextPhase);
      }
    },
    onThrow: () => castThrow('gesture'),
  });

  const phaseLabel = useMemo(() => {
    if (phase === 'charging') return '握拳蓄势中';
    if (phase === 'armed') return '松开投掷';
    if (phase === 'throwing') return '圣杯滚动中';
    if (phase === 'revealed') return resultMessage?.title ?? '已示结果';
    return ready ? '等待手势' : '写下所问';
  }, [phase, ready, resultMessage]);

  function resetRitual() {
    setPhase('idle');
    setCupSides(null);
    setResult(null);
    setLastSavedRecordId(null);
  }

  function clearHistory() {
    clearWishHistory();
    setHistory([]);
  }

  function useExample(example: string) {
    setWishText(example);
    resetRitual();
  }

  if (showInterpretation && result && cupSides && resultMessage) {
    const reading = getReadingDetails(result);

    return (
      <main className={`interpretation-screen result-${result}`} aria-label="结果解读页">
        <section className="interpretation-hero">
          <div className="result-copy">
            <p className="eyebrow-line">圣杯已落</p>
            <h1>结果解读</h1>
            <div className="result-seal">{resultMessage.title}</div>
            <p className="result-line">{resultMessage.line}</p>
            <p className="result-guidance">{resultMessage.guidance}</p>
          </div>

          <div className="result-scene" aria-label="结果圣杯画面">
            <ShengbeiScene cupSides={cupSides} result={result} phase="revealed" webglSupported={supportsWebgl} />
          </div>
        </section>

        <section className="interpretation-body">
          <div className="wish-reading" aria-label="结果中的愿望">
            <span>所问</span>
            <p>{wishText.trim()}</p>
          </div>

          <div className="cup-reading" aria-label="圣杯面向">
            <span>{describeCupSide(cupSides[0])}</span>
            <span>{describeCupSide(cupSides[1])}</span>
          </div>

          <div className="reading-lines">
            {reading.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>

          <div className="result-actions">
            <button type="button" className="primary-action" onClick={resetRitual}>
              <RotateCcw size={18} />
              <span>再次问愿</span>
            </button>
            {lastSavedRecordId ? <span className="saved-note">已存入本地记录</span> : null}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="ritual-shell" aria-label="全屏圣杯仪式">
      <section className="ritual-stage">
        <div className="ritual-visual" aria-hidden="true">
          <ShengbeiScene cupSides={cupSides} result={result} phase={phase} webglSupported={supportsWebgl} />
        </div>
        <div className="ritual-shade" />

        <header className="ritual-topbar">
          <button
            type="button"
            className="topbar-link"
            onClick={() => document.getElementById('history-panel')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <History size={16} />
            <span>历史</span>
          </button>
          <div className="brand-ribbon" aria-label="圣杯问愿">
            <span />
            <b>圣杯问愿</b>
            <span />
          </div>
          <div className="locale-pill">CN</div>
        </header>

        <section className="wish-composer" aria-labelledby="app-title">
          <p className="eyebrow-line">古法问愿</p>
          <h1 id="app-title">圣杯问愿</h1>
          <p className="intro">在屏幕上写下所问，握拳蓄势，松开后静候圣杯滚动停稳。</p>

          <label className="sr-only" htmlFor="wish-input">
            在背景上写下愿望
          </label>
          <textarea
            id="wish-input"
            className="wish-field"
            aria-label="在背景上写下愿望"
            value={wishText}
            maxLength={120}
            onChange={(event) => {
              setWishText(event.target.value);
              if (phase === 'revealed') resetRitual();
            }}
            placeholder={'在此写下所问...\n例：这件事现在适合推进吗？'}
            rows={4}
          />

          <div className="wish-meta">
            <span>{wishText.length}/120</span>
            <span aria-label="当前愿望">{wishText.trim() || '愿望会直接呈现在仪式背景上'}</span>
          </div>

          <div className="example-row" aria-label="愿望示例">
            {WISH_EXAMPLES.map((example) => (
              <button type="button" key={example} className="example-chip" onClick={() => useExample(example)}>
                {example}
              </button>
            ))}
          </div>
        </section>

        <div className="ritual-controls">
          <div className="sensor-row">
            <div className="phase-pill" aria-live="polite">
              {phaseLabel}
            </div>
            {supportsCamera ? (
              <div className="sensor-status">
                <Camera size={16} />
                <span>{gestures.status}</span>
              </div>
            ) : (
              <p className="inline-note">摄像头未就绪，可直接手动投掷。</p>
            )}
            {supportsCamera ? (
              <video ref={gestures.videoRef} className="gesture-video-feed" muted playsInline aria-hidden="true" />
            ) : null}
          </div>

          <button type="button" className="cast-button" onClick={() => castThrow('manual')} disabled={!canThrow}>
            <Hand size={18} />
            <span>{phase === 'throwing' ? '圣杯滚动中' : '开始掷圣杯'}</span>
          </button>

          {!supportsWebgl ? (
            <p className="inline-note">当前以简化画面呈现，投掷逻辑不受影响。</p>
          ) : null}
        </div>
      </section>

      <section className="history-dock" id="history-panel">
        <div className="history-heading">
          <div className="section-title">
            <Sparkles size={17} />
            <h2>本地记录</h2>
          </div>
          <button type="button" className="icon-button" onClick={clearHistory} aria-label="清空历史">
            <Trash2 size={16} />
          </button>
        </div>
        {history.length === 0 ? (
          <p className="inline-note">记录只保存在此浏览器中。</p>
        ) : (
          <ol className="history-list">
            {history.slice(0, 4).map((record) => {
              const message = getResultMessage(record.result);
              return (
                <li key={record.id}>
                  <span>{message.title}</span>
                  <p>{record.wishText}</p>
                  <time dateTime={record.createdAt}>{formatTime(record.createdAt)}</time>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </main>
  );
}

function getReadingDetails(result: CupResult): string[] {
  const details: Record<CupResult, string[]> = {
    sheng: [
      '一俯一仰，象征所问已有通路。',
      '若此事关乎行动，可先做最小一步，让现实给出下一层回应。',
      '不必急于求全，守住清楚的愿心即可。',
    ],
    xiao: [
      '两杯皆仰，像是答案还在半空中。',
      '此刻的问题可能仍有含混处，可换一种更具体的问法。',
      '先整理动机，再回来问一次，结果会更稳。',
    ],
    yin: [
      '两杯皆俯，提示此刻不宜强推。',
      '若所问急切，先暂停半步，看清阻力来自时机还是心念。',
      '退一步不是放弃，而是等风向转清。',
    ],
  };

  return details[result];
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}
