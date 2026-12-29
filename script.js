/**
 * Drone Fleet — Phase 1: Project Initialization
 * Sets up the HTML5 Canvas 2D rendering loop and basic scene verification.
 */

(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const fpsCounter = document.getElementById("fpsCounter");
  const statusText = document.getElementById("statusText");

  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  // Placeholder drone formation to verify live 2D rendering
  const drones = [
    { x: 320, y: 270, radius: 14, phase: 0, color: "#38bdf8" },
    { x: 480, y: 230, radius: 18, phase: 1.4, color: "#34d399" },
    { x: 640, y: 270, radius: 14, phase: 2.8, color: "#38bdf8" },
  ];

  let lastTime = performance.now();
  let fpsTimer = 0;
  let frameCount = 0;

  function drawBackground(time) {
    ctx.fillStyle = "#060a12";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle tactical grid
    const gridSize = 40;
    const offsetY = (time * 0.015) % gridSize;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = 0; x <= LOGICAL_WIDTH; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
    }
    for (let y = offsetY; y <= LOGICAL_HEIGHT; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
    }
    ctx.stroke();
  }

  function drawDrone(drone, time) {
    const hoverY = drone.y + Math.sin(time * 0.003 + drone.phase) * 10;

    // Soft glow
    const glow = ctx.createRadialGradient(
      drone.x,
      hoverY,
      2,
      drone.x,
      hoverY,
      drone.radius * 2.4
    );
    glow.addColorStop(0, "rgba(56, 189, 248, 0.35)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(drone.x, hoverY, drone.radius * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Drone triangle hull
    ctx.save();
    ctx.translate(drone.x, hoverY);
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

  function drawOverlay() {
    ctx.textAlign = "center";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = '700 28px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("DRONE FLEET", LOGICAL_WIDTH / 2, 110);

    ctx.fillStyle = "#94a3b8";
    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Phase 1 Initialized — HTML5 Canvas 2D Loop Active",
      LOGICAL_WIDTH / 2,
      140
    );
  }

  function render(time) {
    drawBackground(time);
    for (const drone of drones) {
      drawDrone(drone, time);
    }
    drawOverlay();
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
    canvas.width = LOGICAL_WIDTH;
    canvas.height = LOGICAL_HEIGHT;
    statusText.textContent = "SYSTEM ONLINE";
    requestAnimationFrame(gameLoop);
  }

  init();
})();
