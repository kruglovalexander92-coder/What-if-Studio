import React, { useEffect } from 'react';
import { LocationNode } from '../types';
import { Map, X, MapPin, EyeOff, HelpCircle } from 'lucide-react';

interface MapModalProps {
  hierarchy: LocationNode[];
  current: string;
  labels: {
    title: string;
    empty: string;
    currentTag: string;
    close: string;
  };
  onClose: () => void;
}

const MapNode: React.FC<{
  node: LocationNode;
  depth: number;
  current: string;
  currentTag: string;
}> = ({ node, depth, current, currentTag }) => {
  const isVisited = node.status === 'visited';
  const isKnown = node.status === 'known';
  const isCurrent = node.name.trim().toLowerCase() === current.trim().toLowerCase();

  return (
    <div className="mb-2" style={{ marginLeft: `${depth * 18}px` }}>
      <div
        className={`flex items-center justify-between gap-3 p-2.5 rounded-lg border transition-colors ${
          isCurrent
            ? 'bg-amber-gold/15 border-amber-gold/50 text-parchment'
            : isVisited
            ? 'bg-ink-elevated border-ink-border text-parchment'
            : isKnown
            ? 'bg-transparent border-ink-border/50 text-parchment-muted italic'
            : 'bg-transparent border-transparent text-parchment-muted/50'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isVisited ? (
            <MapPin
              size={15}
              className={isCurrent ? 'text-amber-gold shrink-0' : 'text-parchment-muted shrink-0'}
            />
          ) : isKnown ? (
            <EyeOff size={15} className="shrink-0" />
          ) : (
            <HelpCircle size={15} className="shrink-0" />
          )}
          <span className="text-sm font-serif truncate">
            {isKnown || isVisited ? node.name : '???'}
          </span>
        </div>
        {isCurrent && (
          <span className="text-xs font-medium text-amber-gold shrink-0">
            {currentTag}
          </span>
        )}
      </div>
      {node.subLocations?.map((sub) => (
        <MapNode
          key={sub.id}
          node={sub}
          depth={depth + 1}
          current={current}
          currentTag={currentTag}
        />
      ))}
    </div>
  );
};

const MapModal: React.FC<MapModalProps> = ({ hierarchy, current, labels, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
    >
      <div
        className="bg-ink-surface border border-ink-border w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-ink-border flex justify-between items-center bg-ink-elevated">
          <h2 className="text-lg font-display font-semibold text-amber-gold flex items-center gap-2">
            <Map size={18} />
            <span>{labels.title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.close}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-parchment-muted hover:text-parchment hover:bg-ink-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {hierarchy.length === 0 ? (
            <div className="text-center py-8 text-parchment-muted text-sm">
              {labels.empty}
            </div>
          ) : (
            hierarchy.map((node) => (
              <MapNode
                key={node.id}
                node={node}
                depth={0}
                current={current}
                currentTag={labels.currentTag}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default MapModal;
