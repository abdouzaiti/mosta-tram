import { useEffect, useState } from 'react';
import { areGameAssetsReady, preloadAllGameAssets } from '../game/AssetPreloader';
import splashImage from '../assets/images/mosta_rush_splash_1796936470953.jpg';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [assetsLoaded, setAssetsLoaded] = useState(() => areGameAssetsReady());
  const [isFadingOut, setIsFadingOut] = useState(false);

  // Preload game assets in parallel
  useEffect(() => {
    let active = true;
    preloadAllGameAssets()
      .then(() => {
        if (active) setAssetsLoaded(true);
      })
      .catch(() => {
        if (active) setAssetsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Smooth simulated progress from 0% to 100%
  // Ensures cinematic pacing (~2.0 seconds) so user enjoys the artwork
  useEffect(() => {
    let animFrame: number;
    let startTime: number | null = null;
    const duration = 2100; // ms

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const rawPct = Math.min(100, (elapsed / duration) * 100);

      // If assets are still downloading, ease and hold at 92% until ready
      const cappedPct = assetsLoaded ? rawPct : Math.min(92, rawPct);
      setProgress(cappedPct);

      if (cappedPct >= 100) {
        // Complete! Trigger smooth exit fade
        setIsFadingOut(true);
        const exitTimer = setTimeout(() => {
          onComplete();
        }, 320);
        return () => clearTimeout(exitTimer);
      }

      animFrame = requestAnimationFrame(step);
    };

    animFrame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animFrame);
  }, [assetsLoaded, onComplete]);

  const displayProgress = Math.min(100, Math.floor(progress));

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#070e17] select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Starting Game Intro"
    >
      {/* High-quality cinematic key visual backdrop */}
      <div className="absolute inset-0 overflow-hidden">
        <img
          src={splashImage}
          alt="Mosta Rush - Abdou, Tramway Citadis & Mostaganem Corniche"
          className="w-full h-full object-cover object-center transform scale-105 transition-transform duration-3000 ease-out"
        />
        {/* Cinematic Vignette and readability gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#060c14] via-[#060c14]/40 to-[#060c14]/75 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(6,12,20,0.65)_100%)] pointer-events-none" />
      </div>

      {/* Intro Overlay Content */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between p-6 sm:p-10 safe-top safe-bottom">
        {/* Top Header Badge */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2 bg-black/45 backdrop-blur-md border border-white/15 px-3.5 py-1.5 rounded-full shadow-lg">
            <span className="text-sm">🇩🇿</span>
            <span className="text-[11px] sm:text-xs font-bold tracking-widest text-sky-300 uppercase">
              Mostaganem · Corniche & Tram
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-300/80 bg-black/35 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full">
            <span>Citadis 402</span>
            <span>•</span>
            <span>Sablettes</span>
            <span>•</span>
            <span>Salamandre</span>
          </div>
        </header>

        {/* Center Title Logo */}
        <div className="flex flex-col items-center text-center my-auto px-4">
          <div className="inline-block relative">
            <p className="text-xs sm:text-sm font-extrabold tracking-[0.25em] text-sky-400 uppercase drop-shadow mb-1">
              3D Endless Runner
            </p>
            <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black italic tracking-tighter text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] leading-none">
              MOSTA <span className="text-sky-400 drop-shadow-[0_0_20px_rgba(56,189,248,0.7)]">RUSH</span>
            </h1>
            <p className="mt-3 text-xs sm:text-base text-slate-200/90 font-medium max-w-md drop-shadow">
              L'aventure urbaine le long de la Méditerranée et des rails du tramway
            </p>
          </div>
        </div>

        {/* Bottom Section: Requested "Téléchargement des données..." progress bar */}
        <div className="w-full max-w-lg mx-auto flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-slate-200 drop-shadow">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-sky-400 animate-ping" />
              <span className="text-white tracking-wide">
                Téléchargement des données...
              </span>
            </div>
            <span className="font-mono-num text-sky-400 font-bold">
              {displayProgress}%
            </span>
          </div>

          {/* Progress bar container */}
          <div className="relative w-full h-3 sm:h-3.5 bg-black/60 backdrop-blur-md rounded-full overflow-hidden p-0.5 border border-white/20 shadow-[0_0_15px_rgba(0,0,0,0.6)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-400 to-emerald-400 transition-all duration-100 ease-out shadow-[0_0_12px_rgba(56,189,248,0.8)]"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400/80 px-1">
            <span>Préparation du monde 3D & textures HD</span>
            {displayProgress > 80 && (
              <span className="text-sky-300/90 animate-pulse font-medium">
                Prêt pour le départ...
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
