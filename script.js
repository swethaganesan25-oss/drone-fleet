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

  // Logical game world dimensions (16:9 aspect ratio)
  const WORLD = {
    width: 960,
    height: 540,
    aspectRatio: 16 / 9,
  };

  // Strategy map layout
  const state = {
    base: {
      x: 135,
      y: WORLD.height / 2,
      radius: 46,
      color: "#34d399",
    },
    resourceZones: [
      { id: "SECTOR A", x: 775, y: 145, radius: 52, color: "#fbbf24" },
      { id: "SECTOR B", x: 815, y: 275, radius: 56, color: "#fbbf24" },
      { id: "SECTOR C", x: 755, y: 405, radius: 52, color: "#fbbf24" },
    ],
    resources: [
      { x: 760, y: 135, radius: 11, phase: 0.4, color: "#fbbf24" },
      { x: 792, y: 158, radius: 9, phase: 1.1, color: "#fde68a" },
      { x: 808, y: 262, radius: 12, phase: 1.8, color: "#fbbf24" },
      { x: 832, y: 288, radius: 9, phase: 2.5, color: "#fde68a" },
      { x: 742, y: 396, radius: 11, phase: 3.1, color: "#fbbf24" },
      { x: 770, y: 416, radius: 9, phase: 3.8, color: "#fde68a" },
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
    drones: [
      { x: 250, y: 210, radius: 12, phase: 0, angle: -0.35, color: "#38bdf8" },
      { x: 280, y: 270, radius: 14, phase: 1.2, angle: 0, color: "#34d399" },
      { x: 250, y: 330, radius: 12, phase: 2.4, angle: 0.45, color: "#38bdf8" },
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

  /** Draws the home command base station and docking zone. */
  function drawBase(base, time) {
    const pulse = 1 + Math.sin(time * 0.0025) * 0.05;

    ctx.save();
    // Outer docking ring
    ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
    ctx.lineWidth = 2;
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
      base.radius * 1.4
    );
    glow.addColorStop(0, "rgba(52, 211, 153, 0.32)");
    glow.addColorStop(1, "rgba(52, 211, 153, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(base.x, base.y, base.radius * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Hexagonal command hub
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = base.color;
    ctx.lineWidth = 2.5;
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

    ctx.fillStyle = "#ecfdf5";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("HQ BASE", base.x, base.y);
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

      // Border
      ctx.strokeStyle = "rgba(248, 113, 113, 0.78)";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Label
      ctx.fillStyle = "#fca5a5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
    }
    ctx.restore();
  }

  /** Draws collectible resource nodes inside collection zones. */
  function drawResources(resources, time) {
    ctx.save();
    for (const res of resources) {
      const bob = Math.sin(time * 0.004 + res.phase) * 2.5;
      const y = res.y + bob;

      const glow = ctx.createRadialGradient(res.x, y, 2, res.x, y, res.radius * 2.3);
      glow.addColorStop(0, "rgba(251, 191, 36, 0.45)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(res.x, y, res.radius * 2.3, 0, Math.PI * 2);
      ctx.fill();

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

  /** Draws the drone fleet ready for deployment. */
  function drawDrones(drones, time) {
    for (const drone of drones) {
      const hoverY = drone.y + Math.sin(time * 0.003 + drone.phase) * 5;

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
      ctx.rotate(Math.PI / 2 + drone.angle);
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

  /** Renders all environment layers in depth order. */
  function render(time) {
    drawBackground(time);
    drawNavigationPaths(state.routes, time);
    drawResourceZones(state.resourceZones, time);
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
    statusText.textContent = "ENVIRONMENT ONLINE";
    requestAnimationFrame(gameLoop);
  }

  init();
})();
