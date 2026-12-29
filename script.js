/**
 * Drone Fleet — Phase 3: Game Environment
 * Professional tactical strategy-game environment with sector background,
 * command base, resource collection zones, animated navigation paths,
 * styled obstacles, and responsive DPR-aware HTML5 Canvas rendering.
 */

(() => {
  const canvas = document.getElementById("gameCanvas");
  const viewport = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const fpsCounter = document.getElementById("fpsCounter");
  const statusText = document.getElementById("statusText");
  const resourceCounter = document.getElementById("resourceCounter");
  const baseHealthText = document.getElementById("baseHealthText");
  const protectionText = document.getElementById("protectionText");
  const scoreText = document.getElementById("scoreText");
  const timerText = document.getElementById("timerText");
  const activeDronesText = document.getElementById("activeDronesText");
  const selectedDroneText = document.getElementById("selectedDroneText");

  let score = 0;
  let remainingTime = 120; // 2:00 mission countdown
  let defenseBonusAwarded = false;

  function formatTime(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = String(Math.floor(clamped / 60)).padStart(2, "0");
    const s = String(clamped % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function updateScoreHUD(points = 0) {
    score += points;
    if (scoreText) scoreText.textContent = String(score);
  }

  function updateTimerHUD(dtSec) {
    remainingTime = Math.max(0, remainingTime - dtSec);
    if (timerText) {
      timerText.textContent = formatTime(remainingTime);
      timerText.style.color = remainingTime <= 20 ? "#f87171" : "#e2e8f0";
    }
  }

  function updateActiveDronesHUD() {
    if (!activeDronesText) return;
    const activeCount = state.drones.filter((d) => d.active).length;
    activeDronesText.textContent = `${activeCount}/${state.drones.length}`;
  }
  const btnCollect = document.getElementById("btnCollect");
  const btnProtect = document.getElementById("btnProtect");
  const btnPause = document.getElementById("btnPause");
  const btnReset = document.getElementById("btnReset");
  const menuOverlay = document.getElementById("menuOverlay");
  const menuMain = document.getElementById("menuMain");
  const menuInstructions = document.getElementById("menuInstructions");
  const menuSettings = document.getElementById("menuSettings");
  const btnPlay = document.getElementById("btnPlay");
  const btnLevels = document.getElementById("btnLevels");
  const menuLevels = document.getElementById("menuLevels");
  const levelGrid = document.getElementById("levelGrid");
  const btnBackFromLevels = document.getElementById("btnBackFromLevels");
  const btnInstructions = document.getElementById("btnInstructions");
  const btnSettings = document.getElementById("btnSettings");
  const btnBackFromInstructions = document.getElementById("btnBackFromInstructions");
  const btnBackFromSettings = document.getElementById("btnBackFromSettings");
  const difficultySelect = document.getElementById("difficultySelect");
  const effectsToggle = document.getElementById("effectsToggle");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const completeSummary = document.getElementById("completeSummary");
  const btnNextLevel = document.getElementById("btnNextLevel");
  const btnReplay = document.getElementById("btnReplay");
  const btnReturnMenu = document.getElementById("btnReturnMenu");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const btnResumeOverlay = document.getElementById("btnResumeOverlay");
  const btnRestartOverlay = document.getElementById("btnRestartOverlay");
  const btnPauseMenu = document.getElementById("btnPauseMenu");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const gameOverTitle = document.getElementById("gameOverTitle");
  const gameOverSummary = document.getElementById("gameOverSummary");
  const btnTryAgain = document.getElementById("btnTryAgain");
  const btnGameOverMenu = document.getElementById("btnGameOverMenu");
  const phaseBadge = document.querySelector(".phase-badge");

  let gameStarted = false;
  let isPaused = false;
  let levelCompleted = false;
  const keysPressed = new Set();
  let effectsEnabled = true;
  let hazardInterval = 4.2;
  let currentLevel = 1;
  let unlockedLevel = 1;
  let completedLevels = {};

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("droneFleetProgress") || "{}");
      if (saved.unlockedLevel) unlockedLevel = Math.max(1, Math.min(4, saved.unlockedLevel));
      if (saved.completedLevels && typeof saved.completedLevels === "object") {
        completedLevels = saved.completedLevels;
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        "droneFleetProgress",
        JSON.stringify({ unlockedLevel, completedLevels })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  function renderLevelSelect() {
    if (!levelGrid) return;
    levelGrid.innerHTML = "";
    for (let lvl = 1; lvl <= 4; lvl++) {
      const btn = document.createElement("button");
      const unlocked = lvl <= unlockedLevel;
      const done = Boolean(completedLevels[lvl]);
      btn.type = "button";
      btn.className = `level-card-btn${done ? " completed" : ""}`;
      btn.disabled = !unlocked;
      btn.innerHTML = `
        <span class="level-card-title">LEVEL ${lvl}</span>
        <span class="level-card-status">${done ? "COMPLETED ✓" : unlocked ? "UNLOCKED" : "LOCKED"}</span>
      `;
      if (unlocked) {
        btn.addEventListener("click", () => startGame(lvl));
      }
      levelGrid.appendChild(btn);
    }
  }

  // Progressive difficulty balancing across all four playable levels
  const LEVELS = {
    1: { resourceGoal: 3, quotas: { solar: 1, ore: 1, data: 1 }, minDefenders: 1, hazardInterval: 5.0, hazardSpeed: 52, timeLimit: 135 },
    2: { resourceGoal: 6, quotas: { solar: 2, ore: 2, data: 2 }, minDefenders: 1, hazardInterval: 3.6, hazardSpeed: 64, timeLimit: 125 },
    3: { resourceGoal: 9, quotas: { solar: 3, ore: 3, data: 3 }, minDefenders: 2, hazardInterval: 2.8, hazardSpeed: 74, timeLimit: 115 },
    4: { resourceGoal: 12, quotas: { solar: 4, ore: 4, data: 4 }, minDefenders: 2, hazardInterval: 2.2, hazardSpeed: 82, timeLimit: 120 },
  };

  function getLevelConfig() {
    return LEVELS[currentLevel] || LEVELS[2];
  }

  let selectedDroneId = "D-01";

  // Logical game world dimensions (16:9 aspect ratio)
  const WORLD = {
    width: 960,
    height: 540,
    aspectRatio: 16 / 9,
  };

  // Drone type definitions for reusable creation & distinct visual identities
  const DRONE_TYPES = {
    scout: {
      role: "Scout",
      color: "#38bdf8",
      glowColor: "rgba(56, 189, 248, 0.35)",
      radius: 12,
      speed: 115,
    },
    harvester: {
      role: "Harvester",
      color: "#fbbf24",
      glowColor: "rgba(251, 191, 36, 0.35)",
      radius: 14,
      speed: 85,
    },
    carrier: {
      role: "Carrier",
      color: "#34d399",
      glowColor: "rgba(52, 211, 153, 0.35)",
      radius: 15,
      speed: 70,
    },
  };

  /**
   * Reusable drone factory function.
   * New drones can be added without duplicating structure or logic.
   */
  function createDrone({
    id,
    type = "scout",
    x = 135,
    y = 270,
    task = "Standby",
    active = true,
    destination = null,
    angle = 0,
    phase = 0,
  }) {
    const spec = DRONE_TYPES[type] || DRONE_TYPES.scout;
    return {
      id,
      type,
      role: spec.role,
      color: spec.color,
      glowColor: spec.glowColor,
      radius: spec.radius,
      x,
      y,
      speed: spec.speed,
      task,
      active,
      destination,
      angle,
      phase,
    };
  }

  /** Keeps a drone inside the playable arena boundaries. */
  function clampDroneToWorld(drone) {
    const pad = 16 + drone.radius;
    drone.x = Math.max(pad, Math.min(WORLD.width - pad, drone.x));
    drone.y = Math.max(pad, Math.min(WORLD.height - pad, drone.y));
  }

  /** Adds a new drone to the fleet using the shared factory. */
  function spawnDrone(config) {
    const drone = createDrone(config);
    clampDroneToWorld(drone);
    state.drones.push(drone);
    return drone;
  }
  // Resource tracking
  const collectedResources = {
    total: 0,
    solar: 0,
    ore: 0,
    data: 0,
  };

  function updateResourceHUD() {
    if (!resourceCounter) return;
    const q = getLevelConfig().quotas;
    resourceCounter.textContent = `${collectedResources.total} (S${collectedResources.solar}/${q.solar} O${collectedResources.ore}/${q.ore} D${collectedResources.data}/${q.data})`;
  }

  /** Reusable function to update base health and refresh the HUD. */
  function updateBaseHealth(delta) {
    const base = state.base;
    base.health = Math.max(0, Math.min(base.maxHealth, base.health + delta));
    if (baseHealthText) {
      const pct = Math.round((base.health / base.maxHealth) * 100);
      baseHealthText.textContent = `${pct}%`;
      baseHealthText.style.color =
        pct > 60 ? "#34d399" : pct > 30 ? "#fbbf24" : "#f87171";
    }
  }

  /** Reusable function to deposit resources into base storage. */
  function depositToBase(kind, amount = 1) {
    collectedResources.total += amount;
    if (kind && Object.prototype.hasOwnProperty.call(collectedResources, kind)) {
      collectedResources[kind] += amount;
    }
    state.base.storage = collectedResources.total;
    state.base.deliveryFlash = 1;
    updateScoreHUD(amount * 100 * currentLevel);
    SoundFX.play("deposit");
    spawnEffect(state.base.x, state.base.y, "#34d399", 10);
    updateResourceHUD();
  }

  /** Returns the current base status summary. */
  function getBaseStatus() {
    const pct = Math.round((state.base.health / state.base.maxHealth) * 100);
    if (pct <= 0) return "DESTROYED";
    if (pct < 35) return "CRITICAL";
    if (pct < 70) return "DAMAGED";
    return "OPERATIONAL";
  }

  const state = {
    base: {
      x: 135,
      y: WORLD.height / 2,
      radius: 46,
      color: "#34d399",
      health: 100,
      maxHealth: 100,
      storage: 0,
      protected: true,
      deliveryFlash: 0,
    },
    resourceZones: [
      { id: "SECTOR A", x: 775, y: 145, radius: 52, color: "#fbbf24" },
      { id: "SECTOR B", x: 815, y: 275, radius: 56, color: "#fbbf24" },
      { id: "SECTOR C", x: 755, y: 405, radius: 52, color: "#fbbf24" },
    ],
    resources: [
      { id: "R-A", kind: "data", label: "DATA", x: 775, y: 145, radius: 13, amount: 4, maxAmount: 4, phase: 0.4, color: "#38bdf8" },
      { id: "R-B", kind: "solar", label: "SOLAR", x: 815, y: 275, radius: 14, amount: 5, maxAmount: 5, phase: 1.8, color: "#34d399" },
      { id: "R-C", kind: "ore", label: "ORE", x: 755, y: 405, radius: 14, amount: 6, maxAmount: 6, phase: 3.1, color: "#fbbf24" },
    ],
    obstacles: [
      { x: 355, y: 110, w: 68, h: 110, label: "WALL-01" },
      { x: 470, y: 225, w: 88, h: 72, label: "ROCK-02" },
      { x: 380, y: 345, w: 76, h: 96, label: "WALL-03" },
      { x: 605, y: 175, w: 54, h: 64, label: "DEBRIS" },
    ],
    // Waypoint navigation routes from base to each resource sector
    routes: [
      {
        name: "Route A",
        color: "rgba(56, 189, 248, 0.45)",
        points: [
          { x: 185, y: 248 },
          { x: 290, y: 180 },
          { x: 480, y: 95 },
          { x: 640, y: 105 },
          { x: 725, y: 145 },
        ],
      },
      {
        name: "Route B",
        color: "rgba(52, 211, 153, 0.42)",
        points: [
          { x: 185, y: 270 },
          { x: 320, y: 270 },
          { x: 440, y: 315 },
          { x: 590, y: 315 },
          { x: 760, y: 275 },
        ],
      },
      {
        name: "Route C",
        color: "rgba(251, 191, 36, 0.4)",
        points: [
          { x: 185, y: 292 },
          { x: 290, y: 375 },
          { x: 425, y: 465 },
          { x: 615, y: 455 },
          { x: 705, y: 405 },
        ],
      },
    ],
    drones: [],
    hazards: [],
    hazardTimer: 2.5,
    effects: [],
  };

  // Lightweight Web Audio API sound synthesizer (no external files required)
  const SoundFX = {
    ctx: null,
    enabled: true,
    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    },
    tone(freq, duration = 0.1, type = "sine", gainVal = 0.08, delay = 0) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration);
    },
    play(kind) {
      if (kind === "select") {
        this.tone(520, 0.08, "triangle", 0.06);
      } else if (kind === "collect") {
        this.tone(660, 0.1, "sine", 0.07);
        this.tone(880, 0.12, "sine", 0.06, 0.06);
      } else if (kind === "deposit") {
        this.tone(587, 0.1, "triangle", 0.07);
        this.tone(784, 0.14, "triangle", 0.07, 0.07);
      } else if (kind === "intercept") {
        this.tone(320, 0.09, "square", 0.04);
      } else if (kind === "complete") {
        this.tone(523, 0.14, "triangle", 0.08, 0);
        this.tone(659, 0.14, "triangle", 0.08, 0.12);
        this.tone(784, 0.28, "triangle", 0.09, 0.24);
      }
    },
  };

  /** Spawns a lightweight burst effect for collection, delivery, or interception feedback. */
  function spawnEffect(x, y, color, count = 8) {
    if (!effectsEnabled || state.effects.length > 120) return;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 28 + Math.random() * 55;
      state.effects.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 2.2 + Math.random() * 2,
        color,
      });
    }
  }

  /** Updates active particle effects. */
  function updateEffects(dtSec) {
    for (let i = state.effects.length - 1; i >= 0; i--) {
      const fx = state.effects[i];
      fx.x += fx.vx * dtSec;
      fx.y += fx.vy * dtSec;
      fx.vx *= 0.94;
      fx.vy *= 0.94;
      fx.life -= dtSec;
      if (fx.life <= 0) state.effects.splice(i, 1);
    }
  }

  /** Draws active particle effects. */
  function drawEffects(effects) {
    ctx.save();
    for (const fx of effects) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fx.color;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Initialize the fleet using reusable drone definitions
  function initFleet() {
    state.drones.length = 0;
    collectedResources.total = 0;
    collectedResources.solar = 0;
    collectedResources.ore = 0;
    collectedResources.data = 0;
    updateResourceHUD();

    const rA = state.resources[0];
    const rB = state.resources[1];
    const rC = state.resources[2];

    const d1 = spawnDrone({
      id: "D-01",
      type: "scout",
      x: 245,
      y: 195,
      task: "To Data",
      active: true,
      destination: { x: rA.x, y: rA.y },
      angle: -0.35,
      phase: 0,
    });
    d1.targetResourceId = rA.id;
    d1.missionState = "toResource";
    d1.cargo = 0;
    d1.cargoKind = null;

    const d2 = spawnDrone({
      id: "D-02",
      type: "carrier",
      x: 278,
      y: 270,
      task: "To Solar",
      active: true,
      destination: { x: rB.x, y: rB.y },
      angle: 0,
      phase: 1.2,
    });
    d2.targetResourceId = rB.id;
    d2.missionState = "toResource";
    d2.cargo = 0;
    d2.cargoKind = null;

    const d3 = spawnDrone({
      id: "D-03",
      type: "harvester",
      x: 245,
      y: 345,
      task: "To Ore",
      active: true,
      destination: { x: rC.x, y: rC.y },
      angle: 0.45,
      phase: 2.4,
    });
    d3.targetResourceId = rC.id;
    d3.missionState = "toResource";
    d3.cargo = 0;
    d3.cargoKind = null;

    const d4 = spawnDrone({
      id: "D-04",
      type: "scout",
      x: 195,
      y: 145,
      task: "Idle",
      active: false,
      destination: { x: state.base.x, y: state.base.y },
      angle: 0.1,
      phase: 3.1,
    });
    d4.missionState = "idle";
    d4.cargo = 0;
    d4.cargoKind = null;
  }

  let lastTime = performance.now();
  let fpsTimer = 0;
  let frameCount = 0;

  /**
   * Adapts the canvas display size and backing buffer (with devicePixelRatio)
   * to fit inside the viewport container while preserving the 16:9 layout.
   */
  function resizeCanvas() {
    const rect = viewport.getBoundingClientRect();
    const availableWidth = Math.max(320, rect.width);
    const availableHeight = Math.max(180, rect.height);

    let displayWidth = availableWidth;
    let displayHeight = displayWidth / WORLD.aspectRatio;

    if (displayHeight > availableHeight) {
      displayHeight = availableHeight;
      displayWidth = displayHeight * WORLD.aspectRatio;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = `${Math.floor(displayWidth)}px`;
    canvas.style.height = `${Math.floor(displayHeight)}px`;

    canvas.width = Math.floor(WORLD.width * dpr);
    canvas.height = Math.floor(WORLD.height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Draws the tactical strategy-game background, sector grid, and coordinates. */
  function drawBackground(time) {
    const bg = ctx.createRadialGradient(
      WORLD.width * 0.25,
      WORLD.height * 0.5,
      40,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      WORLD.width * 0.72
    );
    bg.addColorStop(0, "#0c192c");
    bg.addColorStop(0.55, "#070f1d");
    bg.addColorStop(1, "#040812");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Major & minor tactical grid
    const minor = 40;
    const major = 120;

    ctx.strokeStyle = "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= WORLD.width; x += minor) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.height);
    }
    for (let y = 0; y <= WORLD.height; y += minor) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
    }
    ctx.stroke();

    ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
    ctx.beginPath();
    for (let x = 0; x <= WORLD.width; x += major) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.height);
    }
    for (let y = 0; y <= WORLD.height; y += major) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
    }
    ctx.stroke();

    // Subtle radar sweep centered on base
    const sweepAngle = (time * 0.0006) % (Math.PI * 2);
    ctx.save();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.1)";
    ctx.lineWidth = 1;
    for (const r of [140, 260, 380]) {
      ctx.beginPath();
      ctx.arc(state.base.x, state.base.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.translate(state.base.x, state.base.y);
    ctx.rotate(sweepAngle);
    const sweepGrad = ctx.createLinearGradient(0, 0, 240, 0);
    sweepGrad.addColorStop(0, "rgba(52, 211, 153, 0.18)");
    sweepGrad.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.strokeStyle = sweepGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(240, 0);
    ctx.stroke();
    ctx.restore();

    // Sector coordinate markers along top & left margins
    ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const cols = ["01", "02", "03", "04", "05", "06", "07", "08"];
    cols.forEach((label, i) => {
      ctx.fillText(label, i * major + 18, 18);
    });

    // Outer tactical frame
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, WORLD.width - 20, WORLD.height - 20);
  }

  /** Draws animated navigation paths between the base and resource sectors. */
  function drawNavigationPaths(routes, time) {
    ctx.save();
    for (const route of routes) {
      const pts = route.points;
      if (pts.length < 2) continue;

      ctx.strokeStyle = route.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -(time * 0.025);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Waypoint nodes
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
      ctx.strokeStyle = route.color;
      ctx.lineWidth = 1.5;
      for (let i = 1; i < pts.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Draws the defined resource collection zones. */
  function drawResourceZones(zones, time) {
    ctx.save();
    for (const zone of zones) {
      const pulse = 1 + Math.sin(time * 0.002 + zone.y) * 0.04;

      const glow = ctx.createRadialGradient(
        zone.x,
        zone.y,
        8,
        zone.x,
        zone.y,
        zone.radius * 1.15
      );
      glow.addColorStop(0, "rgba(251, 191, 36, 0.14)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "rgba(253, 230, 138, 0.85)";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(zone.id, zone.x, zone.y - zone.radius - 6);
    }
    ctx.restore();
  }

  /** Draws the central player base with structure, health bar, storage, and shield status. */
  function drawBase(base, time) {
    const pulse = 1 + Math.sin(time * 0.0025) * 0.05;
    const hpRatio = Math.max(0, Math.min(1, base.health / base.maxHealth));
    const hpColor = hpRatio > 0.6 ? "#34d399" : hpRatio > 0.3 ? "#fbbf24" : "#f87171";

    ctx.save();
    // Outer docking / protection ring
    ctx.strokeStyle = base.deliveryFlash > 0.05
      ? `rgba(251, 191, 36, ${0.4 + base.deliveryFlash * 0.5})`
      : base.protected
        ? "rgba(56, 189, 248, 0.38)"
        : "rgba(52, 211, 153, 0.3)";
    ctx.lineWidth = base.deliveryFlash > 0.05 ? 3 : 2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 1.52 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Ambient glow
    const glow = ctx.createRadialGradient(
      base.x,
      base.y,
      8,
      base.x,
      base.y,
      base.radius * 1.45
    );
    glow.addColorStop(0, base.deliveryFlash > 0.05 ? "rgba(251, 191, 36, 0.42)" : "rgba(52, 211, 153, 0.3)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Hexagonal command hub
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = hpColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 6;
      const px = base.x + Math.cos(angle) * base.radius;
      const py = base.y + Math.sin(angle) * base.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner landing pad ring
    ctx.strokeStyle = "rgba(52, 211, 153, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 0.58, 0, Math.PI * 2);
    ctx.stroke();

    // Core label & storage count
    ctx.fillStyle = "#ecfdf5";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("HQ BASE", base.x, base.y - 6);
    ctx.fillStyle = "#fbbf24";
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`STORED: ${base.storage}`, base.x, base.y + 9);

    // Health bar above the base
    const barW = 86;
    const barH = 8;
    const barX = base.x - barW / 2;
    const barY = base.y - base.radius - 22;
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = hpColor;
    ctx.fillRect(barX + 1, barY + 1, (barW - 2) * hpRatio, barH - 2);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    // Status caption below the base
    ctx.fillStyle = hpColor;
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = "top";
    ctx.fillText(
      `HP ${Math.round(hpRatio * 100)}% • ${getBaseStatus()}`,
      base.x,
      base.y + base.radius + 10
    );
    ctx.restore();
  }

  /** Draws styled tactical obstacles with hatching and corner brackets. */
  function drawObstacles(obstacles) {
    ctx.save();
    for (const obs of obstacles) {
      // Base fill
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Clipped diagonal hazard hatching
      ctx.save();
      ctx.beginPath();
      ctx.rect(obs.x, obs.y, obs.w, obs.h);
      ctx.clip();
      ctx.strokeStyle = "rgba(248, 113, 113, 0.14)";
      ctx.lineWidth = 4;
      for (let i = -obs.h; i < obs.w + obs.h; i += 14) {
        ctx.beginPath();
        ctx.moveTo(obs.x + i, obs.y);
        ctx.lineTo(obs.x + i - obs.h, obs.y + obs.h);
        ctx.stroke();
      }
      ctx.restore();

      // Border (amber warning highlight for dynamic moving hazards)
      ctx.strokeStyle = obs.moving ? "#fbbf24" : "rgba(248, 113, 113, 0.78)";
      ctx.lineWidth = obs.moving ? 2.4 : 1.8;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Label
      ctx.fillStyle = obs.moving ? "#fde68a" : "#fca5a5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(obs.moving ? `⚠ ${obs.label}` : obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
    }
    ctx.restore();
  }

  /** Draws collectible resource nodes with remaining amount indicators. */
  function drawResources(resources, time) {
    ctx.save();
    for (const res of resources) {
      const depleted = res.amount <= 0;
      const bob = depleted ? 0 : Math.sin(time * 0.004 + res.phase) * 2.5;
      const y = res.y + bob;

      if (!depleted) {
        const glow = ctx.createRadialGradient(res.x, y, 2, res.x, y, res.radius * 2.4);
        glow.addColorStop(0, res.color + "73");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(res.x, y, res.radius * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = depleted ? 0.25 : 1;
      ctx.fillStyle = res.color;
      ctx.beginPath();
      ctx.moveTo(res.x, y - res.radius);
      ctx.lineTo(res.x + res.radius, y);
      ctx.lineTo(res.x, y + res.radius);
      ctx.lineTo(res.x - res.radius, y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Label & remaining count
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = depleted ? "#64748b" : "#f8fafc";
      ctx.fillText(
        depleted ? `${res.label}: EMPTY` : `${res.label}: ${res.amount}/${res.maxAmount}`,
        res.x,
        y + res.radius + 6
      );
    }
    ctx.restore();
  }

  /** Handles drone arrival for the resource collection -> return -> deposit loop. */
  function handleDroneArrival(drone) {
    if (drone.missionState === "manual") {
      drone.task = "Holding";
      drone.destination = null;
      if (drone.id === selectedDroneId) updateSelectionUI();
      return;
    }

    if (drone.missionState === "toResource") {
      // Prevent picking up more than one unit or collecting from an empty node
      if (drone.cargo > 0) {
        drone.missionState = "toBase";
        drone.task = "Returning";
        drone.destination = { x: state.base.x, y: state.base.y };
        return;
      }
      const res = state.resources.find((r) => r.id === drone.targetResourceId);
      if (res && res.amount > 0) {
        res.amount = Math.max(0, res.amount - 1);
        drone.cargo = 1;
        drone.cargoKind = res.kind;
        drone.missionState = "toBase";
        drone.task = "Returning";
        drone.destination = { x: state.base.x, y: state.base.y };
        drone.arrived = false;
        SoundFX.play("collect");
        spawnEffect(res.x, res.y, res.color, 8);
        return;
      }
      drone.missionState = "idle";
      drone.task = "Depleted";
      drone.destination = null;
      return;
    }

    if (drone.missionState === "toBase") {
      if (drone.cargo > 0 && drone.cargoKind) {
        depositToBase(drone.cargoKind, drone.cargo);
        drone.cargo = 0;
        drone.cargoKind = null;
      }
      const res = state.resources.find((r) => r.id === drone.targetResourceId);
      if (res && res.amount > 0) {
        drone.missionState = "toResource";
        drone.task = `To ${res.label[0]}${res.label.slice(1).toLowerCase()}`;
        drone.destination = { x: res.x, y: res.y };
        drone.arrived = false;
      } else {
        drone.missionState = "idle";
        drone.task = "Complete";
        drone.destination = null;
      }
    }
  }

  /**
   * Reusable Collision Utility Module
   * Shared across all levels without duplicating geometry math.
   */
  const Collision = {
    circleCircle(ax, ay, ar, bx, by, br) {
      const dx = bx - ax;
      const dy = by - ay;
      const minDist = ar + br;
      return dx * dx + dy * dy <= minDist * minDist;
    },

    circleRect(cx, cy, cr, rx, ry, rw, rh) {
      const closestX = Math.max(rx, Math.min(cx, rx + rw));
      const closestY = Math.max(ry, Math.min(cy, ry + rh));
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy < cr * cr;
    },

    resolveCircleRect(entity, rect) {
      const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;
      const r = entity.radius + 2;

      if (distSq >= r * r) return false;

      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const overlap = r - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        entity.x += nx * overlap;
        entity.y += ny * overlap;

        // Smooth obstacle sliding: steer around flat faces toward the destination
        if (entity.destination) {
          const toX = entity.destination.x - entity.x;
          const toY = entity.destination.y - entity.y;
          const slideMag = entity.speed * 0.016;
          if (Math.abs(nx) >= Math.abs(ny)) {
            // Hit a vertical face -> slide up or down toward destination (or nearest corner)
            const centerY = rect.y + rect.h * 0.5;
            const dir = Math.abs(toY) > 6 ? Math.sign(toY) : entity.y < centerY ? -1 : 1;
            entity.y += dir * slideMag;
          } else {
            // Hit a horizontal face -> slide left or right toward destination (or nearest corner)
            const centerX = rect.x + rect.w * 0.5;
            const dir = Math.abs(toX) > 6 ? Math.sign(toX) : entity.x < centerX ? -1 : 1;
            entity.x += dir * slideMag;
          }
        }
      } else {
        // Fallback push outward if center is inside the rectangle
        entity.y = rect.y - r;
      }
      return true;
    },

    separateCircles(a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius + 6;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist || distSq < 0.0001) return false;

      const dist = Math.sqrt(distSq);
      const overlap = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const ny = dy / dist;

      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      return true;
    },
  };

  /** Applies obstacle avoidance and drone-to-drone separation. */
  function resolveAllCollisions() {
    const drones = state.drones;
    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      for (const obs of state.obstacles) {
        Collision.resolveCircleRect(d, obs);
      }
      for (let j = i + 1; j < drones.length; j++) {
        Collision.separateCircles(d, drones[j]);
      }
      clampDroneToWorld(d);
    }
  }

  /** Moves a drone smoothly toward its destination at a constant speed. */
  function moveDrone(drone, dtSec) {
    if (!drone.active || !drone.destination) return;

    const dx = drone.destination.x - drone.x;
    const dy = drone.destination.y - drone.y;
    const distance = Math.hypot(dx, dy);
    const step = drone.speed * dtSec;

    if (distance <= step || distance < 1.5) {
      drone.x = drone.destination.x;
      drone.y = drone.destination.y;
      drone.moving = false;
      drone.arrived = true;
      handleDroneArrival(drone);
      return;
    }

    const dirX = dx / distance;
    const dirY = dy / distance;
    drone.x += dirX * step;
    drone.y += dirY * step;
    drone.angle = Math.atan2(dy, dx);
    drone.moving = true;
    drone.arrived = false;
  }

  /** Returns the currently selected drone object. */
  function getSelectedDrone() {
    return state.drones.find((d) => d.id === selectedDroneId) || state.drones[0] || null;
  }

  /** Updates the command bar UI to reflect the selected drone and its assigned task. */
  function updateSelectionUI() {
    const drone = getSelectedDrone();
    if (!drone) return;
    if (selectedDroneText) {
      selectedDroneText.textContent = `Selected: ${drone.id} (${drone.role}) — ${drone.task}`;
    }
    const isProtect = drone.missionState === "protect";
    const isCollect =
      drone.missionState === "toResource" || drone.missionState === "toBase";
    if (btnCollect) btnCollect.classList.toggle("active", isCollect);
    if (btnProtect) btnProtect.classList.toggle("active", isProtect);
  }

  /** Assigns a drone to either "collect" (resource gathering) or "protect" (base defense). */
  function assignDroneTask(drone, mode) {
    if (!drone) return;
    drone.active = true;
    drone.arrived = false;

    if (mode === "protect") {
      drone.missionState = "protect";
      drone.task = "Protecting";
      drone.cargo = 0;
      drone.cargoKind = null;
      drone.destination = { x: state.base.x, y: state.base.y };
      drone.orbitAngle = Math.atan2(drone.y - state.base.y, drone.x - state.base.x);
      updateSelectionUI();
      return;
    }

    if (mode === "collect") {
      let target = state.resources.find(
        (r) => r.id === drone.targetResourceId && r.amount > 0
      );
      if (!target) {
        target = state.resources.find((r) => r.amount > 0);
      }
      if (target) {
        drone.targetResourceId = target.id;
        drone.missionState = "toResource";
        drone.task = `To ${target.label[0]}${target.label.slice(1).toLowerCase()}`;
        drone.destination = { x: target.x, y: target.y };
      } else {
        drone.missionState = "idle";
        drone.task = "Depleted";
        drone.destination = null;
      }
      updateSelectionUI();
    }
  }

  /** Handles clicking on the canvas to select a drone or command the selected drone. */
  function handleCanvasClick(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WORLD.width / rect.width;
    const scaleY = WORLD.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    // 1. If clicking on a drone, select it
    let closest = null;
    let bestDist = 30;
    for (const drone of state.drones) {
      const dist = Math.hypot(drone.x - x, drone.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        closest = drone;
      }
    }

    if (closest) {
      selectedDroneId = closest.id;
      SoundFX.play("select");
      spawnEffect(closest.x, closest.y, "#38bdf8", 6);
      updateSelectionUI();
      return;
    }

    // 2. Otherwise command the currently selected drone
    if (!gameStarted || isPaused) return;
    const selected = getSelectedDrone();
    if (!selected) return;

    // Check if player clicked a resource node
    const clickedRes = state.resources.find(
      (r) => Math.hypot(r.x - x, r.y - y) <= r.radius + 22
    );
    if (clickedRes && clickedRes.amount > 0) {
      selected.active = true;
      selected.targetResourceId = clickedRes.id;
      selected.missionState = "toResource";
      selected.task = `To ${clickedRes.label[0]}${clickedRes.label.slice(1).toLowerCase()}`;
      selected.destination = { x: clickedRes.x, y: clickedRes.y };
      SoundFX.play("select");
      spawnEffect(clickedRes.x, clickedRes.y, clickedRes.color, 6);
      updateSelectionUI();
      return;
    }

    // Check if player clicked HQ BASE -> Protect Base
    if (Math.hypot(state.base.x - x, state.base.y - y) <= state.base.radius + 14) {
      assignDroneTask(selected, "protect");
      SoundFX.play("select");
      spawnEffect(state.base.x, state.base.y, "#38bdf8", 6);
      return;
    }

    // Otherwise move selected drone directly to the clicked point
    selected.active = true;
    selected.missionState = "manual";
    selected.task = "Moving";
    selected.destination = { x, y };
    selected.arrived = false;
    SoundFX.play("select");
    spawnEffect(x, y, "#38bdf8", 6);
    updateSelectionUI();
  }

  /** Updates all drones (smooth movement, manual steering, protection orbit, bounds clamping). */
  function updateDrones(dtSec) {
    if (state.base.deliveryFlash > 0) {
      state.base.deliveryFlash = Math.max(0, state.base.deliveryFlash - dtSec * 2.2);
    }

    // Manual keyboard steering (WASD / Arrow keys) for the selected drone
    const selected = getSelectedDrone();
    if (selected && gameStarted && !isPaused) {
      let mx = 0;
      let my = 0;
      if (keysPressed.has("ArrowUp") || keysPressed.has("w")) my -= 1;
      if (keysPressed.has("ArrowDown") || keysPressed.has("s")) my += 1;
      if (keysPressed.has("ArrowLeft") || keysPressed.has("a")) mx -= 1;
      if (keysPressed.has("ArrowRight") || keysPressed.has("d")) mx += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        selected.active = true;
        selected.missionState = "manual";
        selected.task = "Manual";
        selected.destination = null;
        selected.x += (mx / len) * selected.speed * 1.15 * dtSec;
        selected.y += (my / len) * selected.speed * 1.15 * dtSec;
        selected.angle = Math.atan2(my, mx);
        selected.moving = true;
        updateSelectionUI();
      }
    }

    let defenders = 0;
    for (const drone of state.drones) {
      if (drone.active && drone.missionState === "protect") {
        defenders += 1;
        drone.orbitAngle = (drone.orbitAngle || 0) + dtSec * 1.15;
        const orbitR = state.base.radius * 1.52;
        const tx = state.base.x + Math.cos(drone.orbitAngle) * orbitR;
        const ty = state.base.y + Math.sin(drone.orbitAngle) * orbitR;
        drone.destination = { x: tx, y: ty };
      }
      moveDrone(drone, dtSec);
      clampDroneToWorld(drone);

      // Reliable proximity pickup & deposit (works for both auto-assigned and manual steering)
      if (drone.active && drone.missionState !== "protect") {
        if (drone.cargo === 0) {
          const hitRes = state.resources.find(
            (r) =>
              r.amount > 0 &&
              Collision.circleCircle(drone.x, drone.y, drone.radius + 8, r.x, r.y, r.radius + 8)
          );
          if (hitRes) {
            hitRes.amount = Math.max(0, hitRes.amount - 1);
            drone.cargo = 1;
            drone.cargoKind = hitRes.kind;
            drone.targetResourceId = hitRes.id;
            drone.missionState = "toBase";
            drone.task = "Returning";
            drone.destination = { x: state.base.x, y: state.base.y };
            drone.arrived = false;
            SoundFX.play("collect");
            spawnEffect(hitRes.x, hitRes.y, hitRes.color, 8);
          }
        } else if (
          drone.cargo > 0 &&
          Collision.circleCircle(
            drone.x,
            drone.y,
            drone.radius + 6,
            state.base.x,
            state.base.y,
            state.base.radius + 6
          )
        ) {
          depositToBase(drone.cargoKind, drone.cargo);
          drone.cargo = 0;
          drone.cargoKind = null;
          const nextRes = state.resources.find((r) => r.id === drone.targetResourceId && r.amount > 0);
          if (nextRes) {
            drone.missionState = "toResource";
            drone.task = `To ${nextRes.label[0]}${nextRes.label.slice(1).toLowerCase()}`;
            drone.destination = { x: nextRes.x, y: nextRes.y };
            drone.arrived = false;
          } else {
            drone.missionState = "idle";
            drone.task = "Complete";
            drone.destination = null;
          }
        }
      }
    }
    resolveAllCollisions();
    state.base.protected = defenders > 0;
  }

  /** Renders a single drone with its role-specific hull shape and status badge. */
  function drawDrone(drone, time) {
    const hoverY = drone.y + Math.sin(time * 0.003 + drone.phase) * (drone.active ? 5 : 2);
    const r = drone.radius;

    // Destination link line for active drones
    if (drone.active && drone.destination) {
      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(drone.x, hoverY);
      ctx.lineTo(drone.destination.x, drone.destination.y);
      ctx.stroke();
      ctx.restore();
    }

    // Selection ring for the currently selected drone
    if (drone.id === selectedDroneId) {
      ctx.save();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(drone.x, hoverY, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Soft ambient glow
    const glow = ctx.createRadialGradient(drone.x, hoverY, 2, drone.x, hoverY, r * 2.3);
    glow.addColorStop(0, drone.active ? drone.glowColor : "rgba(148, 163, 184, 0.2)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(drone.x, hoverY, r * 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Role-specific hull
    ctx.save();
    ctx.translate(drone.x, hoverY);
    ctx.rotate(Math.PI / 2 + drone.angle);
    ctx.globalAlpha = drone.active ? 1 : 0.55;
    ctx.fillStyle = drone.color;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    if (drone.type === "scout") {
      // Sleek delta wing
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 0.9, r * 0.85);
      ctx.lineTo(0, r * 0.45);
      ctx.lineTo(-r * 0.9, r * 0.85);
    } else if (drone.type === "harvester") {
      // Wide hexagonal utility drone
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = Math.cos(a) * r * 0.95;
        const py = Math.sin(a) * r * 0.95;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    } else {
      // Twin-pod carrier chassis
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.95, -r * 0.2);
      ctx.lineTo(r * 0.85, r * 0.9);
      ctx.lineTo(-r * 0.85, r * 0.9);
      ctx.lineTo(-r * 0.95, -r * 0.2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit / core dot
    ctx.fillStyle = "#ecfeff";
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, Math.max(2.2, r * 0.22), 0, Math.PI * 2);
    ctx.fill();

    // Thruster flame when moving
    if (drone.moving) {
      const flame = r * (0.45 + Math.sin(time * 0.03 + drone.phase) * 0.18);
      ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.72);
      ctx.lineTo(0, r * 0.72 + flame);
      ctx.lineTo(r * 0.24, r * 0.72);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Callsign & task label
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = drone.active ? "#e2e8f0" : "#94a3b8";
    ctx.fillText(
      drone.cargo > 0 ? `${drone.id} [+1]` : drone.id,
      drone.x,
      hoverY + r + 5
    );

    ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle =
      drone.missionState === "protect"
        ? "#38bdf8"
        : drone.active
          ? drone.color
          : "#64748b";
    ctx.fillText(drone.task.toUpperCase(), drone.x, hoverY + r + 17);
    ctx.restore();
  }

  /** Renders all drones in the fleet. */
  function drawDrones(drones, time) {
    for (const drone of drones) {
      drawDrone(drone, time);
    }
  }

  /** Returns the protection tier label based on active defensive drones. */
  function getProtectionStatus(defenderCount, collectorCount) {
    if (defenderCount === 0) return { label: "UNPROTECTED", color: "#f87171" };
    if (collectorCount === 0) return { label: "OVER-DEFENDED", color: "#fbbf24" };
    if (defenderCount === 1) return { label: "GUARDED", color: "#38bdf8" };
    return { label: "FORTIFIED", color: "#34d399" };
  }

  /** Updates protection status and hazards (abstract energy orbs drifting toward HQ BASE). */
  function updateHazards(dtSec) {
    state.hazardTimer -= dtSec;
    if (state.hazardTimer <= 0) {
      state.hazardTimer = hazardInterval;
      const baseSpeed = getLevelConfig().hazardSpeed || 62;
      const spawnY = 80 + Math.random() * (WORLD.height - 160);
      state.hazards.push({
        x: WORLD.width - 18,
        y: spawnY,
        radius: 8,
        speed: baseSpeed + Math.random() * 18,
      });
    }

    const defenders = state.drones.filter(
      (d) => d.active && d.missionState === "protect"
    );
    const collectors = state.drones.filter(
      (d) => d.active && (d.missionState === "toResource" || d.missionState === "toBase")
    );
    const prot = getProtectionStatus(defenders.length, collectors.length);
    if (protectionText) {
      protectionText.textContent = `${prot.label} (${defenders.length})`;
      protectionText.style.color = prot.color;
    }

    for (let i = state.hazards.length - 1; i >= 0; i--) {
      const h = state.hazards[i];
      const dx = state.base.x - h.x;
      const dy = state.base.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01) {
        h.x += (dx / dist) * h.speed * dtSec;
        h.y += (dy / dist) * h.speed * dtSec;
      }

      // Check interception by defensive drones orbiting the base
      let intercepted = false;
      for (const d of defenders) {
        if (Collision.circleCircle(d.x, d.y, d.radius + 18, h.x, h.y, h.radius)) {
          intercepted = true;
          break;
        }
      }
      if (intercepted) {
        updateScoreHUD(50 * currentLevel);
        SoundFX.play("intercept");
        spawnEffect(h.x, h.y, "#38bdf8", 10);
        state.hazards.splice(i, 1);
        continue;
      }

      // Hazard reaches the base
      if (Collision.circleCircle(state.base.x, state.base.y, state.base.radius, h.x, h.y, h.radius)) {
        const dmg = defenders.length === 0 ? 12 : defenders.length === 1 ? 5 : 2;
        updateBaseHealth(-dmg);
        spawnEffect(h.x, h.y, "#f87171", 12);
        state.hazards.splice(i, 1);
      }
    }
  }

  /** Draws abstract incoming hazards heading toward the base. */
  function drawHazards(hazards, time) {
    ctx.save();
    for (const h of hazards) {
      const pulse = 1 + Math.sin(time * 0.01 + h.x) * 0.15;
      const glow = ctx.createRadialGradient(h.x, h.y, 1, h.x, h.y, h.radius * 2.4);
      glow.addColorStop(0, "rgba(248, 113, 113, 0.7)");
      glow.addColorStop(1, "rgba(248, 113, 113, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * 2.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f87171";
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Draws a compact objective tracker with progress bars in the top-left corner. */
  function drawLevelObjectives() {
    const cfg = getLevelConfig();
    const defenders = state.drones.filter(
      (d) => d.active && d.missionState === "protect"
    ).length;
    const resRatio = Math.min(1, collectedResources.total / cfg.resourceGoal);
    const defRatio = Math.min(1, defenders / cfg.minDefenders);
    const step1Done = resRatio >= 1;
    const step2Done = defRatio >= 1;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.38)";
    ctx.lineWidth = 1;
    ctx.fillRect(22, 36, 260, 76);
    ctx.strokeRect(22, 36, 260, 76);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`LEVEL ${currentLevel} OBJECTIVES`, 32, 43);

    // Step 1 text + progress bar
    ctx.font = '600 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = step1Done ? "#34d399" : "#e2e8f0";
    ctx.fillText(
      `${step1Done ? "✓" : "○"} Collect ${Math.min(collectedResources.total, cfg.resourceGoal)}/${cfg.resourceGoal} resources`,
      32,
      58
    );
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fillRect(32, 72, 238, 5);
    ctx.fillStyle = step1Done ? "#34d399" : "#fbbf24";
    ctx.fillRect(32, 72, 238 * resRatio, 5);

    // Step 2 text + progress bar
    ctx.fillStyle = step2Done ? "#34d399" : "#e2e8f0";
    ctx.fillText(
      `${step2Done ? "✓" : "○"} Assign ${Math.min(defenders, cfg.minDefenders)}/${cfg.minDefenders} base defender(s)`,
      32,
      82
    );
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fillRect(32, 96, 238, 5);
    ctx.fillStyle = step2Done ? "#34d399" : "#38bdf8";
    ctx.fillRect(32, 96, 238 * defRatio, 5);
    ctx.restore();
  }

  /** Checks if the player has completed all objectives for the current level. */
  function checkLevelComplete() {
    if (!gameStarted || levelCompleted) return;
    const cfg = getLevelConfig();
    const q = cfg.quotas;
    const defenders = state.drones.filter(
      (d) => d.active && d.missionState === "protect"
    ).length;

    // One-time protection bonus (cannot be duplicated by toggling assignments)
    if (!defenseBonusAwarded && defenders >= cfg.minDefenders) {
      defenseBonusAwarded = true;
      updateScoreHUD(150 * currentLevel);
    }

    const quotasMet =
      collectedResources.solar >= q.solar &&
      collectedResources.ore >= q.ore &&
      collectedResources.data >= q.data;
    if (
      collectedResources.total >= cfg.resourceGoal &&
      quotasMet &&
      defenders >= cfg.minDefenders &&
      state.base.health > 0
    ) {
      levelCompleted = true;
      gameStarted = false;
      completedLevels[currentLevel] = true;
      if (LEVELS[currentLevel + 1] && unlockedLevel < currentLevel + 1) {
        unlockedLevel = currentLevel + 1;
      }
      saveProgress();
      renderLevelSelect();
      SoundFX.play("complete");
      spawnEffect(state.base.x, state.base.y, "#34d399", 18);
      const timeBonus = Math.round(remainingTime * 5);
      const hpBonus = Math.round(state.base.health * 3);
      updateScoreHUD(timeBonus + hpBonus);
      const titleEl = levelCompleteOverlay?.querySelector(".menu-title");
      if (titleEl) {
        titleEl.textContent = LEVELS[currentLevel + 1]
          ? `LEVEL ${currentLevel} COMPLETE`
          : "VICTORY — FLEET COMPLETE";
      }
      if (completeSummary) {
        completeSummary.textContent = `Final Score: ${score} (Time +${timeBonus}, HP +${hpBonus}) • Resources: ${collectedResources.total} • Base HP: ${Math.round(
          (state.base.health / state.base.maxHealth) * 100
        )}%`;
      }
      if (btnNextLevel) {
        btnNextLevel.classList.toggle("hidden", !LEVELS[currentLevel + 1]);
      }
      if (levelCompleteOverlay) levelCompleteOverlay.classList.remove("hidden");
      statusText.textContent = `LEVEL ${currentLevel} COMPLETE`;
    }
  }

  /** Toggles pause/resume without losing current timer or simulation state. */
  function togglePause() {
    if (!gameStarted || levelCompleted) return;
    isPaused = !isPaused;
    if (btnPause) btnPause.textContent = isPaused ? "Resume" : "Pause";
    if (pauseOverlay) pauseOverlay.classList.toggle("hidden", !isPaused);
    statusText.textContent = isPaused ? "PAUSED" : `LEVEL ${currentLevel} ACTIVE`;
  }

  /** Renders all environment layers in depth order. */
  function render(time) {
    drawBackground(time);
    drawNavigationPaths(state.routes, time);
    drawResourceZones(state.resourceZones, time);
    drawBase(state.base, time);
    drawObstacles(state.obstacles);
    drawResources(state.resources, time);
    drawHazards(state.hazards, time);
    drawEffects(state.effects);
    drawDrones(state.drones, time);
    if (gameStarted || levelCompleted) drawLevelObjectives();
  }

  /** Animates dynamic obstacles (such as the Level 2 moving STORM hazard). */
  function updateObstacles(dtSec) {
    for (const obs of state.obstacles) {
      if (!obs.moving) continue;
      obs.phase = (obs.phase || 0) + dtSec * obs.freq;
      obs.y = obs.baseY + Math.sin(obs.phase) * obs.amp;
      obs.y = Math.max(24, Math.min(WORLD.height - obs.h - 24, obs.y));
    }
  }

  /** Checks failure conditions (base destroyed or timer expired). */
  function checkGameOver() {
    if (!gameStarted || levelCompleted) return;
    let reason = null;
    if (state.base.health <= 0) {
      reason = "HQ BASE DESTROYED";
    } else if (remainingTime <= 0) {
      reason = "TIME EXPIRED";
    }
    if (!reason) return;

    gameStarted = false;
    isPaused = false;
    SoundFX.tone(190, 0.35, "sawtooth", 0.08);
    if (gameOverTitle) gameOverTitle.textContent = reason;
    if (gameOverSummary) {
      gameOverSummary.textContent = `Level ${currentLevel} Failed • Final Score: ${score} • Resources: ${collectedResources.total}/${getLevelConfig().resourceGoal}`;
    }
    if (gameOverOverlay) gameOverOverlay.classList.remove("hidden");
    statusText.textContent = reason;
  }

  /** Updates all simulation state cleanly before rendering. */
  function update(dtSec) {
    if (!gameStarted || isPaused) return;
    updateTimerHUD(dtSec);
    updateObstacles(dtSec);
    updateDrones(dtSec);
    updateHazards(dtSec);
    updateEffects(dtSec);
    updateActiveDronesHUD();
    checkGameOver();
    checkLevelComplete();
  }

  function gameLoop(now) {
    const dt = now - lastTime;
    lastTime = now;
    // Clamp delta time so tab switches do not cause drones to teleport
    const dtSec = Math.min(dt, 100) / 1000;

    update(dtSec);
    render(now);

    frameCount += 1;
    fpsTimer += dt;
    if (fpsTimer >= 500) {
      const fps = Math.round((frameCount * 1000) / fpsTimer);
      fpsCounter.textContent = `FPS: ${fps}`;
      const movingCount = state.drones.filter((d) => d.moving).length;
      statusText.textContent =
        movingCount > 0
          ? `${movingCount} DRONE${movingCount > 1 ? "S" : ""} EN ROUTE`
          : "ALL ACTIVE DRONES AT TARGET";
      frameCount = 0;
      fpsTimer = 0;
    }

    requestAnimationFrame(gameLoop);
  }

  /** Shows a specific sub-panel inside the main menu overlay. */
  function showMenuPanel(panel) {
    if (!menuMain || !menuInstructions || !menuSettings) return;
    menuMain.classList.toggle("hidden", panel !== "main");
    if (menuLevels) menuLevels.classList.toggle("hidden", panel !== "levels");
    menuInstructions.classList.toggle("hidden", panel !== "instructions");
    menuSettings.classList.toggle("hidden", panel !== "settings");
    if (panel === "levels") renderLevelSelect();
  }

  /** Applies level-specific resource locations, obstacles, and routes. */
  function applyLevelLayout(levelNum) {
    if (levelNum >= 4) {
      state.resourceZones = [
        { id: "SECTOR A", x: 785, y: 105, radius: 46, color: "#38bdf8" },
        { id: "SECTOR B", x: 860, y: 230, radius: 46, color: "#34d399" },
        { id: "SECTOR C", x: 815, y: 380, radius: 46, color: "#fbbf24" },
        { id: "SECTOR D", x: 660, y: 455, radius: 44, color: "#c084fc" },
      ];
      state.resources = [
        { id: "R-A", kind: "data", label: "DATA", x: 785, y: 105, radius: 13, amount: 6, maxAmount: 6, phase: 0.4, color: "#38bdf8" },
        { id: "R-B", kind: "solar", label: "SOLAR", x: 860, y: 230, radius: 14, amount: 6, maxAmount: 6, phase: 1.8, color: "#34d399" },
        { id: "R-C", kind: "ore", label: "ORE", x: 815, y: 380, radius: 14, amount: 6, maxAmount: 6, phase: 3.1, color: "#fbbf24" },
        { id: "R-D", kind: "data", label: "CORE", x: 660, y: 455, radius: 13, amount: 6, maxAmount: 6, phase: 4.2, color: "#c084fc" },
      ];
      state.obstacles = [
        { x: 320, y: 85, w: 60, h: 100, label: "WALL-01" },
        { x: 345, y: 365, w: 64, h: 90, label: "WALL-02" },
        { x: 435, y: 165, w: 54, h: 58, label: "STORM-1", moving: true, baseY: 165, amp: 85, freq: 1.85, phase: 0 },
        { x: 545, y: 270, w: 56, h: 58, label: "STORM-2", moving: true, baseY: 270, amp: 120, freq: 1.55, phase: 1.8 },
        { x: 655, y: 210, w: 52, h: 56, label: "STORM-3", moving: true, baseY: 210, amp: 95, freq: 1.7, phase: 3.6 },
      ];
    } else if (levelNum === 3) {
      state.resourceZones = [
        { id: "SECTOR A", x: 760, y: 110, radius: 46, color: "#38bdf8" },
        { id: "SECTOR B", x: 850, y: 235, radius: 48, color: "#34d399" },
        { id: "SECTOR C", x: 805, y: 385, radius: 48, color: "#fbbf24" },
        { id: "SECTOR D", x: 645, y: 455, radius: 44, color: "#c084fc" },
      ];
      state.resources = [
        { id: "R-A", kind: "data", label: "DATA", x: 760, y: 110, radius: 13, amount: 5, maxAmount: 5, phase: 0.4, color: "#38bdf8" },
        { id: "R-B", kind: "solar", label: "SOLAR", x: 850, y: 235, radius: 14, amount: 5, maxAmount: 5, phase: 1.8, color: "#34d399" },
        { id: "R-C", kind: "ore", label: "ORE", x: 805, y: 385, radius: 14, amount: 6, maxAmount: 6, phase: 3.1, color: "#fbbf24" },
        { id: "R-D", kind: "data", label: "CORE", x: 645, y: 455, radius: 13, amount: 5, maxAmount: 5, phase: 4.2, color: "#c084fc" },
      ];
      state.obstacles = [
        { x: 335, y: 90, w: 62, h: 105, label: "WALL-01" },
        { x: 445, y: 205, w: 80, h: 68, label: "ROCK-02" },
        { x: 355, y: 355, w: 68, h: 92, label: "WALL-03" },
        { x: 585, y: 120, w: 54, h: 58, label: "STORM-1", moving: true, baseY: 160, amp: 70, freq: 1.65, phase: 0.2 },
        { x: 545, y: 325, w: 58, h: 58, label: "STORM-2", moving: true, baseY: 325, amp: 85, freq: 1.45, phase: 2.1 },
      ];
    } else if (levelNum === 2) {
      state.resourceZones = [
        { id: "SECTOR A", x: 765, y: 120, radius: 48, color: "#38bdf8" },
        { id: "SECTOR B", x: 830, y: 245, radius: 50, color: "#34d399" },
        { id: "SECTOR C", x: 780, y: 375, radius: 50, color: "#fbbf24" },
        { id: "SECTOR D", x: 645, y: 445, radius: 46, color: "#c084fc" },
      ];
      state.resources = [
        { id: "R-A", kind: "data", label: "DATA", x: 765, y: 120, radius: 13, amount: 4, maxAmount: 4, phase: 0.4, color: "#38bdf8" },
        { id: "R-B", kind: "solar", label: "SOLAR", x: 830, y: 245, radius: 14, amount: 5, maxAmount: 5, phase: 1.8, color: "#34d399" },
        { id: "R-C", kind: "ore", label: "ORE", x: 780, y: 375, radius: 14, amount: 5, maxAmount: 5, phase: 3.1, color: "#fbbf24" },
        { id: "R-D", kind: "data", label: "CORE", x: 645, y: 445, radius: 13, amount: 4, maxAmount: 4, phase: 4.2, color: "#c084fc" },
      ];
      state.obstacles = [
        { x: 350, y: 100, w: 66, h: 112, label: "WALL-01" },
        { x: 465, y: 215, w: 86, h: 72, label: "ROCK-02" },
        { x: 375, y: 345, w: 74, h: 98, label: "WALL-03" },
        { x: 600, y: 170, w: 56, h: 68, label: "DEBRIS" },
        { x: 540, y: 310, w: 62, h: 62, label: "STORM", moving: true, baseY: 310, amp: 85, freq: 1.4, phase: 0 },
      ];
      state.routes = [
        {
          name: "Route A",
          color: "rgba(56, 189, 248, 0.45)",
          points: [
            { x: 185, y: 248 },
            { x: 295, y: 170 },
            { x: 475, y: 82 },
            { x: 645, y: 88 },
            { x: 720, y: 120 },
          ],
        },
        {
          name: "Route B",
          color: "rgba(52, 211, 153, 0.42)",
          points: [
            { x: 185, y: 270 },
            { x: 325, y: 270 },
            { x: 445, y: 312 },
            { x: 605, y: 285 },
            { x: 780, y: 245 },
          ],
        },
        {
          name: "Route C",
          color: "rgba(251, 191, 36, 0.4)",
          points: [
            { x: 185, y: 292 },
            { x: 300, y: 390 },
            { x: 465, y: 470 },
            { x: 600, y: 445 },
            { x: 730, y: 375 },
          ],
        },
      ];
    } else {
      state.resourceZones = [
        { id: "SECTOR A", x: 775, y: 145, radius: 52, color: "#fbbf24" },
        { id: "SECTOR B", x: 815, y: 275, radius: 56, color: "#fbbf24" },
        { id: "SECTOR C", x: 755, y: 405, radius: 52, color: "#fbbf24" },
      ];
      state.resources = [
        { id: "R-A", kind: "data", label: "DATA", x: 775, y: 145, radius: 13, amount: 4, maxAmount: 4, phase: 0.4, color: "#38bdf8" },
        { id: "R-B", kind: "solar", label: "SOLAR", x: 815, y: 275, radius: 14, amount: 5, maxAmount: 5, phase: 1.8, color: "#34d399" },
        { id: "R-C", kind: "ore", label: "ORE", x: 755, y: 405, radius: 14, amount: 6, maxAmount: 6, phase: 3.1, color: "#fbbf24" },
      ];
      state.obstacles = [
        { x: 355, y: 110, w: 68, h: 110, label: "WALL-01" },
        { x: 470, y: 225, w: 88, h: 72, label: "ROCK-02" },
        { x: 380, y: 345, w: 76, h: 96, label: "WALL-03" },
        { x: 605, y: 175, w: 54, h: 64, label: "DEBRIS" },
      ];
    }
  }

  /** Connects the Play button to gameplay initialization. */
  function startGame(levelNum = currentLevel) {
    currentLevel = levelNum;
    applyLevelLayout(currentLevel);
    const cfg = getLevelConfig();
    if (difficultySelect) {
      const diff = difficultySelect.value;
      const mult = diff === "easy" ? 1.35 : diff === "hard" ? 0.7 : 1;
      hazardInterval = cfg.hazardInterval * mult;
    } else {
      hazardInterval = cfg.hazardInterval;
    }
    if (effectsToggle) {
      effectsEnabled = effectsToggle.checked;
    }
    if (phaseBadge) phaseBadge.textContent = `PHASE 27 • LVL ${currentLevel}`;
    score = 0;
    defenseBonusAwarded = false;
    isPaused = false;
    if (btnPause) btnPause.textContent = "Pause";
    if (pauseOverlay) pauseOverlay.classList.add("hidden");
    if (gameOverOverlay) gameOverOverlay.classList.add("hidden");
    remainingTime = cfg.timeLimit;
    if (timerText) {
      timerText.textContent = formatTime(remainingTime);
      timerText.style.color = "#e2e8f0";
    }
    levelCompleted = false;
    state.base.health = state.base.maxHealth;
    state.base.storage = 0;
    state.hazards.length = 0;
    state.effects.length = 0;
    state.hazardTimer = 2.0;
    for (const r of state.resources) r.amount = r.maxAmount;
    updateBaseHealth(0);
    updateScoreHUD(0);
    initFleet();
    updateSelectionUI();
    updateActiveDronesHUD();
    gameStarted = true;
    if (menuOverlay) menuOverlay.classList.add("hidden");
    if (levelCompleteOverlay) levelCompleteOverlay.classList.add("hidden");
    statusText.textContent = `LEVEL ${currentLevel} ACTIVE`;
  }

  function init() {
    loadProgress();
    renderLevelSelect();
    initFleet();
    resizeCanvas();
    updateSelectionUI();
    updateActiveDronesHUD();
    window.addEventListener("resize", resizeCanvas);
    canvas.addEventListener("click", handleCanvasClick);
    if (btnCollect) {
      btnCollect.addEventListener("click", () => assignDroneTask(getSelectedDrone(), "collect"));
    }
    if (btnProtect) {
      btnProtect.addEventListener("click", () => assignDroneTask(getSelectedDrone(), "protect"));
    }
    if (btnPause) btnPause.addEventListener("click", togglePause);
    if (btnReset) btnReset.addEventListener("click", () => startGame(currentLevel));
    if (btnResumeOverlay) btnResumeOverlay.addEventListener("click", togglePause);
    if (btnRestartOverlay) btnRestartOverlay.addEventListener("click", () => startGame(currentLevel));
    if (btnPauseMenu) {
      btnPauseMenu.addEventListener("click", () => {
        gameStarted = false;
        isPaused = false;
        if (pauseOverlay) pauseOverlay.classList.add("hidden");
        if (btnPause) btnPause.textContent = "Pause";
        showMenuPanel("main");
        if (menuOverlay) menuOverlay.classList.remove("hidden");
        statusText.textContent = "AWAITING LAUNCH";
      });
    }
    if (btnTryAgain) btnTryAgain.addEventListener("click", () => startGame(currentLevel));
    if (btnGameOverMenu) {
      btnGameOverMenu.addEventListener("click", () => {
        gameStarted = false;
        isPaused = false;
        if (gameOverOverlay) gameOverOverlay.classList.add("hidden");
        showMenuPanel("main");
        if (menuOverlay) menuOverlay.classList.remove("hidden");
        statusText.textContent = "AWAITING LAUNCH";
      });
    }
    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (k === "escape" || k === "p") {
        togglePause();
        return;
      }
      if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        e.preventDefault();
        keysPressed.add(e.key);
        return;
      }
      if (["w", "a", "s", "d"].includes(k)) {
        keysPressed.add(k);
        return;
      }
      if (["1", "2", "3", "4"].includes(k)) {
        const idx = Number(k) - 1;
        if (state.drones[idx]) {
          selectedDroneId = state.drones[idx].id;
          SoundFX.play("select");
          updateSelectionUI();
        }
        return;
      }
      if (k === "c" && gameStarted && !isPaused) {
        assignDroneTask(getSelectedDrone(), "collect");
      } else if (k === "e" && gameStarted && !isPaused) {
        assignDroneTask(getSelectedDrone(), "protect");
      }
    });
    window.addEventListener("keyup", (e) => {
      keysPressed.delete(e.key);
      keysPressed.delete(e.key.toLowerCase());
    });
    if (btnPlay) btnPlay.addEventListener("click", () => startGame(unlockedLevel));
    if (btnLevels) btnLevels.addEventListener("click", () => showMenuPanel("levels"));
    if (btnBackFromLevels) btnBackFromLevels.addEventListener("click", () => showMenuPanel("main"));
    if (btnInstructions) btnInstructions.addEventListener("click", () => showMenuPanel("instructions"));
    if (btnSettings) btnSettings.addEventListener("click", () => showMenuPanel("settings"));
    if (btnBackFromInstructions) btnBackFromInstructions.addEventListener("click", () => showMenuPanel("main"));
    if (btnBackFromSettings) btnBackFromSettings.addEventListener("click", () => showMenuPanel("main"));
    if (btnNextLevel) btnNextLevel.addEventListener("click", () => startGame(currentLevel + 1));
    if (btnReplay) btnReplay.addEventListener("click", () => startGame(currentLevel));
    if (btnReturnMenu) {
      btnReturnMenu.addEventListener("click", () => {
        gameStarted = false;
        levelCompleted = false;
        if (levelCompleteOverlay) levelCompleteOverlay.classList.add("hidden");
        showMenuPanel("main");
        if (menuOverlay) menuOverlay.classList.remove("hidden");
        statusText.textContent = "AWAITING LAUNCH";
      });
    }
    statusText.textContent = "AWAITING LAUNCH";
    requestAnimationFrame(gameLoop);
  }

  init();
})();
