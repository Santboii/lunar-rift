# Lunar Rift Architecture

## High-Level Overview

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Controls  │────▶│     Game     │────▶│   Renderer  │
│  (Keyboard/ │     │  (Main Loop) │     │  (Three.js) │
│   Gesture)  │     └──────────────┘     └─────────────┘
└─────────────┘            │
       ▲                   ▼
       │         ┌──────────────────┐
       │         │  Ship / City /   │
       │         │  ParticleSystem  │
       │         └──────────────────┘
┌──────┴──────┐
│  MediaPipe  │
│   Hands     │
└─────────────┘
```

## Core Classes

### `Game.ts`
The main orchestrator. Handles:
- Scene setup (camera, lights, renderer)
- Game loop (`update` method)
- State management (start, playing, gameover)
- Post-processing (bloom)
- Collision detection

### `Ship.ts`
Player-controlled spaceship:
- Physics: velocity, rotation, boost mechanics
- Visual: mesh construction, engine glow
- Exposes `getEnginePositions()` for particle emission

### `Controls.ts`
Input abstraction layer:
- Merges keyboard and gesture inputs
- Keyboard always overrides gesture
- Manages `GestureControls` initialization

### `GestureControls.ts`
MediaPipe Hands integration:
- Webcam capture and hand landmark detection
- Maps wrist position → yaw/pitch
- Hand rotation → roll
- Finger states → boost/brake gestures
- Active zone detection (hand must be near center)

### `ParticleSystem.ts`
High-performance particle effects:
- Pre-allocated particle pool (500 particles)
- Buffer-based geometry for single draw call
- Engine trail emission with boost intensity

### `City.ts`
Procedural cityscape:
- **InstancedMesh** for buildings (4 draw calls total)
- Collision boxes for building detection
- Rooftop neon accents

### `HUD.ts`
UI overlay:
- Speed, distance, shields, energy
- Gesture mode indicator
- Center steering ring/dot

## Data Flow

```
1. Input Phase:
   Keyboard Events ──┐
                     ├──▶ Controls.update() ──▶ InputState
   MediaPipe Hands ──┘

2. Update Phase:
   InputState ──▶ Ship.setInput() ──▶ Ship.update()
                                          │
   Ship Position ──▶ City.update() ◀──────┘
                 ──▶ ParticleSystem.emit()
                 ──▶ Collision Check

3. Render Phase:
   Scene ──▶ EffectComposer ──▶ BloomPass ──▶ Canvas
```

## Performance Considerations

| Optimization | Before | After |
|--------------|--------|-------|
| Building draw calls | ~1600 | 4 |
| Particle allocation | Per-frame | Pooled |
| Star count | 6500 | 3300 |
| Sphere segments | 64 | 32 |
