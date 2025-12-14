import * as THREE from 'three';

interface Particle {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    life: number;
    maxLife: number;
    size: number;
}

/**
 * High-performance particle system using THREE.Points.
 * Supports engine trails and boost effects.
 */
export class ParticleSystem {
    private particles: Particle[] = [];
    private geometry: THREE.BufferGeometry;
    private material: THREE.PointsMaterial;
    private points: THREE.Points;
    private maxParticles = 500;

    // Buffers
    private positions: Float32Array;
    private colors: Float32Array;
    private sizes: Float32Array;

    constructor(scene: THREE.Scene) {
        // Initialize buffers
        this.positions = new Float32Array(this.maxParticles * 3);
        this.colors = new Float32Array(this.maxParticles * 3);
        this.sizes = new Float32Array(this.maxParticles);

        // Create geometry with buffer attributes
        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));

        // Create material
        this.material = new THREE.PointsMaterial({
            size: 2,
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });

        // Create points mesh
        this.points = new THREE.Points(this.geometry, this.material);
        this.points.frustumCulled = false;
        scene.add(this.points);

        // Pre-allocate particle pool
        for (let i = 0; i < this.maxParticles; i++) {
            this.particles.push({
                position: new THREE.Vector3(),
                velocity: new THREE.Vector3(),
                life: 0,
                maxLife: 0,
                size: 1,
            });
        }
    }

    /**
     * Emit particles from a position with given direction
     */
    public emit(
        position: THREE.Vector3,
        direction: THREE.Vector3,
        count: number,
        options: {
            speed?: number;
            spread?: number;
            life?: number;
            size?: number;
            color?: THREE.Color;
        } = {}
    ): void {
        const {
            speed = 50,
            spread = 0.5,
            life = 0.5,
            size = 2,
        } = options;

        let emitted = 0;
        for (const particle of this.particles) {
            if (emitted >= count) break;
            if (particle.life <= 0) {
                // Reuse dead particle
                particle.position.copy(position);

                // Add randomness to direction
                particle.velocity.copy(direction).normalize();
                particle.velocity.x += (Math.random() - 0.5) * spread;
                particle.velocity.y += (Math.random() - 0.5) * spread;
                particle.velocity.z += (Math.random() - 0.5) * spread;
                particle.velocity.multiplyScalar(speed * (0.5 + Math.random() * 0.5));

                particle.life = life * (0.5 + Math.random() * 0.5);
                particle.maxLife = particle.life;
                particle.size = size * (0.5 + Math.random() * 0.5);

                emitted++;
            }
        }
    }

    /**
     * Emit engine trail particles
     */
    public emitEngineTrail(
        leftPos: THREE.Vector3,
        rightPos: THREE.Vector3,
        shipDirection: THREE.Vector3,
        isBoosting: boolean
    ): void {
        const count = isBoosting ? 8 : 3;
        const speed = isBoosting ? 80 : 40;
        const size = isBoosting ? 3 : 1.5;
        const life = isBoosting ? 0.4 : 0.25;

        // Emit from both engines
        this.emit(leftPos, shipDirection, count, { speed, size, life, spread: 0.3 });
        this.emit(rightPos, shipDirection, count, { speed, size, life, spread: 0.3 });
    }

    /**
     * Emit explosion particles in all directions
     */
    public emitExplosion(position: THREE.Vector3, count: number = 150): void {
        for (let i = 0; i < count; i++) {
            // Random direction in sphere
            const direction = new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() - 0.5,
                Math.random() - 0.5
            ).normalize();

            this.emit(position, direction, 1, {
                speed: 30 + Math.random() * 70,
                spread: 0.2,
                life: 0.8 + Math.random() * 0.8,
                size: 2 + Math.random() * 4,
            });
        }
    }

    /**
     * Update all particles
     */
    public update(delta: number): void {
        const posAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
        const colorAttr = this.geometry.getAttribute('color') as THREE.BufferAttribute;
        const sizeAttr = this.geometry.getAttribute('size') as THREE.BufferAttribute;

        let activeCount = 0;

        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];

            if (p.life > 0) {
                // Update position
                p.position.addScaledVector(p.velocity, delta);

                // Apply drag
                p.velocity.multiplyScalar(0.95);

                // Update life
                p.life -= delta;

                // Calculate fade based on life
                const lifeRatio = Math.max(0, p.life / p.maxLife);

                // Set position
                this.positions[i * 3] = p.position.x;
                this.positions[i * 3 + 1] = p.position.y;
                this.positions[i * 3 + 2] = p.position.z;

                // Color: orange -> yellow -> white based on life
                const r = 1.0;
                const g = 0.3 + lifeRatio * 0.7;
                const b = lifeRatio * 0.5;
                this.colors[i * 3] = r;
                this.colors[i * 3 + 1] = g;
                this.colors[i * 3 + 2] = b;

                // Size fades out
                this.sizes[i] = p.size * lifeRatio;

                activeCount++;
            } else {
                // Dead particle - hide it
                this.positions[i * 3] = 0;
                this.positions[i * 3 + 1] = -1000;
                this.positions[i * 3 + 2] = 0;
                this.sizes[i] = 0;
            }
        }

        // Update geometry
        posAttr.needsUpdate = true;
        colorAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;

        // Update draw range to only render active particles
        this.geometry.setDrawRange(0, this.maxParticles);
    }

    public dispose(): void {
        this.geometry.dispose();
        this.material.dispose();
    }
}
