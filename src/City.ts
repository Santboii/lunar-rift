import * as THREE from 'three';

interface BuildingBox {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
}

/**
 * Enhanced cityscape with visual polish.
 * Features: varied buildings, neon accents, road markings, rooftop details.
 */
export class City {
    public group: THREE.Group;
    private buildings: BuildingBox[] = [];

    private readonly cityLength = 10000;
    private readonly cityWidth = 5000;       // Very wide city
    private readonly streetWidth = 80;       // Wide main street
    private readonly blockSize = 150;        // Larger spacing for performance
    private readonly buildingMinHeight = 50;
    private readonly buildingMaxHeight = 250;  // Very tall buildings
    private readonly groundLevel = 0;

    constructor() {
        this.group = new THREE.Group();
        this.generateCity();
    }

    private generateCity(): void {
        this.createGround();
        this.createBuildings();
        this.createRoadMarkings();
    }

    private createGround(): void {
        // Main ground - dark asphalt (lowest layer)
        const groundGeometry = new THREE.PlaneGeometry(this.cityWidth, this.cityLength);
        const groundMaterial = new THREE.MeshStandardMaterial({
            color: 0x151515,
            roughness: 0.9,
            metalness: 0.1,
        });

        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, this.groundLevel - 0.5, -this.cityLength / 2);  // Lower
        this.group.add(ground);

        // Street surface (middle layer)
        const streetGeometry = new THREE.PlaneGeometry(this.streetWidth + 6, this.cityLength);
        const streetMaterial = new THREE.MeshStandardMaterial({
            color: 0x252525,
            roughness: 0.85,
        });

        const street = new THREE.Mesh(streetGeometry, streetMaterial);
        street.rotation.x = -Math.PI / 2;
        street.position.set(0, this.groundLevel, -this.cityLength / 2);  // Ground level
        this.group.add(street);

        // Sidewalks
        const sidewalkMaterial = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.7,
        });

        const leftSidewalk = new THREE.Mesh(
            new THREE.PlaneGeometry(8, this.cityLength),
            sidewalkMaterial
        );
        leftSidewalk.rotation.x = -Math.PI / 2;
        leftSidewalk.position.set(-this.streetWidth / 2 - 7, this.groundLevel + 0.1, -this.cityLength / 2);
        this.group.add(leftSidewalk);

        const rightSidewalk = new THREE.Mesh(
            new THREE.PlaneGeometry(8, this.cityLength),
            sidewalkMaterial
        );
        rightSidewalk.rotation.x = -Math.PI / 2;
        rightSidewalk.position.set(this.streetWidth / 2 + 7, this.groundLevel + 0.1, -this.cityLength / 2);
        this.group.add(rightSidewalk);
    }

    private createRoadMarkings(): void {
        // Center dashed line (top layer - raised higher to prevent z-fighting)
        const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
        const dashGeometry = new THREE.PlaneGeometry(0.5, 8);

        // Reduce frequency for performance (every 40 instead of 20)
        for (let z = 0; z > -this.cityLength; z -= 40) {
            const dash = new THREE.Mesh(dashGeometry, dashMaterial);
            dash.rotation.x = -Math.PI / 2;
            dash.position.set(0, this.groundLevel + 0.2, z);  // Raised higher
            this.group.add(dash);
        }

        // Edge lines
        const edgeMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const edgeGeometry = new THREE.PlaneGeometry(0.3, this.cityLength);

        const leftEdge = new THREE.Mesh(edgeGeometry, edgeMaterial);
        leftEdge.rotation.x = -Math.PI / 2;
        leftEdge.position.set(-this.streetWidth / 2 + 1, this.groundLevel + 0.2, -this.cityLength / 2);
        this.group.add(leftEdge);

        const rightEdge = new THREE.Mesh(edgeGeometry, edgeMaterial);
        rightEdge.rotation.x = -Math.PI / 2;
        rightEdge.position.set(this.streetWidth / 2 - 1, this.groundLevel + 0.2, -this.cityLength / 2);
        this.group.add(rightEdge);
    }

    private createBuildings(): void {
        // Use seeded random for reproducibility
        const seed = 12345;
        let idx = 0;
        const random = () => {
            const x = Math.sin(++idx * 9999 + seed) * 10000;
            return x - Math.floor(x);
        };

        // Pre-calculate all building data
        interface BuildingData {
            x: number;
            y: number;
            z: number;
            width: number;
            height: number;
            depth: number;
            materialIndex: number;
        }

        const buildingsData: BuildingData[] = [];
        const numRows = 12;

        for (let z = -50; z > -this.cityLength + 100; z -= this.blockSize) {
            // Left side
            for (let row = 0; row < numRows; row++) {
                const x = -(this.streetWidth / 2 + 100 + row * 180);
                const width = 40 + random() * 80;
                const depth = 50 + random() * 50;
                const height = this.buildingMinHeight + random() * (this.buildingMaxHeight - this.buildingMinHeight);
                const materialIndex = Math.floor(random() * 4);

                buildingsData.push({
                    x, y: height / 2, z, width, height, depth, materialIndex
                });

                this.buildings.push({
                    minX: x - width / 2, maxX: x + width / 2,
                    minY: 0, maxY: height,
                    minZ: z - depth / 2, maxZ: z + depth / 2,
                });
            }

            // Right side
            for (let row = 0; row < numRows; row++) {
                const x = this.streetWidth / 2 + 100 + row * 180;
                const width = 40 + random() * 80;
                const depth = 50 + random() * 50;
                const height = this.buildingMinHeight + random() * (this.buildingMaxHeight - this.buildingMinHeight);
                const materialIndex = Math.floor(random() * 4);

                buildingsData.push({
                    x, y: height / 2, z, width, height, depth, materialIndex
                });

                this.buildings.push({
                    minX: x - width / 2, maxX: x + width / 2,
                    minY: 0, maxY: height,
                    minZ: z - depth / 2, maxZ: z + depth / 2,
                });
            }
        }

        // Materials for buildings
        const materials = [
            new THREE.MeshStandardMaterial({
                color: 0x2a3a4a, roughness: 0.5, metalness: 0.3,
                emissive: 0x0a1015, emissiveIntensity: 0.4,
            }),
            new THREE.MeshStandardMaterial({
                color: 0x3a4a5a, roughness: 0.5, metalness: 0.3,
                emissive: 0x101520, emissiveIntensity: 0.4,
            }),
            new THREE.MeshStandardMaterial({
                color: 0x4a5a6a, roughness: 0.5, metalness: 0.3,
                emissive: 0x101015, emissiveIntensity: 0.3,
            }),
            new THREE.MeshStandardMaterial({
                color: 0x252535, roughness: 0.4, metalness: 0.4,
                emissive: 0x050510, emissiveIntensity: 0.5,
            }),
        ];

        // Group buildings by material for instancing
        const buildingsByMaterial: BuildingData[][] = [[], [], [], []];
        for (const b of buildingsData) {
            buildingsByMaterial[b.materialIndex].push(b);
        }

        // Create one InstancedMesh per material (4 draw calls total!)
        const buildingGeometry = new THREE.BoxGeometry(1, 1, 1);
        const matrix = new THREE.Matrix4();

        for (let matIdx = 0; matIdx < materials.length; matIdx++) {
            const buildings = buildingsByMaterial[matIdx];
            if (buildings.length === 0) continue;

            const instancedMesh = new THREE.InstancedMesh(
                buildingGeometry,
                materials[matIdx],
                buildings.length
            );

            for (let i = 0; i < buildings.length; i++) {
                const b = buildings[i];
                matrix.makeScale(b.width, b.height, b.depth);
                matrix.setPosition(b.x, b.y, b.z);
                instancedMesh.setMatrixAt(i, matrix);
            }

            instancedMesh.instanceMatrix.needsUpdate = true;
            this.group.add(instancedMesh);
        }

        // Add some rooftop accents (fewer for performance)
        const neonColors = [0xff0066, 0x00ffff, 0xff6600, 0x66ff00];
        idx = 0; // Reset random seed for consistent accents
        for (const b of buildingsData) {
            if (random() > 0.9) { // Only 10% get accents
                this.addRooftopAccent(b.x, b.height, b.z, b.width, b.depth, neonColors[Math.floor(random() * neonColors.length)]);
            }
        }
    }

    private addRooftopAccent(x: number, height: number, z: number, _width: number, _depth: number, color: number): void {
        // Antenna or spire
        const antennaGeometry = new THREE.CylinderGeometry(0.5, 0.5, 15, 6);
        const antennaMaterial = new THREE.MeshBasicMaterial({ color });
        const antenna = new THREE.Mesh(antennaGeometry, antennaMaterial);
        antenna.position.set(x, height + 7.5, z);
        this.group.add(antenna);

        // Glowing tip
        const tipGeometry = new THREE.SphereGeometry(1.2, 8, 8);
        const tipMaterial = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.9
        });
        const tip = new THREE.Mesh(tipGeometry, tipMaterial);
        tip.position.set(x, height + 16, z);
        this.group.add(tip);
    }

    public checkCollision(position: THREE.Vector3, radius: number = 3): boolean {
        const x = position.x;
        const y = position.y;
        const z = position.z;

        // Ground collision - use a fixed minimum radius to avoid false crashes at large scale
        const groundRadius = Math.min(radius, 5);
        if (y < this.groundLevel + groundRadius) {
            return true;
        }

        for (const b of this.buildings) {
            if (z > b.maxZ + 50 || z < b.minZ - 50) continue;

            const insideX = x > b.minX - radius && x < b.maxX + radius;
            const insideY = y > b.minY - radius && y < b.maxY + radius;
            const insideZ = z > b.minZ - radius && z < b.maxZ + radius;

            if (insideX && insideY && insideZ) {
                return true;
            }
        }

        return false;
    }

    public toggleDebug(): void {
        console.log('City buildings:', this.buildings.length);
    }

    public update(_shipZ: number): void { }
    public reset(): void { }

    public dispose(): void {
        this.group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                child.geometry.dispose();
                if (child.material instanceof THREE.Material) {
                    child.material.dispose();
                }
            }
        });
    }
}
