# Drone Fleet

A 2D tactical browser game built with HTML5 Canvas, CSS3, and vanilla JavaScript.

## Description

**Drone Fleet** puts you in command of an autonomous squad of aerial drones navigating dynamic airspace. Phase 1 establishes the clean project structure, connected core files, organized asset folders, and a live HTML5 Canvas 2D rendering loop ready for gameplay systems.

## Objectives

- Command and coordinate a fleet of drones smoothly across a 2D arena.
- Maintain clean separation of game logic, styles, markup, and media resources.
- Build a scalable HTML5 Canvas 2D foundation ready for movement, collisions, enemies, scoring, and sound effects in future phases.

## Technology Stack

- **HTML5** — Document structure and `<canvas>` 2D rendering surface
- **CSS3** — Responsive layout, dark tactical styling, and HUD presentation
- **JavaScript (ES6+)** — Game loop (`requestAnimationFrame`), state management, and Canvas 2D drawing

## Project Structure

```text
.
├── index.html       # Main entry point connecting CSS, Canvas, and JS
├── style.css        # Layout and visual styling
├── script.js        # Core Canvas 2D initialization and animation loop
├── README.md        # Project overview and documentation
├── assets/          # General game assets (audio, fonts, etc.)
├── images/          # Backgrounds, UI graphics, and static images
├── sprites/         # Drone, obstacle, and effect sprite sheets
└── resources/       # Additional game data and configuration resources
```

## Running the Project

Open `index.html` directly in any modern web browser, or serve the folder with a local static server (such as VS Code Live Server) to preview the live Canvas 2D environment.
