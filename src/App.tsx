// tslint:disable
/* eslint-disable */
import {
  Award,
  Crown,
  Gamepad,
  HelpCircle,
  Home,
  Menu,
  Play,
  RotateCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  SpriteActionConfig,
  SpriteAnimationState,
  SpriteRenderer,
} from './SpriteRenderer';
import {BEST_SCORE_STORAGE_KEY, getConfig, THEME} from './constants';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  GameState,
  gameAudio,
  MenuOverlay,
  prepareCanvas,
  useAssets,
  useInput,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

// Driving acid-synth arcade track matching the glowing monster cavern
const BACKGROUND_MUSIC_URL =
  'https://storage.googleapis.com/assets-gen-playground/musiclibrary/acid_bass.mp3';

// Preload manifest declared outside component to prevent re-renders
const ASSETS_MANIFEST: Record<string, string> = {
  cavern_background: 'assets/images/cavern_background.png',
  obstacle_totem_top: 'assets/images/obstacle_totem_top.png',
  obstacle_totem_bottom: 'assets/images/obstacle_totem_bottom.png',
  rune_ground_tile: 'assets/images/rune_ground_tile.png',
  pip_player_avian_idle: 'assets/images/pip_player_avian_idle.png',
  pip_player_bird_fly: 'assets/images/pip_player_bird_fly.png',
};

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface TotemPair {
  id: number;
  x: number;
  gapCenterY: number;
  gapHeight: number;
  passed: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AmbientSpore {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  size: number;
  phase: number;
  color: string;
}

interface MedalInfo {
  id: 'none' | 'bronze' | 'silver' | 'gold' | 'crown';
  label: string;
  color: string;
  minScore: number;
}

function getMedalForScore(score: number): MedalInfo {
  const crownScore = getConfig('crownMedalScore') as number;
  const goldScore = getConfig('goldMedalScore') as number;
  const silverScore = getConfig('silverMedalScore') as number;
  const bronzeScore = getConfig('bronzeMedalScore') as number;

  if (score >= crownScore) {
    return {
      id: 'crown',
      label: 'Monster Crown',
      color: THEME.colors.crown,
      minScore: crownScore,
    };
  }
  if (score >= goldScore) {
    return {
      id: 'gold',
      label: 'Gold Fang',
      color: THEME.colors.gold,
      minScore: goldScore,
    };
  }
  if (score >= silverScore) {
    return {
      id: 'silver',
      label: 'Silver Horn',
      color: THEME.colors.silver,
      minScore: silverScore,
    };
  }
  if (score >= bronzeScore) {
    return {
      id: 'bronze',
      label: 'Bronze Wing',
      color: THEME.colors.bronze,
      minScore: bronzeScore,
    };
  }
  return {
    id: 'none',
    label: 'No Medal Yet',
    color: '#94a3b8',
    minScore: 0,
  };
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

function loadSavedBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const isMobile = useIsMobile();

  // --- GLOBAL PAUSE & MENU STATE ---
  const lastCancelRef = useRef(false);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);

  const isGameMenuOpenRef = useRef(false);
  const isHowToPlayOpenRef = useRef(false);
  isGameMenuOpenRef.current = isGameMenuOpen;
  isHowToPlayOpenRef.current = isHowToPlayOpen;

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;
  const defaultMusicVolume = getConfig('defaultMusicVolume') as number;
  const defaultSfxVolume = getConfig('defaultSfxVolume') as number;

  // Initialize SFX master volume from config
  useEffect(() => {
    gameAudio.setVolume(defaultSfxVolume);
  }, [defaultSfxVolume]);

  // Inject thematic Google Fonts (Creepster + Fredoka)
  useEffect(() => {
    const linkId = 'chomp-wing-google-fonts';
    if (document.getElementById(linkId)) return;
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Creepster&family=Fredoka:wght@500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  if (!stepperRef.current) {
    const stepMs = getConfig('stepMs') as number;
    const maxSubSteps = getConfig('maxSubSteps') as number;
    stepperRef.current = createFixedStepper(stepMs, maxSubSteps);
  }

  // --- SPRITE RENDERER ---
  const playerSpriteRef = useRef<SpriteRenderer | null>(null);
  if (!playerSpriteRef.current) {
    const actionConfigs: Record<string, SpriteActionConfig> = {
      AVIAN_IDLE: {
        imageUrl: 'pip_player_avian_idle',
        totalFrames: getConfig('assetPlayerIdleTotalFrames') as number,
        frameWidth: getConfig('assetPlayerIdleFrameWidth') as number,
        frameHeight: getConfig('assetPlayerIdleFrameHeight') as number,
        fps: getConfig('assetPlayerIdleFps') as number,
        loop: true,
      },
      BIRD_FLY: {
        imageUrl: 'pip_player_bird_fly',
        totalFrames: getConfig('assetPlayerFlyTotalFrames') as number,
        frameWidth: getConfig('assetPlayerFlyFrameWidth') as number,
        frameHeight: getConfig('assetPlayerFlyFrameHeight') as number,
        fps: getConfig('assetPlayerFlyFps') as number,
        loop: true,
      },
    };
    playerSpriteRef.current = new SpriteRenderer(actionConfigs);
  }

  // --- PLAYGROUND SAVE/RESUME ---
  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = initialLevel;
  const startScore = initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const [bestScore, setBestScore] = useState<number>(() =>
    loadSavedBestScore(),
  );
  const [isNewBest, setIsNewBest] = useState(false);

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandleBackKey = gameState.status !== 'START';
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status]);

  // Trigger defeat stinger on Game Over
  useEffect(() => {
    if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  // --- HIGH-FREQUENCY SIMULATION REFS ---
  const playerRef = useRef({
    x: getConfig('playerSpawnX') as number,
    y: getConfig('playerSpawnY') as number,
    vy: 0,
    pitchDeg: 0,
  });

  const playerAnimRef = useRef<SpriteAnimationState>({
    currentAction: 'AVIAN_IDLE',
    currentFrame: 0,
    timer: 0,
  });

  const readyPhaseRef = useRef(true);
  const readyTimeRef = useRef(0);
  const dyingRef = useRef(false);
  const deathTimerRef = useRef(0);
  const gameOverAtRef = useRef(0);
  const scoreRef = useRef(startScore);
  const worldScrollXRef = useRef(0);
  const shakeTimeRef = useRef(0);
  const shakeIntensityRef = useRef(0);
  const hitFlashRef = useRef(0);
  const prevFlapInputRef = useRef(false);
  const mobileFlapQueuedRef = useRef(false);
  const nextTotemIdRef = useRef(1);
  const lastGapCenterYRef = useRef(390);
  const totemsRef = useRef<TotemPair[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const popupsRef = useRef<FloatingPopup[]>([]);
  const milestoneBannerRef = useRef<{
    text: string;
    color: string;
    ttl: number;
    maxTtl: number;
  } | null>(null);

  const sporesRef = useRef<AmbientSpore[]>(
    Array.from({length: 20}, (_, idx) => ({
      x: (idx * 73) % canvasWidth,
      y: 80 + ((idx * 137) % (canvasHeight - 240)),
      speedX: 14 + (idx % 5) * 6,
      speedY: (idx % 2 === 0 ? 1 : -1) * (4 + (idx % 3) * 3),
      size: 2 + (idx % 3) * 1.2,
      phase: idx * 0.9,
      color:
        idx % 2 === 0 ? THEME.colors.tealGlow : THEME.colors.violetRune,
    })),
  );

  // Spawn helper functions (standard JS, no hooks)
  const spawnBurst = (
    x: number,
    y: number,
    count: number,
    colors: string[],
    speedMin: number,
    speedMax: number,
    life = 0.45,
  ) => {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        alpha: 1,
        life,
        maxLife: life,
      });
    }
  };

  const spawnTotemPair = (spawnX: number) => {
    const groundHeight = getConfig('groundHeight') as number;
    const gapHeight = getConfig('totemGapHeight') as number;
    const groundTopY = canvasHeight - groundHeight + 14;
    const margin = 95;
    const minCenter = margin + gapHeight / 2;
    const maxCenter = groundTopY - margin - gapHeight / 2;

    const maxDelta = 210;
    const clampedMin = Math.max(minCenter, lastGapCenterYRef.current - maxDelta);
    const clampedMax = Math.min(maxCenter, lastGapCenterYRef.current + maxDelta);
    const gapCenterY =
      clampedMin + Math.random() * Math.max(20, clampedMax - clampedMin);

    lastGapCenterYRef.current = gapCenterY;
    totemsRef.current.push({
      id: nextTotemIdRef.current++,
      x: spawnX,
      gapCenterY,
      gapHeight,
      passed: false,
    });
  };

  // --- CENTRALIZED LIFECYCLE RESET ---
  const startRun = useCallback(
    (level: number, score: number) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;

      const spawnX = getConfig('playerSpawnX') as number;
      const spawnY = getConfig('playerSpawnY') as number;

      playerRef.current = {
        x: spawnX,
        y: spawnY,
        vy: 0,
        pitchDeg: 0,
      };
      playerAnimRef.current = {
        currentAction: 'AVIAN_IDLE',
        currentFrame: 0,
        timer: 0,
      };

      readyPhaseRef.current = true;
      readyTimeRef.current = 0;
      dyingRef.current = false;
      deathTimerRef.current = 0;
      scoreRef.current = score;
      shakeTimeRef.current = 0;
      shakeIntensityRef.current = 0;
      hitFlashRef.current = 0;
      prevFlapInputRef.current = false;
      mobileFlapQueuedRef.current = false;
      lastGapCenterYRef.current = spawnY;
      totemsRef.current = [];
      particlesRef.current = [];
      popupsRef.current = [];
      milestoneBannerRef.current = null;

      setIsNewBest(false);
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level,
        score,
      }));

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk],
  );

  const initGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      startRun(1, 0);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    startRun(1, 0);
  }, [startRun]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  // Game Over Spacebar / Up-Arrow quick restart after 400ms cooldown
  useEffect(() => {
    if (gameState.status !== 'GAME_OVER') return;
    const cooldownMs = getConfig('restartCooldownMs') as number;

    const handleRestartKey = (e: KeyboardEvent) => {
      if (isGameMenuOpenRef.current || isHowToPlayOpenRef.current) return;
      if (
        e.key === ' ' ||
        e.code === 'Space' ||
        e.key === 'ArrowUp' ||
        e.code === 'ArrowUp'
      ) {
        if (performance.now() - gameOverAtRef.current >= cooldownMs) {
          e.preventDefault();
          initGame();
        }
      }
    };

    window.addEventListener('keydown', handleRestartKey);
    return () => window.removeEventListener('keydown', handleRestartKey);
  }, [gameState.status, initGame]);

  // --- GAME MENU ACTIONS ---
  const openGameMenu = useCallback(() => {
    gameAudio.playCrispClick();
    setIsGameMenuOpen(true);
    setIsHowToPlayOpen(false);
  }, []);

  const resumeFromMenu = useCallback(() => {
    gameAudio.playCrispClick();
    setIsHowToPlayOpen(false);
    setIsGameMenuOpen(false);
    prevFlapInputRef.current = false;
    mobileFlapQueuedRef.current = false;
  }, []);

  const handleToggleSfx = useCallback(() => {
    const newMuted = gameAudio.toggleMute();
    setIsSfxMuted(newMuted);
    if (!newMuted) gameAudio.playCrispClick();
  }, []);

  const handleToggleMusic = useCallback(() => {
    gameAudio.playCrispClick();
    setIsMusicMuted((prev) => !prev);
  }, []);

  const handleTryLevelAgain = useCallback(() => {
    gameAudio.playConfirmSelect();
    setIsHowToPlayOpen(false);
    setIsGameMenuOpen(false);
    startRun(gameStateRef.current.level, levelStartScoreRef.current);
  }, [startRun]);

  const handleQuitToMenu = useCallback(() => {
    gameAudio.playCrispClick();
    setIsHowToPlayOpen(false);
    setIsGameMenuOpen(false);
    setGameState((prev) => ({
      ...prev,
      status: 'START',
    }));
  }, []);

  const handleMobileFlap = useCallback(() => {
    gameAudio.resume();
    if (
      gameStateRef.current.status === 'PLAYING' &&
      !isGameMenuOpenRef.current &&
      !isHowToPlayOpenRef.current
    ) {
      mobileFlapQueuedRef.current = true;
    }
  }, []);

  // --- CORE FIXED-STEP UPDATE ---
  const update = (deltaTime: number) => {
    const scrollSpeed = getConfig('scrollSpeed') as number;
    const frameScale = deltaTime * 60;

    // Always drift ambient cavern spores nicely even on START/PAUSED
    for (let i = 0; i < sporesRef.current.length; i++) {
      const sp = sporesRef.current[i];
      if (!sp) continue;
      sp.x -= sp.speedX * deltaTime;
      sp.y += Math.sin(readyTimeRef.current * 1.8 + sp.phase) * 14 * deltaTime;
      if (sp.x < -10) sp.x = canvasWidth + 10;
    }

    // Idle animation on START screen
    if (gameStateRef.current.status === 'START') {
      readyTimeRef.current += deltaTime;
      worldScrollXRef.current += scrollSpeed * 0.45 * frameScale;
      if (playerSpriteRef.current) {
        playerAnimRef.current = playerSpriteRef.current.getNextState(
          playerAnimRef.current,
          deltaTime,
        );
      }
      return;
    }

    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpenRef.current ||
      isHowToPlayOpenRef.current
    ) {
      prevFlapInputRef.current = false;
      mobileFlapQueuedRef.current = false;
      return;
    }

    const input = inputRef.current;
    const rawFlap = Boolean(
      input.actions.tap || input.actions.confirm || input.actions.up,
    );
    const flapTriggered =
      (rawFlap && !prevFlapInputRef.current) || mobileFlapQueuedRef.current;
    prevFlapInputRef.current = rawFlap;
    mobileFlapQueuedRef.current = false;

    const gravity = getConfig('gravity') as number;
    const flapImpulse = getConfig('flapImpulse') as number;
    const terminalVelocity = getConfig('terminalVelocity') as number;
    const flapPitchDeg = getConfig('flapPitchDeg') as number;
    const maxDivePitchDeg = getConfig('maxDivePitchDeg') as number;
    const hitboxRadius = getConfig('playerHitboxRadius') as number;
    const groundHeight = getConfig('groundHeight') as number;
    const totemSpacing = getConfig('totemSpacing') as number;
    const totemDrawWidth = getConfig('totemDrawWidth') as number;
    const groundTopY = canvasHeight - groundHeight + 14;

    // Decay VFX timers
    if (shakeTimeRef.current > 0) {
      shakeTimeRef.current = Math.max(0, shakeTimeRef.current - deltaTime);
    }
    if (hitFlashRef.current > 0) {
      hitFlashRef.current = Math.max(0, hitFlashRef.current - deltaTime * 3.5);
    }
    if (milestoneBannerRef.current) {
      milestoneBannerRef.current.ttl -= deltaTime;
      if (milestoneBannerRef.current.ttl <= 0) {
        milestoneBannerRef.current = null;
      }
    }

    // Update particles & floating popups
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      if (!p) continue;
      p.x += p.vx * deltaTime;
      p.y += p.vy * deltaTime;
      p.vy += 180 * deltaTime;
      p.life -= deltaTime;
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        particlesRef.current.splice(i, 1);
      }
    }
    for (let i = popupsRef.current.length - 1; i >= 0; i--) {
      const pop = popupsRef.current[i];
      if (!pop) continue;
      pop.y += pop.vy * deltaTime;
      pop.life -= deltaTime;
      if (pop.life <= 0) {
        popupsRef.current.splice(i, 1);
      }
    }

    // Handle dying tumble sequence
    if (dyingRef.current) {
      deathTimerRef.current -= deltaTime;
      const pl = playerRef.current;
      pl.vy = Math.min(terminalVelocity, pl.vy + gravity * 1.15 * frameScale);
      pl.y = Math.min(groundTopY - hitboxRadius, pl.y + pl.vy * frameScale);
      pl.pitchDeg = Math.min(90, pl.pitchDeg + 360 * deltaTime);

      if (deathTimerRef.current <= 0) {
        dyingRef.current = false;
        gameOverAtRef.current = performance.now();
        setGameState((prev) => ({
          ...prev,
          status: 'GAME_OVER',
        }));
      }
      return;
    }

    // READY state: gentle hovering until first flap
    if (readyPhaseRef.current) {
      readyTimeRef.current += deltaTime;
      worldScrollXRef.current += scrollSpeed * frameScale;
      const spawnY = getConfig('playerSpawnY') as number;
      playerRef.current.y = spawnY + Math.sin(readyTimeRef.current * 4.2) * 10;
      playerRef.current.pitchDeg = Math.sin(readyTimeRef.current * 4.2) * 4;

      if (playerAnimRef.current.currentAction !== 'AVIAN_IDLE') {
        playerAnimRef.current = {
          currentAction: 'AVIAN_IDLE',
          currentFrame: 0,
          timer: 0,
        };
      }
      if (playerSpriteRef.current) {
        playerAnimRef.current = playerSpriteRef.current.getNextState(
          playerAnimRef.current,
          deltaTime,
        );
      }

      if (flapTriggered) {
        readyPhaseRef.current = false;
        playerRef.current.vy = flapImpulse;
        playerRef.current.pitchDeg = flapPitchDeg;
        playerAnimRef.current = {
          currentAction: 'BIRD_FLY',
          currentFrame: 5,
          timer: 0,
        };
        gameAudio.playRetroJump();
        spawnBurst(
          playerRef.current.x - 16,
          playerRef.current.y + 12,
          7,
          [THEME.colors.violetRune, THEME.colors.tealGlow, THEME.colors.amberEye],
          40,
          120,
          0.35,
        );
        spawnTotemPair(canvasWidth + 140);
      }
      return;
    }

    // ACTIVE FLIGHT
    const pl = playerRef.current;
    if (flapTriggered) {
      pl.vy = flapImpulse;
      pl.pitchDeg = flapPitchDeg;
      playerAnimRef.current = {
        currentAction: 'BIRD_FLY',
        currentFrame: 5,
        timer: 0,
      };
      gameAudio.playRetroJump();
      spawnBurst(
        pl.x - 16,
        pl.y + 14,
        6,
        [THEME.colors.violetRune, THEME.colors.tealGlow, '#ffffff'],
        35,
        110,
        0.32,
      );
    }

    // Physics integration (60fps normalized)
    pl.vy = Math.min(terminalVelocity, pl.vy + gravity * frameScale);
    pl.y += pl.vy * frameScale;

    // Soft ceiling clamp
    if (pl.y < hitboxRadius + 8) {
      pl.y = hitboxRadius + 8;
      if (pl.vy < 0) pl.vy = 0;
    }

    // Pitch dynamics
    if (pl.vy < 1.8) {
      pl.pitchDeg += (flapPitchDeg - pl.pitchDeg) * Math.min(1, 14 * deltaTime);
    } else {
      const diveRatio = Math.min(
        1,
        (pl.vy - 1.8) / Math.max(0.1, terminalVelocity - 1.8),
      );
      const targetDeg =
        flapPitchDeg + diveRatio * (maxDivePitchDeg - flapPitchDeg);
      pl.pitchDeg += (targetDeg - pl.pitchDeg) * Math.min(1, 8 * deltaTime);
    }

    // Advance Pip sprite animation
    if (playerSpriteRef.current) {
      playerAnimRef.current = playerSpriteRef.current.getNextState(
        playerAnimRef.current,
        deltaTime,
      );
    }

    // Scroll world & Bone-Totems
    worldScrollXRef.current += scrollSpeed * frameScale;

    for (let i = totemsRef.current.length - 1; i >= 0; i--) {
      const t = totemsRef.current[i];
      if (!t) continue;
      t.x -= scrollSpeed * frameScale;

      // Score check when Pip crosses pillar center
      if (!t.passed && t.x < pl.x) {
        t.passed = true;
        const newScore = scoreRef.current + 1;
        scoreRef.current = newScore;
        gameAudio.playCoinPickup();

        popupsRef.current.push({
          x: pl.x + 12,
          y: pl.y - 36,
          vy: -65,
          text: '+1',
          color: THEME.colors.tealGlow,
          life: 0.7,
          maxLife: 0.7,
        });
        spawnBurst(
          t.x,
          t.gapCenterY,
          8,
          [THEME.colors.tealGlow, THEME.colors.amberEye],
          50,
          140,
          0.4,
        );

        // Check medal milestones
        const bronzeScore = getConfig('bronzeMedalScore') as number;
        const silverScore = getConfig('silverMedalScore') as number;
        const goldScore = getConfig('goldMedalScore') as number;
        const crownScore = getConfig('crownMedalScore') as number;
        if (
          newScore === bronzeScore ||
          newScore === silverScore ||
          newScore === goldScore ||
          newScore === crownScore
        ) {
          const medal = getMedalForScore(newScore);
          gameAudio.playLevelUpStinger();
          milestoneBannerRef.current = {
            text: `${medal.label.toUpperCase()} UNLOCKED!`,
            color: medal.color,
            ttl: 2.2,
            maxTtl: 2.2,
          };
          spawnBurst(
            pl.x,
            pl.y,
            18,
            [medal.color, THEME.colors.tealGlow, '#ffffff'],
            90,
            240,
            0.7,
          );
        }

        if (newScore > bestScoreRef.current) {
          bestScoreRef.current = newScore;
          setBestScore(newScore);
          setIsNewBest(true);
          saveBestScore(newScore);
        }

        setGameState((prev) => ({
          ...prev,
          score: newScore,
        }));
      }

      if (t.x < -totemDrawWidth - 80) {
        totemsRef.current.splice(i, 1);
      }
    }

    // Spawn next Bone-Totem pair cleanly
    const lastTotem = totemsRef.current[totemsRef.current.length - 1];
    if (!lastTotem) {
      spawnTotemPair(canvasWidth + 100);
    } else if (lastTotem.x <= canvasWidth + 140 - totemSpacing) {
      spawnTotemPair(lastTotem.x + totemSpacing);
    }

    // Collision detection: Ground OR Bone-Totem Snap-Jaws
    let collided = pl.y + hitboxRadius >= groundTopY;

    if (!collided) {
      const colWidth = totemDrawWidth * 0.72;
      const halfColW = colWidth / 2;
      const jawForgiveness = 6;

      for (let i = 0; i < totemsRef.current.length; i++) {
        const t = totemsRef.current[i];
        if (!t) continue;
        if (Math.abs(t.x - pl.x) > halfColW + hitboxRadius + 10) continue;

        const topRectBottom = t.gapCenterY - t.gapHeight / 2 + jawForgiveness;
        const botRectTop = t.gapCenterY + t.gapHeight / 2 - jawForgiveness;

        const hitTop = circleIntersectsRect(
          pl.x,
          pl.y,
          hitboxRadius,
          t.x - halfColW,
          -300,
          colWidth,
          topRectBottom + 300,
        );
        const hitBottom = circleIntersectsRect(
          pl.x,
          pl.y,
          hitboxRadius,
          t.x - halfColW,
          botRectTop,
          colWidth,
          groundTopY - botRectTop + 40,
        );

        if (hitTop || hitBottom) {
          collided = true;
          break;
        }
      }
    }

    if (collided) {
      dyingRef.current = true;
      deathTimerRef.current = 0.38;
      shakeTimeRef.current = 0.24;
      shakeIntensityRef.current = 9;
      hitFlashRef.current = 0.75;
      pl.vy = Math.min(pl.vy, -3.5);
      gameAudio.playMeleePunch();
      spawnBurst(
        pl.x,
        pl.y,
        20,
        [
          THEME.colors.crimsonMoon,
          THEME.colors.boneIvory,
          THEME.colors.tealGlow,
          THEME.colors.violetRune,
        ],
        80,
        260,
        0.55,
      );
    }
  };

  // --- RENDERING ---
  const draw = (ctx: CanvasRenderingContext2D) => {
    prepareCanvas(ctx, canvasWidth, canvasHeight);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const shakeActive = shakeTimeRef.current > 0;
    ctx.save();
    if (shakeActive) {
      const mag = shakeIntensityRef.current * (shakeTimeRef.current / 0.24);
      const sx = (Math.random() - 0.5) * 2 * mag;
      const sy = (Math.random() - 0.5) * 2 * mag;
      ctx.translate(sx, sy);
    }

    // 1. Proportional Parallax Cavern Background
    const bgImg = assets['cavern_background'];
    const bgAspect = getConfig('assetCavernBgAspectRatio') as number;
    const parallaxFactor = getConfig('parallaxFactor') as number;
    const bgH = canvasHeight;
    const bgW = bgH * bgAspect;
    const bgScrollOffset = (worldScrollXRef.current * parallaxFactor) % bgW;

    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, -bgScrollOffset, 0, bgW, bgH);
      ctx.drawImage(bgImg, -bgScrollOffset + bgW, 0, bgW, bgH);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
      grad.addColorStop(0, THEME.colors.cavernDeep);
      grad.addColorStop(0.55, '#1f103d');
      grad.addColorStop(1, '#120826');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    // 2. Ambient Cavern Spores
    for (let i = 0; i < sporesRef.current.length; i++) {
      const sp = sporesRef.current[i];
      if (!sp) continue;
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.3 * Math.sin(readyTimeRef.current * 2 + sp.phase);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(0, sp.size), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Living Bone-Totems & Snap-Jaws
    const topImg = assets['obstacle_totem_top'];
    const botImg = assets['obstacle_totem_bottom'];
    const baseTotemW = getConfig('totemDrawWidth') as number;
    const topAspect = getConfig('assetTotemTopAspectRatio') as number;
    const botAspect = getConfig('assetTotemBottomAspectRatio') as number;
    const groundHeight = getConfig('groundHeight') as number;
    const groundTopY = canvasHeight - groundHeight + 14;

    const topW = baseTotemW * 1.08;
    const topH = topW / topAspect;
    const botW = baseTotemW;
    const botH = botW / botAspect;

    for (let i = 0; i < totemsRef.current.length; i++) {
      const t = totemsRef.current[i];
      if (!t) continue;

      // Subtle jaw anticipation tremor when Pip approaches
      const dist = Math.abs(t.x - playerRef.current.x);
      const jawPulse =
        dist < 170 && !readyPhaseRef.current && !dyingRef.current
          ? Math.sin(worldScrollXRef.current * 0.25) * 2.2
          : 0;

      const topJawY = t.gapCenterY - t.gapHeight / 2 + jawPulse;
      const botJawY = t.gapCenterY + t.gapHeight / 2 - jawPulse;

      // Draw Top Totem (proportional aspect ratio, extending shaft if gap is low)
      if (topImg && topImg.complete && topImg.naturalWidth > 0) {
        if (topJawY > topH) {
          const extH = topJawY - topH + 34;
          const srcY = topImg.naturalHeight * 0.08;
          const srcH = topImg.naturalHeight * 0.42;
          ctx.drawImage(
            topImg,
            0,
            srcY,
            topImg.naturalWidth,
            srcH,
            t.x - topW / 2,
            0,
            topW,
            extH,
          );
        }
        ctx.drawImage(topImg, t.x - topW / 2, topJawY - topH, topW, topH);
      } else {
        ctx.fillStyle = THEME.colors.obsidianStone;
        ctx.fillRect(t.x - topW * 0.38, 0, topW * 0.76, Math.max(0, topJawY));
        ctx.fillStyle = THEME.colors.tealGlow;
        ctx.fillRect(t.x - topW * 0.42, topJawY - 14, topW * 0.84, 14);
      }

      // Draw Bottom Totem (proportional aspect ratio, extending shaft if gap is high)
      const neededBotH = groundTopY - botJawY + 24;
      if (botImg && botImg.complete && botImg.naturalWidth > 0) {
        if (neededBotH > botH) {
          const extStartY = botJawY + botH - 36;
          const extH = Math.max(0, groundTopY + 24 - extStartY);
          const srcY = botImg.naturalHeight * 0.45;
          const srcH = botImg.naturalHeight * 0.45;
          ctx.drawImage(
            botImg,
            0,
            srcY,
            botImg.naturalWidth,
            srcH,
            t.x - botW / 2,
            extStartY,
            botW,
            extH,
          );
        }
        ctx.drawImage(botImg, t.x - botW / 2, botJawY, botW, botH);
      } else {
        ctx.fillStyle = THEME.colors.obsidianStone;
        ctx.fillRect(
          t.x - botW * 0.38,
          botJawY,
          botW * 0.76,
          Math.max(0, groundTopY - botJawY + 20),
        );
        ctx.fillStyle = THEME.colors.tealGlow;
        ctx.fillRect(t.x - botW * 0.42, botJawY, botW * 0.84, 14);
      }
    }

    // 4. Jagged Rune Stone Floor (foreground seamless tile)
    const groundImg = assets['rune_ground_tile'];
    const groundAspect = getConfig('assetRuneGroundAspectRatio') as number;
    const groundTileW = groundHeight * groundAspect;
    const groundOffset = worldScrollXRef.current % groundTileW;

    // Thin obsidian lip only under the very bottom 12px edge of the floor tile
    ctx.fillStyle = '#120721';
    ctx.fillRect(0, canvasHeight - 12, canvasWidth, 12);

    if (groundImg && groundImg.complete && groundImg.naturalWidth > 0) {
      for (
        let gx = -groundOffset;
        gx < canvasWidth + groundTileW;
        gx += groundTileW
      ) {
        ctx.drawImage(
          groundImg,
          gx,
          canvasHeight - groundHeight,
          groundTileW,
          groundHeight,
        );
      }
    } else {
      ctx.fillStyle = '#2d1654';
      ctx.fillRect(0, canvasHeight - groundHeight, canvasWidth, groundHeight);
      ctx.fillStyle = THEME.colors.violetRune;
      ctx.fillRect(0, canvasHeight - groundHeight, canvasWidth, 6);
    }

    // 5. Particles
    for (let i = 0; i < particlesRef.current.length; i++) {
      const p = particlesRef.current[i];
      if (!p) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0, p.radius), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Pip the Mini-Gorgon (Animated Spritesheet)
    if (gameStateRef.current.status !== 'START') {
      const pl = playerRef.current;
      const drawSize = getConfig('playerDrawSize') as number;
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate((pl.pitchDeg * Math.PI) / 180);
      playerSpriteRef.current?.draw(
        ctx,
        playerAnimRef.current,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize,
        assets,
      );
      ctx.restore();
    }

    // 7. Floating Score Popups
    for (let i = 0; i < popupsRef.current.length; i++) {
      const pop = popupsRef.current[i];
      if (!pop) continue;
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 26px ${THEME.uiFont}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#120721';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 8. Diegetic Top-Center Score Counter (out of Pip's horizontal lane)
    if (
      gameStateRef.current.status === 'PLAYING' &&
      !readyPhaseRef.current
    ) {
      ctx.save();
      ctx.font = `700 56px ${THEME.uiFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(16, 7, 32, 0.88)';
      ctx.strokeText(String(scoreRef.current), canvasWidth / 2, 22);
      ctx.fillStyle = THEME.colors.boneIvory;
      ctx.fillText(String(scoreRef.current), canvasWidth / 2, 22);
      ctx.restore();
    }

    // 9. Ready State Prompt (translucent, compact, non-obstructive)
    if (
      gameStateRef.current.status === 'PLAYING' &&
      readyPhaseRef.current &&
      !isGameMenuOpenRef.current
    ) {
      const pulse = 0.78 + 0.22 * Math.sin(readyTimeRef.current * 5);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = `700 28px ${THEME.uiFont}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(16, 7, 32, 0.9)';
      const promptText = isMobile ? 'TAP TO FLAP!' : 'SPACE / CLICK TO FLAP!';
      ctx.strokeText(promptText, canvasWidth / 2, 190);
      ctx.fillStyle = THEME.colors.tealGlow;
      ctx.fillText(promptText, canvasWidth / 2, 190);
      ctx.restore();
    }

    // 10. Milestone Unlock Banner
    if (milestoneBannerRef.current) {
      const b = milestoneBannerRef.current;
      const fade = Math.min(1, b.ttl * 2, (b.maxTtl - b.ttl) * 4 + 0.2);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.font = `700 24px ${THEME.uiFont}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(16, 7, 32, 0.92)';
      ctx.strokeText(b.text, canvasWidth / 2, 94);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, canvasWidth / 2, 94);
      ctx.restore();
    }

    // 11. Impact Flash
    if (hitFlashRef.current > 0) {
      ctx.save();
      ctx.globalAlpha = hitFlashRef.current * 0.45;
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.restore();
    }

    ctx.restore();
  };

  // --- MAIN RAF GAME LOOP ---
  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    let raf = 0;
    const loop = (time: number) => {
      if (inputRef.current) {
        const cancelPressed = inputRef.current.actions.cancel;
        if (cancelPressed && !lastCancelRef.current) {
          const currentStatus = gameStateRef.current.status;
          if (currentStatus === 'PLAYING') {
            if (isHowToPlayOpenRef.current) {
              setIsHowToPlayOpen(false);
            } else {
              setIsGameMenuOpen((prev) => !prev);
            }
          } else if (currentStatus === 'START') {
            exitChat({}).catch(() => {});
          } else if (
            ['GAME_OVER', 'VICTORY', 'LEVEL_COMPLETE'].includes(currentStatus)
          ) {
            setGameState((prev) => ({...prev, status: 'START'}));
          }
        }
        lastCancelRef.current = cancelPressed;
      }

      stepperRef.current?.(time, (dt) => updateRef.current(dt));

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const isMusicPlaying =
    gameState.status === 'PLAYING' && !isGameMenuOpen && !isHowToPlayOpen;
  const currentMedal = getMedalForScore(gameState.score);
  const bestMedal = getMedalForScore(bestScore);

  return (
    <div
      style={{fontFamily: THEME.uiFont, backgroundColor: THEME.colors.cavernDeep}}
      className="fixed inset-0 w-screen h-screen overflow-hidden touch-none flex flex-col text-amber-50 select-none">
      {!assetsReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#100720] text-amber-100">
          <Sparkles className="w-10 h-10 text-teal-400 animate-spin mb-3" />
          <div className="text-base font-bold tracking-wide">
            Awakening the Cavern...
          </div>
        </div>
      )}

      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={isMusicMuted}
        volume={defaultMusicVolume}
      />

      {/* Dedicated Top HUD Bar (Flexbox, non-overlapping, small text, Top-Right Menu reserved) */}
      <header className="w-full shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#160b29] border-b-2 border-purple-900/70 z-20">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#241242] border border-purple-700/60 text-xs font-bold text-amber-100">
            <Zap className="w-3.5 h-3.5 text-teal-400" />
            <span>Score: {gameState.score}</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#241242] border border-purple-700/60 text-xs font-bold text-amber-200">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>Best: {bestScore}</span>
          </div>
          {currentMedal.id !== 'none' && (
            <div
              style={{borderColor: currentMedal.color, color: currentMedal.color}}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1d0e36] border text-xs font-bold">
              <Award className="w-3.5 h-3.5" />
              <span>{currentMedal.label}</span>
            </div>
          )}
        </div>

        {/* Top-right corner reserved exclusively for Game Menu button */}
        <button
          type="button"
          onClick={openGameMenu}
          aria-label="Open Game Menu"
          className="min-w-[48px] min-h-[48px] px-3 py-1.5 rounded-xl bg-[#2c1650] hover:bg-[#3b1e6b] active:scale-95 border border-purple-500/60 text-amber-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-md">
          <Menu className="w-4 h-4 text-teal-300" />
          <span>Menu</span>
        </button>
      </header>

      {/* Main Canvas Stage */}
      {assetsReady && (
        <div className="flex-1 w-full min-h-0 flex items-center justify-center relative bg-[#100720]">
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            style={{
              aspectRatio: `${canvasWidth} / ${canvasHeight}`,
              width: `min(100%, calc((100vh - 68px) * ${canvasWidth} / ${canvasHeight}))`,
            }}
            className="h-auto max-w-full max-h-full block cursor-pointer shadow-[0_0_50px_rgba(168,85,247,0.22)]"
          />

          {/* Mobile Controls (Unconditional when useIsMobile() is true, visible in portrait & landscape) */}
          {isMobile &&
            gameState.status === 'PLAYING' &&
            !isGameMenuOpen &&
            !isHowToPlayOpen && (
              <div className="pointer-events-none fixed bottom-4 inset-x-0 px-8 flex justify-end z-30">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleMobileFlap();
                  }}
                  aria-label="Flap Wings"
                  className="pointer-events-auto min-w-[48px] min-h-[48px] h-12 px-6 rounded-full bg-gradient-to-b from-teal-400 to-teal-600 active:from-teal-300 active:to-teal-500 active:scale-95 border-2 border-amber-200 text-slate-950 font-bold text-sm tracking-wide shadow-[0_4px_18px_rgba(45,212,191,0.5)] flex items-center justify-center gap-2 touch-none select-none">
                  <Sparkles className="w-4 h-4" />
                  <span>FLAP</span>
                </button>
              </div>
            )}
        </div>
      )}

      {/* START SCREEN OVERLAY */}
      {gameState.status === 'START' &&
        !autoStartPending &&
        assetsReady &&
        !isGameMenuOpen &&
        !isHowToPlayOpen && (
          <MenuOverlay tone="neutral" zIndex={40}>
            <div className="w-full max-w-md bg-[#1a0d30] border-2 border-purple-500/70 rounded-2xl p-6 m-4 shadow-[0_0_45px_rgba(139,92,246,0.35)] flex flex-col items-center">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-purple-950/90 border border-teal-400/40 text-teal-300 text-xs font-bold tracking-wider uppercase mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Twilight Cavern Arcade</span>
              </div>

              <h1
                style={{fontFamily: THEME.displayFont}}
                className="text-4xl md:text-5xl tracking-wider text-center text-amber-300 drop-shadow-[0_3px_0_#4c1d95] mb-2">
                CHOMP WING
              </h1>

              <p className="text-sm text-purple-200 text-center mb-5 leading-relaxed">
                Guide <span className="text-amber-300 font-bold">Pip</span> the
                Mini-Gorgon past snapping Bone-Totems and the jagged rune floor!
              </p>

              {/* Pip Hero Emblem + Best Score */}
              <div className="w-full grid grid-cols-2 gap-3 mb-5">
                <div className="bg-[#120822] border border-purple-800/80 rounded-xl p-3 flex flex-col items-center justify-center">
                  <span className="text-[11px] uppercase tracking-wider text-purple-300 font-bold">
                    Personal Best
                  </span>
                  <span className="text-2xl font-bold text-amber-300 flex items-center gap-1.5 mt-0.5">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    {bestScore}
                  </span>
                </div>
                <div className="bg-[#120822] border border-purple-800/80 rounded-xl p-3 flex flex-col items-center justify-center">
                  <span className="text-[11px] uppercase tracking-wider text-purple-300 font-bold">
                    Best Medal
                  </span>
                  <span
                    style={{color: bestMedal.color}}
                    className="text-sm font-bold flex items-center gap-1 mt-1 text-center">
                    {bestMedal.id === 'crown' ? (
                      <Crown className="w-4 h-4 shrink-0" />
                    ) : (
                      <Award className="w-4 h-4 shrink-0" />
                    )}
                    {bestMedal.label}
                  </span>
                </div>
              </div>

              {/* Medal Tiers Preview */}
              <div className="w-full bg-[#120822] border border-purple-800/60 rounded-xl p-3 mb-6">
                <div className="text-[11px] uppercase tracking-wider text-purple-300 font-bold mb-2 text-center">
                  Cavern Medals
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px] font-bold">
                  <div className="p-1.5 rounded-lg bg-[#1d0f36] text-amber-500 border border-amber-600/40">
                    10+ Bronze
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#1d0f36] text-slate-300 border border-slate-400/40">
                    25+ Silver
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#1d0f36] text-yellow-300 border border-yellow-400/40">
                    50+ Gold
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#1d0f36] text-fuchsia-300 border border-fuchsia-400/40">
                    100+ Crown
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[52px] bg-gradient-to-b from-teal-300 to-teal-500 hover:from-teal-200 hover:to-teal-400 active:scale-95 text-slate-950 px-6 py-3 rounded-full font-bold text-lg md:text-xl transition-all flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(45,212,191,0.45)] cursor-pointer">
                <Play className="w-6 h-6 fill-current" />
                <span>START FLIGHT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="mt-3 w-full min-h-[48px] bg-[#28144a] hover:bg-[#351b61] text-purple-100 border border-purple-600/60 px-5 py-2.5 rounded-full font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer">
                <HelpCircle className="w-4 h-4 text-teal-300" />
                <span>How to Play</span>
              </button>

              <p className="mt-4 text-xs text-purple-300/90 text-center flex items-center gap-1.5">
                <Gamepad className="w-4 h-4 text-teal-300" />
                <span>
                  {isMobile
                    ? 'Tap anywhere or FLAP button to fly'
                    : 'Click, Space, or Up Arrow to flap'}
                </span>
              </p>
            </div>
          </MenuOverlay>
        )}

      {/* GAME OVER SCOREBOARD OVERLAY */}
      {gameState.status === 'GAME_OVER' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen && (
          <MenuOverlay tone="danger" zIndex={40}>
            <div className="w-full max-w-md bg-[#1e0c2b] border-2 border-rose-500/80 rounded-2xl p-6 m-4 shadow-[0_0_45px_rgba(244,63,94,0.35)] flex flex-col items-center">
              <h1
                style={{fontFamily: THEME.displayFont}}
                className="text-4xl md:text-5xl tracking-wider text-rose-400 drop-shadow-[0_3px_0_#4c0519] text-center mb-1">
                CHOMPED!
              </h1>
              <p className="text-xs text-rose-200/90 mb-4 text-center">
                Pip hit a cavern hazard!
              </p>

              {/* Scoreboard Card */}
              <div className="w-full bg-[#12071d] border border-purple-700/70 rounded-xl p-4 mb-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs uppercase tracking-wider text-purple-300 font-bold">
                      Run Score
                    </span>
                    <span className="text-3xl font-bold text-amber-100">
                      {gameState.score}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-1.5">
                      {isNewBest && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold uppercase">
                          New Best!
                        </span>
                      )}
                      <span className="text-xs uppercase tracking-wider text-purple-300 font-bold">
                        Best
                      </span>
                    </div>
                    <span className="text-3xl font-bold text-amber-300">
                      {bestScore}
                    </span>
                  </div>
                </div>

                <div className="border-t border-purple-800/70 pt-3 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-purple-300 font-bold">
                    Earned Medal
                  </span>
                  <div
                    style={{
                      color: currentMedal.color,
                      borderColor: currentMedal.color,
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1e0f38] border text-xs font-bold">
                    {currentMedal.id === 'crown' ? (
                      <Crown className="w-4 h-4" />
                    ) : (
                      <Award className="w-4 h-4" />
                    )}
                    <span>{currentMedal.label}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={initGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[52px] bg-gradient-to-b from-amber-300 to-amber-500 hover:from-amber-200 hover:to-amber-400 active:scale-95 text-slate-950 px-6 py-3 rounded-full font-bold text-lg md:text-xl transition-all flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(251,191,36,0.4)] cursor-pointer">
                <RotateCw className="w-5 h-5" />
                <span>TRY AGAIN</span>
              </button>

              <button
                type="button"
                onClick={handleQuitToMenu}
                className="mt-3 w-full min-h-[48px] bg-[#2a1545] hover:bg-[#381d5c] text-purple-100 border border-purple-600/60 px-5 py-2.5 rounded-full font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer">
                <Home className="w-4 h-4 text-teal-300" />
                <span>Quit to Menu</span>
              </button>
            </div>
          </MenuOverlay>
        )}

      {/* VICTORY OVERLAY (Preserved for SDK lifecycle completeness) */}
      {gameState.status === 'VICTORY' &&
        !isGameMenuOpen &&
        !isHowToPlayOpen && (
          <MenuOverlay tone="victory" zIndex={40}>
            <div className="w-full max-w-md bg-[#122620] border-2 border-emerald-400 rounded-2xl p-6 m-4 shadow-2xl flex flex-col items-center">
              <h1
                style={{fontFamily: THEME.displayFont}}
                className="text-4xl md:text-5xl text-emerald-300 text-center mb-2">
                CAVERN MASTER!
              </h1>
              <p className="text-base text-emerald-100 mb-6 text-center">
                Final Score: {gameState.score}
              </p>
              <button
                type="button"
                onClick={resetGame}
                autoFocus
                data-testid="start-button"
                className="w-full min-h-[52px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-6 py-3 rounded-full font-bold text-lg transition-colors flex items-center justify-center gap-2 cursor-pointer">
                <RotateCw className="w-5 h-5" />
                <span>PLAY AGAIN</span>
              </button>
            </div>
          </MenuOverlay>
        )}

      {/* GAME MENU OVERLAY (Mandatory html_shared_features structure) */}
      {isGameMenuOpen && (
        <MenuOverlay tone="neutral" zIndex={45}>
          <div
            className={`w-full max-w-md bg-[#1a0d30] border-2 border-purple-500 rounded-2xl p-6 m-4 shadow-2xl flex flex-col items-center gap-3 transition-opacity ${
              isHowToPlayOpen ? 'opacity-25 pointer-events-none' : 'opacity-100'
            }`}>
            <h2
              style={{fontFamily: THEME.displayFont}}
              className="text-3xl md:text-4xl tracking-wider text-amber-300 mb-2 text-center">
              Game Menu
            </h2>

            <button
              type="button"
              onClick={resumeFromMenu}
              autoFocus={!isHowToPlayOpen}
              data-testid="start-button"
              className="w-full min-h-[48px] bg-gradient-to-b from-teal-300 to-teal-500 hover:from-teal-200 hover:to-teal-400 text-slate-950 px-5 py-3 rounded-full font-bold text-lg flex items-center justify-center gap-2 cursor-pointer shadow-md">
              <Play className="w-5 h-5 fill-current" />
              <span>Resume</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleToggleSfx}
                className="w-full min-h-[48px] bg-[#29144a] hover:bg-[#381d63] border border-purple-500/60 text-amber-50 px-3 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer">
                {isSfxMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-teal-300" />
                )}
                <span>SFX: {isSfxMuted ? 'Off' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMusic}
                className="w-full min-h-[48px] bg-[#29144a] hover:bg-[#381d63] border border-purple-500/60 text-amber-50 px-3 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer">
                {isMusicMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-amber-300" />
                )}
                <span>Music: {isMusicMuted ? 'Off' : 'On'}</span>
              </button>
            </div>

            {gameState.status !== 'START' && (
              <button
                type="button"
                onClick={handleTryLevelAgain}
                className="w-full min-h-[48px] bg-[#29144a] hover:bg-[#381d63] border border-purple-500/60 text-amber-100 px-5 py-2.5 rounded-full font-bold text-base flex items-center justify-center gap-2 cursor-pointer">
                <RotateCw className="w-4 h-4 text-amber-300" />
                <span>Try Level Again</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(true);
              }}
              className="w-full min-h-[48px] bg-[#29144a] hover:bg-[#381d63] border border-purple-500/60 text-purple-100 px-5 py-2.5 rounded-full font-bold text-base flex items-center justify-center gap-2 cursor-pointer">
              <HelpCircle className="w-4 h-4 text-teal-300" />
              <span>How to Play</span>
            </button>

            <button
              type="button"
              onClick={handleQuitToMenu}
              className="w-full min-h-[48px] bg-[#261136] hover:bg-rose-950/80 border border-rose-500/50 text-rose-200 px-5 py-2.5 rounded-full font-bold text-base flex items-center justify-center gap-2 cursor-pointer">
              <Home className="w-4 h-4" />
              <span>Quit to Menu</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY OVERLAY (Stacks above Game Menu with heavy dim) */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={55}>
          <div className="w-full max-w-md bg-[#140926] border-2 border-teal-400/80 rounded-2xl p-6 m-4 shadow-[0_0_50px_rgba(45,212,191,0.3)] flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between">
              <h2
                style={{fontFamily: THEME.displayFont}}
                className="text-3xl tracking-wider text-teal-300">
                How to Play
              </h2>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(false);
                }}
                aria-label="Close How to Play"
                className="min-w-[48px] min-h-[48px] rounded-xl bg-[#271347] hover:bg-[#381d63] border border-purple-500/60 flex items-center justify-center text-amber-100 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full bg-[#1e0f38] border border-purple-700/70 rounded-xl p-4 space-y-3 text-sm text-purple-100 leading-relaxed">
              <p>
                <strong className="text-amber-300">1. Flap to Fly:</strong>{' '}
                {isMobile
                  ? 'Tap anywhere on the cavern or press the FLAP button to boost Pip upward.'
                  : 'Press Space, Up Arrow, or Left-Click to boost Pip upward.'}
              </p>
              <p>
                <strong className="text-teal-300">
                  2. Thread the Snap-Jaws:
                </strong>{' '}
                Fly cleanly through the gaps between the top and bottom
                Bone-Totems to score points.
              </p>
              <p>
                <strong className="text-rose-300">3. Watch the Floor:</strong>{' '}
                Avoid hitting any obsidian Bone-Totem, glowing jaw, or the
                jagged purple rune stone floor!
              </p>
              <p>
                <strong className="text-fuchsia-300">
                  4. Unlock Cavern Medals:
                </strong>{' '}
                Reach 10 (Bronze), 25 (Silver), 50 (Gold), and 100+ (Monster
                Crown) to set an unbeatable personal best.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsHowToPlayOpen(false);
              }}
              autoFocus
              data-testid="start-button"
              className="w-full min-h-[48px] bg-gradient-to-b from-teal-300 to-teal-500 hover:from-teal-200 hover:to-teal-400 text-slate-950 px-6 py-3 rounded-full font-bold text-lg flex items-center justify-center gap-2 cursor-pointer">
              <span>Back</span>
            </button>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
