import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

interface VoicePlayerProps {
  src: string;
  durationSec?: number;
  waveform?: number[];
}

export function VoicePlayer({ src, durationSec = 0, waveform }: VoicePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      setCurrentTime(Math.floor(audio.currentTime));
      if (audio.duration && Number.isFinite(audio.duration)) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    const onEnded = () => {
      setPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play();
      setPlaying(true);
    }
  };

  const bars =
    waveform && waveform.length > 0
      ? waveform
      : [30, 55, 40, 75, 60, 45, 80, 65, 50, 70, 40, 55, 65, 45, 35, 50];

  const displaySec = playing ? currentTime : durationSec;
  const mins = Math.floor(displaySec / 60);
  const secs = displaySec % 60;

  return (
    <div className="flex items-center gap-3 min-w-[210px] py-1">
      <audio ref={audioRef} src={src} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
        className="w-9 h-9 rounded-full bg-[#0D9488] text-white flex items-center justify-center shrink-0 cursor-pointer"
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <div className="flex-1 flex items-center gap-0.5 h-7">
        {bars.map((val, idx) => {
          const barPct = ((idx + 1) / bars.length) * 100;
          const active = barPct <= progress;
          return (
            <span
              key={idx}
              style={{ height: `${Math.max(20, Math.min(100, val))}%` }}
              className={`flex-1 rounded-full transition-colors ${
                active ? 'bg-[#14B8A6]' : 'bg-[#94A3B8]/40'
              }`}
            />
          );
        })}
      </div>

      <span className="font-mono text-[11px] tabular-nums opacity-85 shrink-0">
        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </span>
    </div>
  );
}
