import * as THREE from 'three';

type OrbType = 'small' | 'medium' | 'large';

interface Orb {
    mesh: THREE.Mesh;
    glow: THREE.Mesh;
    baseY: number;
    collected: boolean;
    type: OrbType;
}

// Orb type configurations: color, glow color, growth amount, spawn weight, score
const ORB_CONFIG = {
    small: { color: 0xffdd00, glow: 0xffff44, growth: 0.05, weight: 70, score: 10 },   // Yellow
    medium: { color: 0x4488ff, glow: 0x66aaff, growth: 0.10, weight: 25, score: 25 },   // Blue
    large: { color: 0xaa44ff, glow: 0xcc66ff, growth: 0.18, weight: 5, score: 100 },   // Purple
};

/**
 * Manages collectible orbs spread throughout the city.
 * Three types: small (yellow), medium (blue), large (purple).
 */
export class CollectibleManager {
    private orbs: Orb[] = [];
    private scene: THREE.Scene;
    private orbGeometry: THREE.SphereGeometry;

    private readonly orbRadius = 5;  // Larger for easier collection
    private readonly spawnDistance = 1500;  // Visible from far away
    private readonly spawnInterval = 300;   // Spawn check interval
    private readonly spawnChance = 0.6;     // 60% chance to spawn at each interval
    private lastSpawnZ = 0;

    // City dimensions for spawn area - match City.ts
    private readonly cityWidth = 5000;      // Full city width
    private readonly streetWidth = 80;

    constructor(scene: THREE.Scene) {
        this.scene = scene;
        this.orbGeometry = new THREE.SphereGeometry(this.orbRadius, 16, 16);
    }

    /**
     * Spawn orbs ahead of the ship - spread throughout city between buildings
     */
    public spawnAhead(shipZ: number): void {
        const targetZ = shipZ - this.spawnDistance;

        while (this.lastSpawnZ > targetZ) {
            this.lastSpawnZ -= this.spawnInterval;

            // Random chance to skip this spawn point
            if (Math.random() > this.spawnChance) continue;

            // Spread across the entire city - mostly in building areas
            let x: number;
            if (Math.random() < 0.15) {
                // 15% chance in center street area (easy ones)
                x = (Math.random() - 0.5) * this.streetWidth;
            } else {
                // 85% chance in building areas (left or right side)
                const side = Math.random() < 0.5 ? -1 : 1;
                // Spread from just outside street to far edges of city
                const minDist = this.streetWidth / 2 + 50;
                const maxDist = this.cityWidth / 2 - 50;
                x = side * (minDist + Math.random() * (maxDist - minDist));
            }

            const y = 40 + Math.random() * 150;  // Varied heights, some very high
            const z = this.lastSpawnZ + (Math.random() - 0.5) * 150;  // Z variance

            // Determine orb type based on weighted random
            const type = this.getRandomOrbType();
            this.createOrb(x, y, z, type);
        }
    }

    private getRandomOrbType(): OrbType {
        const roll = Math.random() * 100;
        if (roll < ORB_CONFIG.large.weight) return 'large';
        if (roll < ORB_CONFIG.large.weight + ORB_CONFIG.medium.weight) return 'medium';
        return 'small';
    }

    private createOrb(x: number, y: number, z: number, type: OrbType): void {
        const config = ORB_CONFIG[type];

        // Main orb
        const material = new THREE.MeshBasicMaterial({
            color: config.color,
            transparent: true,
            opacity: 0.9,
        });
        const mesh = new THREE.Mesh(this.orbGeometry, material);
        mesh.position.set(x, y, z);
        this.scene.add(mesh);

        // Glow effect
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: config.glow,
            transparent: true,
            opacity: 0.3,
            side: THREE.BackSide,
        });
        const glow = new THREE.Mesh(
            new THREE.SphereGeometry(this.orbRadius * 2, 16, 16),
            glowMaterial
        );
        glow.position.copy(mesh.position);
        this.scene.add(glow);

        this.orbs.push({
            mesh,
            glow,
            baseY: y,
            collected: false,
            type,
        });
    }

    /**
     * Check if ship collides with any orb
     * @returns Object with growth amount and position (null if no collection)
     */
    public checkCollection(shipPos: THREE.Vector3, shipRadius: number): { growth: number; position: THREE.Vector3; score: number } | null {
        for (const orb of this.orbs) {
            if (orb.collected) continue;

            const dist = orb.mesh.position.distanceTo(shipPos);
            // Use generous hitbox for better feel
            if (dist < this.orbRadius * 1.5 + shipRadius) {
                const position = orb.mesh.position.clone();
                const config = ORB_CONFIG[orb.type];
                this.collectOrb(orb);
                return { growth: config.growth, position, score: config.score };
            }
        }
        return null;
    }

    private collectOrb(orb: Orb): void {
        orb.collected = true;

        // Quick scale-down animation
        const shrink = () => {
            orb.mesh.scale.multiplyScalar(0.8);
            orb.glow.scale.multiplyScalar(0.8);
            if (orb.mesh.scale.x > 0.1) {
                requestAnimationFrame(shrink);
            } else {
                this.scene.remove(orb.mesh);
                this.scene.remove(orb.glow);
            }
        };
        shrink();
    }

    /**
     * Update orb animations (pulsing, floating)
     */
    public update(time: number, shipZ: number): void {
        for (const orb of this.orbs) {
            if (orb.collected) continue;

            // Pulsing size
            const pulse = 1 + Math.sin(time * 3 + orb.mesh.position.z * 0.1) * 0.15;
            orb.mesh.scale.setScalar(pulse);
            orb.glow.scale.setScalar(pulse * 2);

            // Gentle floating
            orb.mesh.position.y = orb.baseY + Math.sin(time * 2 + orb.mesh.position.x) * 2;
            orb.glow.position.y = orb.mesh.position.y;

            // Rotation
            orb.mesh.rotation.y += 0.02;
            orb.mesh.rotation.x += 0.01;
        }

        // Remove orbs that are far behind the ship
        this.orbs = this.orbs.filter(orb => {
            if (orb.mesh.position.z > shipZ + 100) {
                this.scene.remove(orb.mesh);
                this.scene.remove(orb.glow);
                return false;
            }
            return true;
        });
    }

    /**
     * Reset for new game
     */
    public reset(): void {
        for (const orb of this.orbs) {
            this.scene.remove(orb.mesh);
            this.scene.remove(orb.glow);
        }
        this.orbs = [];
        this.lastSpawnZ = 0;
    }

    public dispose(): void {
        this.reset();
        this.orbGeometry.dispose();
    }
}
