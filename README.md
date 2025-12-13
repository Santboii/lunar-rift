# Lunar Rift 🚀

A gesture-controlled 3D space flight game built with Three.js and MediaPipe Hands.

![Lunar Rift](https://img.shields.io/badge/Three.js-black?style=flat&logo=three.js) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)

## Features

- **Gesture Controls** - Control your ship using hand movements via webcam
- **Keyboard Controls** - Traditional WASD/Arrow key support
- **Particle Effects** - Engine trails that intensify during boost
- **Procedural City** - Fly through a neon-lit cyberpunk cityscape
- **Space Environment** - Starfield, planets, and bloom effects

## Controls

### Keyboard
| Key | Action |
|-----|--------|
| W / ↑ | Pitch Up |
| S / ↓ | Pitch Down |
| A / ← | Yaw Left |
| D / → | Yaw Right |
| Q | Roll Left |
| E | Roll Right |
| Shift | Boost |
| Space | Brake |

### Gesture Mode
Press **G** to enable gesture controls, then:
- Move hand **up/down** → Pitch
- Move hand **left/right** → Yaw
- Tilt hand → Roll
- **Closed fist** → Boost
- **Spread fingers** → Brake
- Press **H** to toggle webcam preview

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Tech Stack

- **Three.js** - 3D rendering with bloom post-processing
- **MediaPipe Hands** - Real-time hand tracking
- **TypeScript** - Type-safe development
- **Vite** - Fast build tooling

## Performance

- **InstancedMesh** for buildings (4 draw calls vs hundreds)
- **Particle pooling** for zero garbage collection
- **Optimized geometry** with reduced polygon counts

## License

MIT
