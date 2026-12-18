"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

export type SoundName =
  | "campaignEntry"
  | "chestOpen"
  | "click"
  | "coin"
  | "clearBoard"
  | "diamond"
  | "energy"
  | "energyRefill"
  | "fail"
  | "gameStart"
  | "levelUp"
  | "result"
  | "secureReward"
  | "success"
  | "tileReveal"
  | "warning"
  | "xp";

type SoundContextValue = {
  enabled: boolean;
  playSound: (sound: SoundName) => void;
  setEnabled: (enabled: boolean) => void;
  setVolume: (volume: number) => void;
  toggleSound: () => void;
  volume: number;
};

const STORAGE_KEY = "reward-arena-sound";
const defaultSoundContext: SoundContextValue = {
  enabled: true,
  playSound: () => undefined,
  setEnabled: () => undefined,
  setVolume: () => undefined,
  toggleSound: () => undefined,
  volume: 0.55,
};

const SoundContext = createContext<SoundContextValue>(defaultSoundContext);

type StoredSoundSettings = {
  enabled: boolean;
  volume: number;
};

type ToneStep = {
  duration: number;
  frequency: number;
  gain?: number;
  offset?: number;
  type?: OscillatorType;
};

const tonePatterns: Record<SoundName, ToneStep[]> = {
  campaignEntry: [
    { duration: 0.1, frequency: 440, gain: 0.1, type: "sine" },
    { duration: 0.14, frequency: 660, gain: 0.12, offset: 0.08, type: "sine" },
  ],
  chestOpen: [
    { duration: 0.08, frequency: 260, gain: 0.12, type: "triangle" },
    { duration: 0.1, frequency: 520, gain: 0.12, offset: 0.07, type: "triangle" },
    { duration: 0.16, frequency: 780, gain: 0.1, offset: 0.14, type: "sine" },
  ],
  click: [{ duration: 0.035, frequency: 340, gain: 0.07, type: "sine" }],
  coin: [
    { duration: 0.07, frequency: 880, gain: 0.1, type: "sine" },
    { duration: 0.1, frequency: 1_180, gain: 0.08, offset: 0.05, type: "sine" },
  ],
  clearBoard: [
    { duration: 0.08, frequency: 420, gain: 0.09, type: "triangle" },
    { duration: 0.12, frequency: 640, gain: 0.1, offset: 0.07, type: "sine" },
    { duration: 0.18, frequency: 960, gain: 0.1, offset: 0.16, type: "sine" },
    { duration: 0.22, frequency: 1_220, gain: 0.08, offset: 0.28, type: "sine" },
  ],
  diamond: [
    { duration: 0.06, frequency: 760, gain: 0.08, type: "sine" },
    { duration: 0.1, frequency: 1_020, gain: 0.08, offset: 0.05, type: "triangle" },
  ],
  energy: [
    { duration: 0.08, frequency: 180, gain: 0.1, type: "sawtooth" },
    { duration: 0.1, frequency: 120, gain: 0.07, offset: 0.05, type: "triangle" },
  ],
  energyRefill: [
    { duration: 0.12, frequency: 320, gain: 0.09, type: "sine" },
    { duration: 0.14, frequency: 480, gain: 0.1, offset: 0.08, type: "sine" },
    { duration: 0.18, frequency: 720, gain: 0.09, offset: 0.16, type: "sine" },
  ],
  fail: [
    { duration: 0.14, frequency: 220, gain: 0.1, type: "square" },
    { duration: 0.2, frequency: 130, gain: 0.08, offset: 0.1, type: "square" },
  ],
  gameStart: [
    { duration: 0.08, frequency: 260, gain: 0.09, type: "triangle" },
    { duration: 0.1, frequency: 390, gain: 0.1, offset: 0.06, type: "triangle" },
    { duration: 0.12, frequency: 620, gain: 0.1, offset: 0.12, type: "sine" },
  ],
  levelUp: [
    { duration: 0.1, frequency: 440, gain: 0.1, type: "sine" },
    { duration: 0.1, frequency: 660, gain: 0.1, offset: 0.09, type: "sine" },
    { duration: 0.2, frequency: 880, gain: 0.1, offset: 0.18, type: "sine" },
  ],
  result: [
    { duration: 0.08, frequency: 360, gain: 0.08, type: "triangle" },
    { duration: 0.16, frequency: 540, gain: 0.1, offset: 0.07, type: "sine" },
  ],
  secureReward: [
    { duration: 0.08, frequency: 300, gain: 0.08, type: "triangle" },
    { duration: 0.1, frequency: 450, gain: 0.09, offset: 0.07, type: "triangle" },
    { duration: 0.16, frequency: 680, gain: 0.09, offset: 0.15, type: "sine" },
  ],
  success: [
    { duration: 0.09, frequency: 520, gain: 0.1, type: "sine" },
    { duration: 0.16, frequency: 780, gain: 0.1, offset: 0.08, type: "sine" },
  ],
  tileReveal: [{ duration: 0.06, frequency: 460, gain: 0.07, type: "triangle" }],
  warning: [
    { duration: 0.09, frequency: 190, gain: 0.1, type: "square" },
    { duration: 0.09, frequency: 190, gain: 0.08, offset: 0.13, type: "square" },
  ],
  xp: [
    { duration: 0.08, frequency: 620, gain: 0.08, type: "triangle" },
    { duration: 0.12, frequency: 760, gain: 0.08, offset: 0.06, type: "triangle" },
  ],
};

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const [volume, setVolumeState] = useState(0.55);
  const [hydrated, setHydrated] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const failedFilesRef = useRef(new Set<SoundName>());
  const fileAudioRef = useRef(new Map<SoundName, HTMLAudioElement>());

  const unlockAudio = useCallback(async () => {
    try {
      const context = getAudioContext(audioContextRef);

      if (context?.state === "suspended") {
        await context.resume();
      }
    } catch {
      // Browsers can deny audio access. Sound is enhancement only.
    }
  }, []);

  useEffect(() => {
    let nextEnabled = true;
    let nextVolume = 0.55;

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);

      if (stored) {
        const settings = JSON.parse(stored) as Partial<StoredSoundSettings>;

        if (typeof settings.enabled === "boolean") {
          nextEnabled = settings.enabled;
        }

        if (typeof settings.volume === "number") {
          nextVolume = clampVolume(settings.volume);
        }
      }
    } catch {
      // Storage can be blocked in private browsing or hardened environments.
    }

    const timer = window.setTimeout(() => {
      setEnabled(nextEnabled);
      setVolumeState(nextVolume);
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled, volume }));
    } catch {
      // Preferences remain available for the current session.
    }
  }, [enabled, hydrated, volume]);

  useEffect(() => {
    const unlock = () => {
      void unlockAudio();
    };

    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [unlockAudio]);

  const playSound = useCallback(
    (sound: SoundName) => {
      if (!enabled || volume <= 0) {
        return;
      }

      void unlockAudio().then(() => {
        const fileUrl = getSoundFileUrl(sound);

        if (fileUrl && !failedFilesRef.current.has(sound)) {
          const audio = getFileAudio(fileAudioRef.current, sound, fileUrl);
          audio.volume = volume;
          audio.currentTime = 0;

          void audio.play().catch(() => {
            failedFilesRef.current.add(sound);
            playSynthesizedSound(audioContextRef, sound, volume);
          });
          return;
        }

        playSynthesizedSound(audioContextRef, sound, volume);
      });
    },
    [enabled, unlockAudio, volume],
  );

  const setVolume = useCallback((nextVolume: number) => {
    const safeVolume = clampVolume(nextVolume);
    setVolumeState(safeVolume);

    if (safeVolume > 0) {
      setEnabled(true);
    }
  }, []);

  const toggleSound = useCallback(() => {
    setEnabled((current) => !current);
  }, []);

  const value = useMemo(
    () => ({ enabled, playSound, setEnabled, setVolume, toggleSound, volume }),
    [enabled, playSound, setVolume, toggleSound, volume],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound() {
  return useContext(SoundContext);
}

function clampVolume(volume: number) {
  return Math.round(Math.max(0, Math.min(1, volume)) * 100) / 100;
}

function getAudioContext(ref: MutableRefObject<AudioContext | null>) {
  if (ref.current) {
    return ref.current;
  }

  const AudioContextConstructor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioContextConstructor) {
    return null;
  }

  ref.current = new AudioContextConstructor();
  return ref.current;
}

function getSoundFileUrl(sound: SoundName) {
  const baseUrl = process.env.NEXT_PUBLIC_SOUND_BASE_URL?.replace(/\/$/, "");

  return baseUrl ? `${baseUrl}/${sound}.mp3` : null;
}

function getFileAudio(cache: Map<SoundName, HTMLAudioElement>, sound: SoundName, url: string) {
  const cached = cache.get(sound);

  if (cached) {
    return cached;
  }

  const audio = new Audio(url);
  audio.preload = "auto";
  cache.set(sound, audio);
  return audio;
}

function playSynthesizedSound(
  contextRef: MutableRefObject<AudioContext | null>,
  sound: SoundName,
  volume: number,
) {
  try {
    const context = getAudioContext(contextRef);

    if (!context || context.state !== "running") {
      return;
    }

    const startedAt = context.currentTime;

    tonePatterns[sound].forEach((step) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = startedAt + (step.offset ?? 0);
      const end = start + step.duration;
      const peak = Math.max(0.0001, volume * (step.gain ?? 0.08));

      oscillator.frequency.setValueAtTime(step.frequency, start);
      oscillator.type = step.type ?? "sine";
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.015, step.duration / 3));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    });
  } catch {
    // Playback errors never interrupt gameplay or navigation.
  }
}
