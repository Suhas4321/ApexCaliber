import React, { useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import {
  STAGES,
  buildLifecycleEventProps,
  getLifecycleLayoutClass,
  getStageMeta,
  isValidLifecycleStage,
  loadLifecyclePrediction,
  resolveStageKey,
  saveLifecyclePrediction,
  type LifecycleStageId,
} from './lifecycle';

export interface LifecycleStripProps {
  lessonId: string;
  stage?: string | null;
  note?: string | null;
  question?: string | null;
  onPredicted?: (props: { lesson_id: string; guess: LifecycleStageId; correct: boolean }) => void;
}

export const LifecycleStrip: React.FC<LifecycleStripProps> = (props) => {
  return <LifecycleStripBody key={props.lessonId} {...props} />;
};

const LifecycleStripBody: React.FC<LifecycleStripProps> = ({
  lessonId,
  stage,
  note,
  question,
  onPredicted,
}) => {
  const validStage = isValidLifecycleStage(stage) ? stage : null;
  const [guess, setGuess] = useState<LifecycleStageId | null>(() => {
    const saved = loadLifecyclePrediction(lessonId);
    return saved?.guess ?? null;
  });
  const [revealed, setRevealed] = useState<boolean>(() => {
    const saved = loadLifecyclePrediction(lessonId);
    return saved?.revealed ?? false;
  });
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    if (stage && !isValidLifecycleStage(stage)) {
      console.warn(`[LifecycleStrip] Unknown lifecycle stage "${stage}" for lesson "${lessonId}"`);
    }
  }, [lessonId, stage]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!validStage) {
    return null;
  }

  const trueMeta = getStageMeta(validStage);
  const guessMeta = guess ? getStageMeta(guess) : null;
  const layoutClass = getLifecycleLayoutClass(isMobile ? 375 : 1024);

  const handleReveal = () => {
    if (!guess || revealed) return;
    setRevealed(true);
    saveLifecyclePrediction(lessonId, guess);
    onPredicted?.(buildLifecycleEventProps(lessonId, guess, validStage));
  };

  const handleGroupKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (revealed) return;
    const nextStage = resolveStageKey(e.key, guess);
    if (nextStage) {
      e.preventDefault();
      setGuess(nextStage);
      return;
    }
    if (e.key === 'Enter' && guess) {
      e.preventDefault();
      handleReveal();
    }
  };

  return (
    <section
      className="lc-card"
      aria-labelledby="lc-strip-heading"
    >
      <div className="lc-head">
        {!revealed ? (
          <>
            <h2 id="lc-strip-heading" className="lc-title">
              Which stage does this live in?
            </h2>
            {question ? <p className="lc-question">{question}</p> : null}
          </>
        ) : (
          <>
            <h2 id="lc-strip-heading" className="lc-title">
              {guess === validStage
                ? `Right — this lives in ${trueMeta.label}.`
                : `This lives in ${trueMeta.label}.`}
            </h2>
            {guessMeta && guessMeta.id !== validStage ? (
              <p className="lc-question">
                You guessed {guessMeta.label}.
              </p>
            ) : null}
          </>
        )}
      </div>

      {!revealed ? (
        <div
          role="radiogroup"
          aria-label="FastAPI request lifecycle stages"
          className={`lc-strip ${layoutClass}`}
          onKeyDown={handleGroupKeyDown}
        >
          {STAGES.map((item) => {
            const isSelected = guess === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-stage-id={item.id}
                onClick={() => setGuess(item.id)}
                className={`lc-stage lc-stage-btn${isSelected ? ' is-selected' : ''}`}
              >
                <span className="lc-stage-num">{item.index}</span>
                <span className="lc-stage-name">{item.label}</span>
                <span className="lc-stage-job">{item.job}</span>
                <span className="lc-stage-ex">{item.examples.join(' · ')}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          role="list"
          aria-label="FastAPI request lifecycle stages"
          className={`lc-strip ${layoutClass}`}
        >
          {STAGES.map((item) => {
            const isAnswer = item.id === validStage;
            const isWrongGuess = guess === item.id && guess !== validStage;
            return (
              <div
                key={item.id}
                role="listitem"
                aria-current={isAnswer ? 'step' : undefined}
                data-stage-id={item.id}
                className={`lc-stage${isAnswer ? ' is-answer' : ''}${isWrongGuess ? ' is-wrong-guess' : ''}`}
              >
                <span className="lc-stage-num">{item.index}</span>
                <span className="lc-stage-name">{item.label}</span>
                <span className="lc-stage-job">{item.job}</span>
                <span className="lc-stage-ex">{item.examples.join(' · ')}</span>
                {isAnswer ? (
                  <span className="lc-stage-badge is-answer">
                    {guess === validStage ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <MapPin size={13} aria-hidden="true" />
                    )}
                    <span>You are here</span>
                  </span>
                ) : null}
                {isWrongGuess ? (
                  <span className="lc-stage-badge is-guess">Your guess</span>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {!revealed ? (
        <div className="lc-actions">
          <button
            type="button"
            className="lc-reveal-btn"
            disabled={!guess}
            onClick={handleReveal}
          >
            Reveal the answer
          </button>
          <span className="lc-hint">
            Guess first (keys 1–8 or click). You can change your guess until you reveal.
          </span>
        </div>
      ) : note ? (
        <p className="lc-note">{note}</p>
      ) : null}
    </section>
  );
};
