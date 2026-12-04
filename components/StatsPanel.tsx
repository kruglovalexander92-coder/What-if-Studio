import React from 'react';
import { PlayerStats, WorldState, InventoryItem } from '../types';
import { Coins, MapPin, Backpack, Heart, Info, TrendingUp, Shield } from 'lucide-react';

export interface StatsLabels {
  characterSheet: string;
  progress: string;
  chaos: string;
  fate: string;
  money: string;
  health: string;
  reputation: string;
  location: string;
  inventory: string;
  empty: string;
  use: string;
  healthStates: {
    critical: string;
    wounded: string;
    steady: string;
  };
}

interface StatsPanelProps {
  stats: PlayerStats;
  world: WorldState;
  labels: StatsLabels;
  onUseItem: (item: InventoryItem) => void;
  onOpenMap: () => void;
}

const Meter: React.FC<{
  label: string;
  value: number;
  barClass: string;
  statusText?: string;
  icon?: React.ReactNode;
}> = ({ label, value, barClass, statusText, icon }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="mb-3.5">
      <div className="flex justify-between text-xs mb-1.5 text-parchment-muted font-medium items-center gap-2">
        <div className="flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
          {statusText && (
            <span className="text-[11px] text-parchment/70">· {statusText}</span>
          )}
        </div>
        <span className="font-mono tabular-nums text-parchment">{clamped}%</span>
      </div>
      <div className="h-1.5 bg-obsidian rounded-full overflow-hidden border border-ink-border">
        <div
          className={`h-full transition-all duration-500 ${barClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

const StatsPanel: React.FC<StatsPanelProps> = ({
  stats,
  world,
  labels,
  onUseItem,
  onOpenMap,
}) => {
  const healthStatus =
    stats.health <= 25
      ? labels.healthStates.critical
      : stats.health <= 60
      ? labels.healthStates.wounded
      : labels.healthStates.steady;

  return (
    <div className="bg-ink-elevated border border-ink-border rounded-xl p-4">
      <h3 className="text-amber-gold font-display font-semibold text-sm mb-4 border-b border-ink-border pb-2.5 tracking-wide flex items-center gap-2">
        <TrendingUp size={15} />
        <span>{labels.characterSheet}</span>
      </h3>

      <Meter
        label={labels.health}
        value={stats.health}
        barClass={stats.health <= 25 ? 'bg-garnet' : 'bg-emerald-500'}
        statusText={healthStatus}
        icon={<Heart size={12} className="text-garnet" />}
      />
      <Meter label={labels.progress} value={stats.progress} barClass="bg-amber-gold" />
      <Meter label={labels.chaos} value={stats.chaos} barClass="bg-rose-500" />
      <Meter label={labels.fate} value={stats.fate} barClass="bg-sky-400" />

      <div className="space-y-1.5 mt-4 pt-3 border-t border-ink-border text-sm">
        <div className="flex justify-between items-center py-1.5">
          <div className="flex items-center gap-2 text-parchment-muted">
            <Shield size={14} />
            <span>{labels.reputation}</span>
          </div>
          <span className="font-mono tabular-nums text-parchment">
            {stats.reputation > 0 ? `+${stats.reputation}` : stats.reputation}
          </span>
        </div>

        <div className="flex justify-between items-center py-1.5 border-t border-ink-border/60">
          <div className="flex items-center gap-2 text-parchment-muted truncate">
            <Coins size={14} className="shrink-0" />
            <span className="truncate">{stats.currencyName || labels.money}</span>
          </div>
          <span className="font-mono tabular-nums text-parchment">{stats.money}</span>
        </div>

        <button
          type="button"
          onClick={onOpenMap}
          className="w-full min-h-[40px] flex justify-between items-center py-1.5 px-2 -mx-2 rounded-lg hover:bg-ink-surface hover:text-amber-gold transition-colors text-left group border-t border-ink-border/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
        >
          <div className="flex items-center gap-2 text-parchment-muted group-hover:text-amber-gold shrink-0">
            <MapPin size={14} />
            <span>{labels.location}</span>
          </div>
          <span className="font-mono text-xs text-parchment truncate max-w-[140px]">
            {world.currentLocation}
          </span>
        </button>
      </div>

      <div className="mt-5 pt-3 border-t border-ink-border">
        <h4 className="flex items-center gap-2 text-amber-gold font-display text-xs font-semibold mb-3 tracking-wide">
          <Backpack size={14} />
          <span>{labels.inventory}</span>
          <span className="ml-auto font-mono tabular-nums text-parchment-muted">
            {world.inventory.length}
          </span>
        </h4>
        <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
          {world.inventory.length === 0 ? (
            <p className="text-xs text-parchment-muted italic">{labels.empty}</p>
          ) : (
            world.inventory.map((item) => {
              const usable =
                item.type === 'food' ||
                item.type === 'medicine' ||
                item.type === 'gear' ||
                item.type === 'utility';
              return (
                <div
                  key={item.id}
                  className="flex flex-col p-2.5 bg-ink-surface border border-ink-border rounded-lg hover:border-amber-gold/50 transition-colors"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-semibold text-parchment truncate">
                      {item.name}
                      {item.quantity > 1 && (
                        <span className="ml-1 font-mono tabular-nums text-parchment-muted">
                          ×{item.quantity}
                        </span>
                      )}
                    </span>
                    {usable && (
                      <button
                        type="button"
                        onClick={() => onUseItem(item)}
                        className="text-xs bg-amber-gold text-obsidian px-2.5 py-1 rounded-md hover:bg-amber-gold/90 font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold"
                      >
                        {labels.use}
                      </button>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-parchment-muted flex items-start gap-1.5">
                    <Info size={12} className="shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{item.description}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default StatsPanel;
