import * as THREE from 'three';

interface TrenchSegment {
    mesh: THREE.Mesh;
    startZ: number;
    endZ: number;
}

/**
 * Trench cross-section profile (looking down -Z axis):
 * 
 *       Y (up)
 *       |
 *  -----+-----+----- Y=0 (lunar surface)
 *        \   /
 *         \_/      <- trench carved into surface
 *       
 *  <--- X --->
 */
export class Tunnel {
    public group: THREE.Group;
    private segments: TrenchSegment[] = [];
    private debugMode = false;

    // Trench dimensions (all in world units)
    private readonly segmentLength = 120;  // Longer segments = fewer total
    private readonly trenchHalfWidth = 25;
    private readonly trenchFloorHalfWidth = 15;
    private readonly trenchDepth = 35;
    private readonly surfaceExtent = 60;   // Reduced for fewer vertices
    private readonly segmentsAhead = 8;    // Reduced for better performance
    private readonly segmentsBehind = 1;

    private seed: number;

    constructor(seed?: number) {
        this.group = new THREE.Group();
        this.seed = seed ?? Math.random() * 10000;
        this.generateInitialSegments();
    }

    private generateInitialSegments(): void {
        for (let i = -this.segmentsBehind; i < this.segmentsAhead; i++) {
            this.createSegment(i * this.segmentLength);
        }
    }

    private noise(x: number, z: number): number {
        const n = Math.sin(x * 12.9898 + z * 78.233 + this.seed) * 43758.5453;
        return (n - Math.floor(n)) * 2 - 1;
    }

    private createSegment(zStart: number): void {
        const zEnd = zStart - this.segmentLength;
        const zSteps = 10;  // Reduced from 20 for performance
        const dz = this.segmentLength / zSteps;

        const hw = this.trenchHalfWidth;
        const fw = this.trenchFloorHalfWidth;
        const d = this.trenchDepth;
        const sw = hw + this.surfaceExtent;

        const vertices: number[] = [];
        const indices: number[] = [];

        const profileX = [-sw, -hw, -fw, 0, fw, hw, sw];
        const profileY = [0, 0, -d, -d - 5, -d, 0, 0];

        for (let zi = 0; zi <= zSteps; zi++) {
            const z = zStart - zi * dz;

            for (let pi = 0; pi < profileX.length; pi++) {
                const x = profileX[pi];
                let y = profileY[pi];

                if (y < -1) {
                    const noiseVal = this.noise(x * 0.1, z * 0.05);
                    y += noiseVal * 3;
                }

                vertices.push(x, y, z);
            }
        }

        const pointsPerSlice = profileX.length;

        for (let zi = 0; zi < zSteps; zi++) {
            const row0 = zi * pointsPerSlice;
            const row1 = (zi + 1) * pointsPerSlice;

            for (let pi = 0; pi < pointsPerSlice - 1; pi++) {
                const a = row0 + pi;
                const b = row0 + pi + 1;
                const c = row1 + pi;
                const dd = row1 + pi + 1;

                indices.push(a, c, b);
                indices.push(b, c, dd);
            }
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({
            color: 0xaaaaaa,
            roughness: 0.85,
            metalness: 0.1,
            side: THREE.DoubleSide,
            flatShading: true,
        });

        const mesh = new THREE.Mesh(geometry, material);

        this.segments.push({
            mesh,
            startZ: zStart,
            endZ: zEnd,
        });

        this.group.add(mesh);
    }

    private removeSegment(segment: TrenchSegment): void {
        this.group.remove(segment.mesh);
        segment.mesh.geometry.dispose();
        if (segment.mesh.material instanceof THREE.Material) {
            segment.mesh.material.dispose();
        }
        const index = this.segments.indexOf(segment);
        if (index > -1) {
            this.segments.splice(index, 1);
        }
    }

    public update(shipZ: number): void {
        const furthestZ = Math.min(...this.segments.map((s) => s.endZ));
        const targetZ = shipZ - this.segmentsAhead * this.segmentLength;

        if (furthestZ > targetZ) {
            this.createSegment(furthestZ);
        }

        const removeThreshold = shipZ + this.segmentsBehind * this.segmentLength;
        const toRemove = this.segments.filter((s) => s.startZ > removeThreshold);
        toRemove.forEach((s) => this.removeSegment(s));
    }

    /**
     * Collision detection matching geometry exactly.
     * Y=0 is surface level, trench goes DOWN (negative Y).
     */
    public checkCollision(position: THREE.Vector3, radius: number = 3): boolean {
        const x = position.x;
        const y = position.y;

        const hw = this.trenchHalfWidth;   // 25
        const fw = this.trenchFloorHalfWidth; // 15
        const d = this.trenchDepth;        // 35

        // Above surface - safe
        if (y > radius) {
            return false;
        }

        const absX = Math.abs(x);

        // Way outside trench - check lunar surface
        if (absX > hw + this.surfaceExtent) {
            return false; // Off the edge
        }

        // On lunar surface (outside trench)
        if (absX > hw) {
            const hit = y < radius;
            if (hit && this.debugMode) {
                console.log('HIT SURFACE', { x: x.toFixed(1), y: y.toFixed(1) });
            }
            return hit;
        }

        // Inside trench - check walls and floor
        // Wall: linear from (hw, 0) at top to (fw, -d) at bottom
        // At a given Y, the wall X is: wallX = hw - (hw-fw) * (-y/d)

        if (y >= -d) {
            // In wall zone
            const t = Math.max(0, -y / d);  // 0 at y=0, 1 at y=-d
            const wallX = hw - (hw - fw) * t;  // 25 at top, 15 at bottom

            if (absX > wallX - radius) {
                if (this.debugMode) {
                    console.log('HIT WALL', { x: x.toFixed(1), y: y.toFixed(1), wallX: wallX.toFixed(1) });
                }
                return true;
            }
        } else {
            // Below wall zone, in floor zone (y < -d)
            // Floor: from (fw, -d) to (0, -d-5)
            const floorT = absX / fw;  // 0 at center, 1 at edge
            const floorY = -d - 5 + floorT * 5;  // -40 at center, -35 at edge

            if (y < floorY + radius) {
                if (this.debugMode) {
                    console.log('HIT FLOOR', { x: x.toFixed(1), y: y.toFixed(1), floorY: floorY.toFixed(1) });
                }
                return true;
            }

            // Also check floor edges
            if (absX > fw - radius) {
                if (this.debugMode) {
                    console.log('HIT FLOOR EDGE', { x: x.toFixed(1), y: y.toFixed(1) });
                }
                return true;
            }
        }

        return false;
    }

    public toggleDebug(): void {
        this.debugMode = !this.debugMode;
        console.log('Collision debug mode:', this.debugMode ? 'ON' : 'OFF');
        console.log('Trench dimensions:', {
            halfWidth: this.trenchHalfWidth,
            floorHalfWidth: this.trenchFloorHalfWidth,
            depth: this.trenchDepth,
        });
    }

    public reset(): void {
        while (this.segments.length > 0) {
            const segment = this.segments.pop()!;
            this.group.remove(segment.mesh);
            segment.mesh.geometry.dispose();
            if (segment.mesh.material instanceof THREE.Material) {
                segment.mesh.material.dispose();
            }
        }
        this.seed = Math.random() * 10000;
        this.generateInitialSegments();
    }

    public dispose(): void {
        this.segments.forEach((s) => {
            s.mesh.geometry.dispose();
            if (s.mesh.material instanceof THREE.Material) {
                s.mesh.material.dispose();
            }
        });
        this.segments = [];
    }

    public getTrenchHalfWidth(): number { return this.trenchHalfWidth; }
    public getTrenchDepth(): number { return this.trenchDepth; }
}
