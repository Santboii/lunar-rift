import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Ship } from './Ship';
import { City } from './City';
import { Controls } from './Controls';
import { HUD } from './HUD';
import { ParticleSystem } from './ParticleSystem';
import { CollectibleManager } from './Collectible';

export type GameState = 'start' | 'playing' | 'gameover';

export class Game {
    private renderer: THREE.WebGLRenderer;
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private composer: EffectComposer | null = null;

    private ship: Ship;
    private city: City;
    private controls: Controls;
    private hud: HUD;
    private particles: ParticleSystem;
    private collectibles: CollectibleManager;

    private state: GameState = 'start';
    private distance = 0;
    private score = 0;
    private lastTime = 0;
    private crashVelocity: THREE.Vector3 = new THREE.Vector3();

    private skyboxElements: THREE.Object3D[] = [];
    private stars: THREE.Points | null = null;
    private earth: THREE.Mesh | null = null;
    private planets: { position: THREE.Vector3; radius: number }[] = [];  // For collision

    // Camera follow settings
    private readonly cameraOffset = new THREE.Vector3(0, 8, 25);
    private readonly cameraLerpSpeed = 0.05;

    constructor(canvas: HTMLCanvasElement) {
        // Setup renderer - optimized for performance
        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: false,  // Disable for performance
            powerPreference: 'high-performance',
            stencil: false,
            depth: true,
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 2.0;  // Brighter overall

        // Setup scene - brighter space
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a1a);  // Slightly lighter space
        // Fog pushed way back
        this.scene.fog = new THREE.Fog(0x0a0a1a, 800, 2500);

        // Setup camera - reduced FOV for better depth perception
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.5,
            50000  // Far plane for distant planets
        );
        this.camera.position.set(0, 10, 25);

        // Create game objects
        this.ship = new Ship();
        this.city = new City();
        this.controls = new Controls();
        this.hud = new HUD();
        this.particles = new ParticleSystem(this.scene);
        this.collectibles = new CollectibleManager(this.scene);

        // Add to scene
        this.scene.add(this.ship.mesh);
        this.scene.add(this.city.group);

        // Add lighting
        this.setupLighting();

        // Add skybox with stars and Earth
        this.createSkybox();

        // Setup event listeners
        this.setupEventListeners();

        // Setup bloom post-processing (subtle glow effect)
        this.setupPostProcessing();
    }

    private setupPostProcessing(): void {
        const renderScene = new RenderPass(this.scene, this.camera);

        // Bloom pass - tuned for performance
        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2),  // Half resolution
            0.4,   // Strength (subtle)
            0.8,   // Radius
            0.7    // Threshold (only bright things glow)
        );

        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(renderScene);
        this.composer.addPass(bloomPass);
    }

    private setupLighting(): void {
        // Strong ambient for bright scene
        const ambient = new THREE.AmbientLight(0xffffff, 1.2);
        this.scene.add(ambient);

        // Very bright sun
        const sunLight = new THREE.DirectionalLight(0xffffee, 3.0);
        sunLight.position.set(100, 300, -100);
        this.scene.add(sunLight);

        // Fill light from below
        const fillLight = new THREE.DirectionalLight(0xaabbcc, 0.8);
        fillLight.position.set(-50, -50, 50);
        this.scene.add(fillLight);

        // Blue tint from space
        const earthGlow = new THREE.HemisphereLight(0x88ccff, 0x444466, 0.8);
        this.scene.add(earthGlow);
    }

    private createSkybox(): void {
        // Layer 1: Dense dim starfield (background) - reduced for performance
        const dimStarGeometry = new THREE.BufferGeometry();
        const dimStarCount = 3000;
        const dimPositions = new Float32Array(dimStarCount * 3);
        const dimColors = new Float32Array(dimStarCount * 3);

        for (let i = 0; i < dimStarCount; i++) {
            const i3 = i * 3;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(Math.random() * 2 - 1);
            const radius = 2500 + Math.random() * 500;

            dimPositions[i3] = radius * Math.sin(phi) * Math.cos(theta);
            dimPositions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
            dimPositions[i3 + 2] = radius * Math.cos(phi);

            const brightness = 0.3 + Math.random() * 0.4;
            dimColors[i3] = brightness;
            dimColors[i3 + 1] = brightness;
            dimColors[i3 + 2] = brightness;
        }

        dimStarGeometry.setAttribute('position', new THREE.BufferAttribute(dimPositions, 3));
        dimStarGeometry.setAttribute('color', new THREE.BufferAttribute(dimColors, 3));

        const dimStarMaterial = new THREE.PointsMaterial({
            size: 1.5,
            sizeAttenuation: false,
            vertexColors: true,
        });

        const dimStars = new THREE.Points(dimStarGeometry, dimStarMaterial);
        this.scene.add(dimStars);
        this.skyboxElements.push(dimStars);  // Track for camera follow

        // Layer 2: Bright feature stars - reduced for performance
        const brightStarGeometry = new THREE.BufferGeometry();
        const brightStarCount = 300;
        const brightPositions = new Float32Array(brightStarCount * 3);
        const brightColors = new Float32Array(brightStarCount * 3);

        for (let i = 0; i < brightStarCount; i++) {
            const i3 = i * 3;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(Math.random() * 2 - 1);
            const radius = 2000 + Math.random() * 500;

            brightPositions[i3] = radius * Math.sin(phi) * Math.cos(theta);
            brightPositions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
            brightPositions[i3 + 2] = radius * Math.cos(phi);

            // Varied star colors: white, blue, orange, yellow
            const colorType = Math.random();
            if (colorType < 0.5) {
                brightColors[i3] = 1; brightColors[i3 + 1] = 1; brightColors[i3 + 2] = 1;
            } else if (colorType < 0.7) {
                brightColors[i3] = 0.7; brightColors[i3 + 1] = 0.85; brightColors[i3 + 2] = 1;
            } else if (colorType < 0.85) {
                brightColors[i3] = 1; brightColors[i3 + 1] = 0.9; brightColors[i3 + 2] = 0.6;
            } else {
                brightColors[i3] = 1; brightColors[i3 + 1] = 0.7; brightColors[i3 + 2] = 0.4;
            }
        }

        brightStarGeometry.setAttribute('position', new THREE.BufferAttribute(brightPositions, 3));
        brightStarGeometry.setAttribute('color', new THREE.BufferAttribute(brightColors, 3));

        const brightStarMaterial = new THREE.PointsMaterial({
            size: 4,
            sizeAttenuation: false,
            vertexColors: true,
            transparent: true,
            opacity: 0.95,
        });

        this.stars = new THREE.Points(brightStarGeometry, brightStarMaterial);
        this.scene.add(this.stars);
        this.skyboxElements.push(this.stars);

        // Create Earth - lower segments for performance
        const earthGeometry = new THREE.SphereGeometry(300, 32, 32);
        const earthMaterial = new THREE.MeshStandardMaterial({
            color: 0x4488ff,
            emissive: 0x112244,
            emissiveIntensity: 0.3,
            metalness: 0.1,
            roughness: 0.8,
        });

        // Add some texture variation to Earth
        const earthCanvas = document.createElement('canvas');
        earthCanvas.width = 256;
        earthCanvas.height = 256;
        const ctx = earthCanvas.getContext('2d')!;

        // Blue ocean base
        ctx.fillStyle = '#2266aa';
        ctx.fillRect(0, 0, 256, 256);

        // Add landmasses (simplified)
        ctx.fillStyle = '#44aa66';
        for (let i = 0; i < 20; i++) {
            ctx.beginPath();
            ctx.arc(
                Math.random() * 256,
                Math.random() * 256,
                10 + Math.random() * 30,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        // Add clouds
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        for (let i = 0; i < 30; i++) {
            ctx.beginPath();
            ctx.arc(
                Math.random() * 256,
                Math.random() * 256,
                5 + Math.random() * 20,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        const earthTexture = new THREE.CanvasTexture(earthCanvas);
        earthMaterial.map = earthTexture;

        this.earth = new THREE.Mesh(earthGeometry, earthMaterial);
        // Position Earth far in the sky
        this.earth.position.set(3000, 2000, -5000);
        this.scene.add(this.earth);

        // Add glow around Earth
        const glowGeometry = new THREE.SphereGeometry(320, 32, 32);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0x4488ff,
            transparent: true,
            opacity: 0.15,
            side: THREE.BackSide,
        });
        const earthGlow = new THREE.Mesh(glowGeometry, glowMaterial);
        earthGlow.position.copy(this.earth.position);
        this.scene.add(earthGlow);

        // Register Earth for collision
        this.planets.push({ position: this.earth.position.clone(), radius: 300 });

        // Add Mars (red planet) - scaled up
        const marsGeometry = new THREE.SphereGeometry(150, 32, 32);
        const marsMaterial = new THREE.MeshStandardMaterial({
            color: 0xcc6644,
            emissive: 0x331100,
            emissiveIntensity: 0.2,
            roughness: 0.9,
        });
        const mars = new THREE.Mesh(marsGeometry, marsMaterial);
        mars.position.set(-8000, 3000, -10000);
        this.scene.add(mars);
        this.planets.push({ position: mars.position.clone(), radius: 150 });

        // Add Saturn with rings - scaled up
        const saturnGeometry = new THREE.SphereGeometry(300, 32, 32);
        const saturnMaterial = new THREE.MeshStandardMaterial({
            color: 0xddcc88,
            emissive: 0x332200,
            emissiveIntensity: 0.15,
            roughness: 0.8,
        });
        const saturn = new THREE.Mesh(saturnGeometry, saturnMaterial);
        saturn.position.set(12000, 4000, -18000);
        this.scene.add(saturn);
        this.planets.push({ position: saturn.position.clone(), radius: 500 });

        // Saturn's rings - scaled up
        const ringGeometry = new THREE.RingGeometry(400, 600, 64);
        const ringMaterial = new THREE.MeshBasicMaterial({
            color: 0xccbb99,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.7,
        });
        const rings = new THREE.Mesh(ringGeometry, ringMaterial);
        rings.position.copy(saturn.position);
        rings.rotation.x = Math.PI / 3;
        this.scene.add(rings);

        // Add moon - scaled up
        const moonGeometry = new THREE.SphereGeometry(200, 32, 32);
        const moonMaterial = new THREE.MeshStandardMaterial({
            color: 0xaaaaaa,
            emissive: 0x222222,
            emissiveIntensity: 0.1,
            roughness: 1.0,
        });
        const moon = new THREE.Mesh(moonGeometry, moonMaterial);
        moon.position.set(-4000, 1500, -6000);
        this.scene.add(moon);
        this.planets.push({ position: moon.position.clone(), radius: 200 });

        // Add distant sun - very large
        const sunGeometry = new THREE.SphereGeometry(800, 32, 32);
        const sunMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffcc,
        });
        const sun = new THREE.Mesh(sunGeometry, sunMaterial);
        sun.position.set(20000, 15000, -40000);
        this.scene.add(sun);
        this.planets.push({ position: sun.position.clone(), radius: 800 });

        // Sun glow
        const sunGlowGeometry = new THREE.SphereGeometry(1000, 32, 32);
        const sunGlowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffff88,
            transparent: true,
            opacity: 0.3,
        });
        const sunGlow = new THREE.Mesh(sunGlowGeometry, sunGlowMaterial);
        sunGlow.position.copy(sun.position);
        this.scene.add(sunGlow);
    }

    private checkPlanetCollision(position: THREE.Vector3, shipRadius: number = 3): boolean {
        for (const planet of this.planets) {
            const distance = position.distanceTo(planet.position);
            if (distance < planet.radius + shipRadius) {
                return true;
            }
        }
        return false;
    }

    private setupEventListeners(): void {
        window.addEventListener('resize', () => this.onResize());

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                if (this.state === 'start') {
                    this.startGame();
                } else if (this.state === 'gameover') {
                    this.restartGame();
                }
            }

            // Debug toggle
            if (e.code === 'KeyD') {
                this.city.toggleDebug();
                console.log('Ship position:', {
                    x: this.ship.state.position.x.toFixed(2),
                    y: this.ship.state.position.y.toFixed(2),
                    z: this.ship.state.position.z.toFixed(2),
                });
                console.log('Collision check:', this.city.checkCollision(this.ship.state.position, 3));
            }
        });
    }

    private onResize(): void {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.composer) {
            this.composer.setSize(window.innerWidth, window.innerHeight);
        }
    }

    private async startGame(): Promise<void> {
        this.state = 'playing';
        this.distance = 0;
        this.hud.hideStartScreen();
        this.hud.reset();

        // Auto-enable gesture controls
        await this.controls.autoEnableGestures();
    }

    private async restartGame(): Promise<void> {
        this.state = 'playing';
        this.distance = 0;
        this.score = 0;
        this.ship.reset();
        this.ship.resetScale();
        this.city.reset();
        this.collectibles.reset();
        this.hud.hideGameOver();
        this.hud.reset();

        // Re-enable gesture controls
        await this.controls.autoEnableGestures();
    }

    private gameOver(): void {
        this.state = 'gameover';

        // Capture ship's current velocity for momentum during crash
        this.crashVelocity.copy(this.ship.state.velocity);

        // Emit explosion at ship position
        this.particles.emitExplosion(this.ship.state.position.clone());

        // Delay showing game over screen to let explosion be visible
        setTimeout(() => {
            this.hud.showGameOver(this.distance, this.score);
        }, 1500);
    }

    private updateCamera(): void {
        // Get ship's quaternion for proper 3D rotation
        const shipQuat = this.ship.mesh.quaternion.clone();

        // Calculate camera offset in ship's local space
        const offset = this.cameraOffset.clone();
        offset.applyQuaternion(shipQuat);

        const targetPosition = this.ship.mesh.position.clone().add(offset);

        // Smooth camera follow
        this.camera.position.lerp(targetPosition, this.cameraLerpSpeed);

        // Look at point ahead of ship
        const lookAtPoint = this.ship.mesh.position.clone();
        const forward = new THREE.Vector3(0, 0, -30);
        forward.applyQuaternion(shipQuat);
        lookAtPoint.add(forward);

        this.camera.lookAt(lookAtPoint);

        // Apply ship's roll to camera (inherit the ship's up vector)
        const shipUp = new THREE.Vector3(0, 1, 0);
        shipUp.applyQuaternion(shipQuat);
        this.camera.up.lerp(shipUp, 0.1);  // Smooth roll transition
    }

    private updateSkybox(): void {
        // Make all skybox elements follow the camera
        for (const element of this.skyboxElements) {
            element.position.copy(this.camera.position);
        }

        // Earth stays in a fixed position relative to the camera
        if (this.earth) {
            this.earth.position.x = this.camera.position.x + 200;
            this.earth.position.z = this.camera.position.z - 400;
            this.earth.rotation.y += 0.0005;
        }
    }

    public update(time: number): void {
        const delta = Math.min((time - this.lastTime) / 1000, 0.1);
        this.lastTime = time;

        if (this.state === 'playing') {
            // Get input
            const input = this.controls.update();

            // Update ship (pass current time for boost mechanics)
            this.ship.setInput(input.pitch, input.yaw, input.roll, input.boost, input.brake);
            this.ship.update(delta, time);

            // Update distance (ship moves in -Z direction)
            this.distance = Math.abs(this.ship.state.position.z);

            // City doesn't need dynamic updates
            this.city.update(this.ship.state.position.z);

            // Spawn and update collectibles
            this.collectibles.spawnAhead(this.ship.state.position.z);
            this.collectibles.update(time / 1000, this.ship.state.position.z);

            // Check for orb collection
            const shipRadius = 3 * this.ship.getScale();
            const collected = this.collectibles.checkCollection(this.ship.state.position, shipRadius);
            if (collected) {
                // Collected an orb - grow the ship and add score!
                this.ship.grow(collected.growth);
                this.score += collected.score;
                // Emit collection particles at the orb position
                this.particles.emitExplosion(collected.position, 30);
            }

            // Emit engine particles
            const engines = this.ship.getEnginePositions();
            const backward = this.ship.getBackwardDirection();
            this.particles.emitEngineTrail(engines.left, engines.right, backward, this.ship.state.boosting);

            // Update particles
            this.particles.update(delta);

            // Check collision - instant death, scale affects collision radius
            const cityCollision = this.city.checkCollision(this.ship.state.position, shipRadius);
            const planetCollision = this.checkPlanetCollision(this.ship.state.position, shipRadius);
            if (cityCollision || planetCollision) {
                console.log('CRASH! Game over.', cityCollision ? 'City' : 'Planet');
                this.gameOver();
            }

            // Update HUD
            this.hud.updateSpeed(this.ship.state.speed);
            this.hud.updateDistance(this.distance);
            this.hud.updateScore(this.score);
            this.hud.updateEnergy(this.ship.state.energy);
            this.hud.updateGestureMode(this.controls.isGestureModeActive());

            // Update center steering indicator when gesture mode active
            if (this.controls.isGestureModeActive()) {
                this.hud.updateCenterSteering(input.yaw, input.pitch);
            }
        }

        // Continue updating particles during gameover so explosion is visible
        if (this.state === 'gameover') {
            this.particles.update(delta);

            // Apply crash physics with momentum
            // The velocity is in the ship's direction, scale it appropriately
            const speed = this.crashVelocity.length();
            if (speed > 5) {
                // Continue moving with captured velocity
                this.ship.mesh.position.addScaledVector(this.crashVelocity, delta);

                // Apply gravity - falling
                this.crashVelocity.y -= delta * 80;

                // Slow down momentum with drag
                this.crashVelocity.multiplyScalar(0.97);
            }

            // Ground collision - stop at y = -5 (slightly below street level)
            const onGround = this.ship.mesh.position.y <= -5;
            if (onGround) {
                this.ship.mesh.position.y = -5;
                this.crashVelocity.set(0, 0, 0);  // Full stop on ground
            }

            // Tumbling rotation only while falling
            if (!onGround) {
                this.ship.mesh.rotation.x += delta * 3;
                this.ship.mesh.rotation.z += delta * 4;
                this.ship.mesh.rotation.y += delta * 1.5;
            }

            // Darken ship materials
            this.ship.mesh.traverse((child) => {
                if (child instanceof THREE.Mesh && child.material) {
                    const mat = child.material as THREE.MeshStandardMaterial;
                    if (mat.color) {
                        mat.color.multiplyScalar(0.96);
                    }
                    if (mat.emissive) {
                        mat.emissiveIntensity *= 0.92;
                    }
                }
            });
        }

        // Update skybox to follow camera
        this.updateSkybox();

        // Update camera
        this.updateCamera();

        // Render with bloom
        if (this.composer) {
            this.composer.render();
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    public start(): void {
        this.hud.showStartScreen();
        this.lastTime = performance.now();

        const animate = (time: number) => {
            this.update(time);
            requestAnimationFrame(animate);
        };

        requestAnimationFrame(animate);
    }

    public dispose(): void {
        this.controls.dispose();
        this.city.dispose();
        this.renderer.dispose();
    }
}
