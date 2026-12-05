import React from 'react';
import { Zap } from 'lucide-react';

interface SpeedometerProps {
    speed: number;
    mtChargeRatio: number;
    mtTier: number;
    boosting: boolean;
    driftDir: number;
}

export const Speedometer: React.FC<SpeedometerProps> = ({
    speed,
    mtChargeRatio,
    mtTier,
    boosting,
    driftDir
}) => {
    // Engine speed is in internal units; approx 1.6 gives a nice 0..140 km/h display
    const kmh = Math.max(0, Math.round(speed * 1.55));
    const maxKmh = 140;
    const pct = Math.min(100, Math.round((kmh / maxKmh) * 100));

    // Colors based on boost/mt
    let chargeColor = 'bg-white/20';
    if (mtTier === 2) {
        chargeColor = 'bg-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.9)] animate-pulse';
    } else if (mtTier === 1) {
        chargeColor = 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]';
    } else if (mtChargeRatio > 0) {
        chargeColor = 'bg-amber-400';
    }

    return (
        <div className="relative flex flex-col items-end gap-1 select-none pointer-events-none">
            {/* Boost Badge */}
            {boosting && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-black tracking-wider uppercase shadow-[0_0_16px_rgba(249,115,22,0.8)] animate-bounce">
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    BOOSTING!
                </div>
            )}

            {/* Main Speed Card */}
            <div className="bg-black/70 backdrop-blur-md border border-white/10 rounded-2xl px-5 py-3 shadow-2xl flex flex-col items-end min-w-[150px]">
                <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-4xl md:text-5xl font-black italic tracking-tighter text-white tabular-nums drop-shadow-md">
                        {kmh}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-white/50">km/h</span>
                </div>

                {/* Speed gauge bar */}
                <div className="w-full h-2 bg-white/10 rounded-full mt-2 overflow-hidden">
                    <div
                        className={`h-full transition-all duration-75 rounded-full ${
                            boosting ? 'bg-gradient-to-r from-orange-500 to-yellow-400' : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                    />
                </div>

                {/* Mini-turbo charge bar */}
                <div className="w-full flex items-center justify-between mt-2 pt-2 border-t border-white/5 text-[10px] font-semibold text-white/60">
                    <span>MT DRIFT</span>
                    <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                            className={`h-full transition-all duration-75 ${chargeColor}`}
                            style={{ width: `${Math.min(100, Math.round(mtChargeRatio * 100))}%` }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
