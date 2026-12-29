/**
 * Drone Fleet — Phase 2: Canvas Setup
 * Single-screen, DPR-aware HTML5 Canvas 2D rendering architecture
 * with organized drawing functions for background, base, obstacles,
 * resources, and drones.
 */

(() => {
  const canvas = document.getElementById("gameCanvas");
  const viewport = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const fpsCounter = document.getElementById("fpsCounter");
  const statusText = document.getElementById("statusText");

  // Logical game world dimensions (16:9 aspect ratio)
  const WORLD = {
    width: 960,
    height: 540,
    aspectRatio: 16 / 9,
  };

  // Sample scene entities for rendering verification
  const state = {
    base: {
      x: 130,
      y: WORLD.height / 2,
      radius: 44,
      color: "#34d399",
    },
    obstacles: [
      { x: 430, y: 170, w: 68, h: 90, label: "OBS-1" },
      { x: 560, y: 310, w: 84, h: 64, label: "OBS-2" },
    ],
    resources: [
      { x: 760, y: 150, radius: 13, phase: 0.4, color: "#fbbf24" },
      { x: 820, y: 280, radius: 13, phase: 1.8, color: "#fbbf24" },
      { x: 740, y: 410, radius: 13, phase: 3.1, color: "#fbbf24" },
    ],
    drones: [
      { x: 255, y: 215, radius: 13, phase: 0, color: "#38bdf8" },
      { x: 295, y: 270, radius: 15, phase: 1.2, color: "#38bdf8" },
      { x: 255, y: 325, radius: 13, phase: 2.4, color: "#38bdf8" },
    ],
  };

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

    // Scale context so all drawing uses logical WORLD coordinates
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Draws the arena background and subtle tactical grid. */
  function drawBackground(time) {
    ctx.fillStyle = "#060a12";
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    const gridSize = 40;
    const offsetY = (time * 0.012) % gridSize;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = 0; x <= WORLD.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.height);
    }
    for (let y = offsetY; y <= WORLD.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
    }
    ctx.stroke();

    // Arena border frame
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, WORLD.width - 24, WORLD.height - 24);
  }

  /** Draws the home base station and docking zone. */
  function drawBase(base, time) {
    const pulse = 1 + Math.sin(time * 0.0025) * 0.06;

    // Docking perimeter
    ctx.save();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 1.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core structure
    const glow = ctx.createRadialGradient(
      base.x,
      base.y,
      6,
      base.x,
      base.y,
      base.radius * 1.3
    );
    glow.addColorStop(0, "rgba(52, 211, 153, 0.35)");
    glow.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = base.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("BASE", base.x, base.y);
    ctx.restore();
  }

  /** Draws static obstacles in the arena. */
  function drawObstacles(obstacles) {
    ctx.save();
    for (const obs of obstacles) {
      ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2;

      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Hazard diagonal stripe hint
      ctx.strokeStyle = "rgba(248, 113, 113, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(obs.x + 6, obs.y + obs.h - 6);
      ctx.lineTo(obs.x + obs.w - 6, obs.y + 6);
      ctx.stroke();

      ctx.fillStyle = "#fca5a5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
    }
    ctx.restore();
  }

  /** Draws collectible resource nodes. */
  function drawResources(resources, time) {
    ctx.save();
    for (const res of resources) {
      const bob = Math.sin(time * 0.004 + res.phase) * 3;
      const y = res.y + bob;

      const glow = ctx.createRadialGradient(res.x, y, 2, res.x, y, res.radius * 2.2);
      glow.addColorStop(0, "rgba(251, 191, 36, 0.4)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(res.x, y, res.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Diamond resource icon
      ctx.fillStyle = res.color;
      ctx.beginPath();
      ctx.moveTo(res.x, y - res.radius);
      ctx.lineTo(res.x + res.radius, y);
      ctx.lineTo(res.x, y + res.radius);
      ctx.lineTo(res.x - res.radius, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /** Draws the drone fleet. */
  function drawDrones(drones, time) {
    for (const drone of drones) {
      const hoverY = drone.y + Math.sin(time * 0.003 + drone.phase) * 6;

      const glow = ctx.createRadialGradient(
        drone.x,
        hoverY,
        2,
        drone.x,
        hoverY,
        drone.radius * 2.2
      );
      glow.addColorStop(0, "rgba(56, 189, 248, 0.35)");
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(drone.x, hoverY, drone.radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(drone.x, hoverY);
      ctx.rotate(Math.PI / 2); // Face right toward the resource zone
      ctx.fillStyle = drone.color;
      ctx.beginPath();
      ctx.moveTo(0, -drone.radius);
      ctx.lineTo(drone.radius * 0.9, drone.radius * 0.8);
      ctx.lineTo(0, drone.radius * 0.45);
      ctx.lineTo(-drone.radius * 0.9, drone.radius * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Renders all layers in order. */
  function render(time) {
    drawBackground(time);
    drawBase(state.base, time);
    drawObstacles(state.obstacles);
    drawResources(state.resources, time);
    drawDrones(state.drones, time);
  }

  function gameLoop(now) {
    const dt = now - lastTime;
    lastTime = now;

    render(now);

    frameCount += 1;
    fpsTimer += dt;
    if (fpsTimer >= 500) {
      const fps = Math.round((frameCount * 1000) / fpsTimer);
      fpsCounter.textContent = `FPS: ${fps}`;
      frameCount = 0;
      fpsTimer = 0;
    }

    requestAnimationFrame(gameLoop);
  }

  function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    statusText.textContent = "CANVAS READY (PHASE 2)";
    requestAnimationFrame(gameLoop);
  }

  init();
})();
