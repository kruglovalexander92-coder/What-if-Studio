import React, { useState, useEffect, useRef } from 'react';

interface TypewriterTextProps {
  text: string;
  speed?: number;
  skipLabel?: string;
  onComplete?: () => void;
}

const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  speed = 12,
  skipLabel = 'Show full text',
  onComplete,
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [isDone, setIsDone] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (intervalRef.current) window.clearInterval(intervalRef.current);

    if (!text) {
      setDisplayedText('');
      setIsDone(true);
      onCompleteRef.current?.();
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || speed <= 0) {
      setDisplayedText(text);
      setIsDone(true);
      onCompleteRef.current?.();
      return;
    }

    setDisplayedText('');
    setIsDone(false);

    let index = 0;
    const chunkSize = text.length > 500 ? 3 : 2;

    intervalRef.current = window.setInterval(() => {
      index = Math.min(text.length, index + chunkSize);
      setDisplayedText(text.slice(0, index));
      if (index >= text.length) {
        if (intervalRef.current) window.clearInterval(intervalRef.current);
        intervalRef.current = null;
        setIsDone(true);
        onCompleteRef.current?.();
      }
    }, speed);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [text, speed]);

  const handleCompleteNow = () => {
    if (isDone) return;
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setDisplayedText(text);
    setIsDone(true);
    onCompleteRef.current?.();
  };

  const formatText = (content: string) => {
    const parts = content.split(/(\*\*.*?\*\*|\*[^*\n]+?\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={index} className="text-amber-gold font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <em key={index} className="italic text-parchment/90">
            {part.slice(1, -1)}
          </em>
        );
      }
      return part;
    });
  };

  return (
    <div className="relative">
      <div
        onClick={handleCompleteNow}
        className={`prose-custom font-serif text-[17px] text-parchment leading-[1.8] whitespace-pre-line max-w-[68ch] ${
          !isDone ? 'cursor-pointer' : ''
        }`}
      >
        {formatText(displayedText)}
      </div>
      {!isDone && (
        <button
          type="button"
          onClick={handleCompleteNow}
          className="mt-3 text-xs font-medium text-parchment-muted hover:text-amber-gold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold rounded px-1"
        >
          {skipLabel}
        </button>
      )}
    </div>
  );
};

export default TypewriterText;