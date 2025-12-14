import * as THREE from 'three';

export interface ShipState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    rotation: THREE.Euler;
    speed: number;
    shields: number;
    energy: number;
    boosting: boolean;
    braking: boolean;
    boostCooldown: number;  // Time until boost available (ms)
    boostTimeLeft: number;  // Time left in current boost (ms)
}

export class Ship {
    public mesh: THREE.Group;
    public state: ShipState;

    // SLOWED DOWN significantly
    private readonly baseSpeed = 80;          // Was 300
    private readonly maxSpeed = 250;          // Was 800
    private readonly minSpeed = 30;           // Was 100
    private readonly boostSpeed = 200;        // Sharp boost speed
    private readonly brakeMultiplier = 0.3;

    // New boost mechanics
    private readonly boostDuration = 2000;    // 2 seconds of boost
    private readonly boostCooldownTime = 5000; // 5 second cooldown

    private readonly rotationSpeed = 2.0;
    private readonly rollSpeed = 2.5;
    private readonly inertia = 0.92;

    private targetPitch = 0;
    private targetYaw = 0;
    private targetRoll = 0;
    private currentPitch = 0;
    private currentYaw = 0;
    private currentRoll = 0;

    constructor() {
        this.mesh = this.createShipMesh();
        this.state = {
            position: new THREE.Vector3(0, 10, 0),  // Start above city ground
            velocity: new THREE.Vector3(0, 0, -1),
            rotation: new THREE.Euler(0, 0, 0),
            speed: this.baseSpeed,
            shields: 3,
            energy: 100,
            boosting: false,
            braking: false,
            boostCooldown: 0,
            boostTimeLeft: 0,
        };
        this.mesh.position.set(0, 100, 0);  // Start higher
    }

    private engineLeft: THREE.Mesh | null = null;
    private engineRight: THREE.Mesh | null = null;
    private thrusterLight: THREE.PointLight | null = null;

    private createShipMesh(): THREE.Group {
        const group = new THREE.Group();

        // Ship body - sleek angular design with metallic finish
        const bodyGeometry = new THREE.ConeGeometry(1.5, 6, 6);
        bodyGeometry.rotateX(Math.PI / 2);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0x2a4a6a,
            metalness: 0.9,
            roughness: 0.15,
            emissive: 0x0a1520,
            emissiveIntensity: 0.2,
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        group.add(body);

        // Cockpit with bright glow
        const cockpitGeometry = new THREE.SphereGeometry(0.8, 16, 16);
        cockpitGeometry.scale(1, 0.5, 1.5);
        const cockpitMaterial = new THREE.MeshStandardMaterial({
            color: 0x00ffff,
            metalness: 0.1,
            roughness: 0.05,
            emissive: 0x00aaff,
            emissiveIntensity: 0.6,
            transparent: true,
            opacity: 0.85,
        });
        const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial);
        cockpit.position.set(0, 0.5, -0.5);
        group.add(cockpit);

        // Wings with subtle glow edge
        const wingGeometry = new THREE.BoxGeometry(7, 0.1, 2.5);
        const wingMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a3a5a,
            metalness: 0.85,
            roughness: 0.2,
            emissive: 0x0a1520,
            emissiveIntensity: 0.1,
        });
        const wings = new THREE.Mesh(wingGeometry, wingMaterial);
        wings.position.set(0, 0, 1);
        group.add(wings);

        // Wing tip lights
        const tipLightGeometry = new THREE.SphereGeometry(0.15, 8, 8);
        const leftTipMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const rightTipMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });

        const leftTip = new THREE.Mesh(tipLightGeometry, leftTipMaterial);
        leftTip.position.set(-3.5, 0, 1);
        group.add(leftTip);

        const rightTip = new THREE.Mesh(tipLightGeometry, rightTipMaterial);
        rightTip.position.set(3.5, 0, 1);
        group.add(rightTip);

        // Engine cones with animated glow
        const engineGeometry = new THREE.ConeGeometry(0.5, 1.5, 8);
        engineGeometry.rotateX(-Math.PI / 2);
        const engineMaterial = new THREE.MeshBasicMaterial({
            color: 0xff6600,
            transparent: true,
            opacity: 0.9,
        });

        this.engineLeft = new THREE.Mesh(engineGeometry.clone(), engineMaterial.clone());
        this.engineLeft.position.set(-1, 0, 3.5);
        group.add(this.engineLeft);

        this.engineRight = new THREE.Mesh(engineGeometry.clone(), engineMaterial.clone());
        this.engineRight.position.set(1, 0, 3.5);
        group.add(this.engineRight);

        // Engine inner glow (brighter core)
        const coreGeometry = new THREE.SphereGeometry(0.3, 8, 8);
        const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xffffaa });

        const coreLeft = new THREE.Mesh(coreGeometry, coreMaterial);
        coreLeft.position.set(-1, 0, 3);
        group.add(coreLeft);

        const coreRight = new THREE.Mesh(coreGeometry, coreMaterial);
        coreRight.position.set(1, 0, 3);
        group.add(coreRight);

        // Engine lights - reactive to speed
        this.thrusterLight = new THREE.PointLight(0xff6600, 3, 20);
        this.thrusterLight.position.set(0, 0, 4);
        group.add(this.thrusterLight);

        // Headlights
        const headlight = new THREE.SpotLight(0xffffff, 4, 150, Math.PI / 8, 0.3);
        headlight.position.set(0, 0, -3);
        headlight.target.position.set(0, 0, -50);
        group.add(headlight);
        group.add(headlight.target);

        return group;
    }

    // Call this each frame to animate engines
    private updateEngineEffects(): void {
        if (!this.engineLeft || !this.engineRight || !this.thrusterLight) return;

        const speedFactor = this.state.speed / this.maxSpeed;
        const boostFactor = this.state.boosting ? 1.5 : 1.0;

        // Scale engines based on speed
        const scale = 0.8 + speedFactor * 0.7 * boostFactor;
        this.engineLeft.scale.set(1, 1, scale);
        this.engineRight.scale.set(1, 1, scale);

        // Adjust light intensity
        this.thrusterLight.intensity = 2 + speedFactor * 4 * boostFactor;

        // Change color when boosting
        if (this.state.boosting) {
            (this.engineLeft.material as THREE.MeshBasicMaterial).color.setHex(0x00aaff);
            (this.engineRight.material as THREE.MeshBasicMaterial).color.setHex(0x00aaff);
            this.thrusterLight.color.setHex(0x00aaff);
        } else {
            (this.engineLeft.material as THREE.MeshBasicMaterial).color.setHex(0xff6600);
            (this.engineRight.material as THREE.MeshBasicMaterial).color.setHex(0xff6600);
            this.thrusterLight.color.setHex(0xff6600);
        }
    }

    public setInput(pitch: number, yaw: number, roll: number, boost: boolean, brake: boolean): void {
        this.targetPitch = THREE.MathUtils.clamp(pitch, -1, 1);
        this.targetYaw = THREE.MathUtils.clamp(yaw, -1, 1);
        this.targetRoll = THREE.MathUtils.clamp(roll, -1, 1);

        // New boost logic - can only activate if cooldown is 0 and not already boosting
        if (boost && this.state.boostCooldown <= 0 && !this.state.boosting) {
            this.state.boosting = true;
            this.state.boostTimeLeft = this.boostDuration;
        }

        this.state.braking = brake;
    }

    public update(delta: number, _currentTime: number): void {
        const deltaMs = delta * 1000;

        // Smooth input interpolation
        this.currentPitch += (this.targetPitch - this.currentPitch) * 0.1;
        this.currentYaw += (this.targetYaw - this.currentYaw) * 0.1;
        this.currentRoll += (this.targetRoll - this.currentRoll) * 0.1;

        // Quaternion-based rotation for full 3D freedom
        // Apply rotations in local space (ship-relative)
        const pitchQuat = new THREE.Quaternion();
        const yawQuat = new THREE.Quaternion();
        const rollQuat = new THREE.Quaternion();

        // Create rotation quaternions for each axis
        pitchQuat.setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.currentPitch * this.rotationSpeed * delta);
        yawQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.currentYaw * this.rotationSpeed * delta);
        rollQuat.setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.currentRoll * this.rollSpeed * delta);

        // Apply in order: current rotation * yaw * pitch * roll (local space)
        this.mesh.quaternion.multiply(yawQuat);
        this.mesh.quaternion.multiply(pitchQuat);
        this.mesh.quaternion.multiply(rollQuat);

        // Handle boost timing
        if (this.state.boosting) {
            this.state.boostTimeLeft -= deltaMs;
            if (this.state.boostTimeLeft <= 0) {
                this.state.boosting = false;
                this.state.boostTimeLeft = 0;
                this.state.boostCooldown = this.boostCooldownTime;
            }
        }

        // Handle cooldown
        if (this.state.boostCooldown > 0) {
            this.state.boostCooldown -= deltaMs;
            if (this.state.boostCooldown < 0) {
                this.state.boostCooldown = 0;
            }
        }

        // Calculate target speed
        let targetSpeed = this.baseSpeed;
        if (this.state.boosting) {
            // Sharp boost - immediately high speed
            targetSpeed = this.boostSpeed;
        } else if (this.state.braking) {
            targetSpeed = this.baseSpeed * this.brakeMultiplier;
        }

        // Scale speed with ship size - bigger = faster!
        // Use sqrt for balanced progression (2x size ≈ 1.4x speed, 4x size ≈ 2x speed)
        const scaleMultiplier = Math.sqrt(this.mesh.scale.x);
        targetSpeed *= scaleMultiplier;

        // Update energy display to show boost availability
        // 100 = ready, 0 = on cooldown
        if (this.state.boosting) {
            this.state.energy = (this.state.boostTimeLeft / this.boostDuration) * 100;
        } else if (this.state.boostCooldown > 0) {
            this.state.energy = 0;
        } else {
            this.state.energy = 100;
        }

        // Smooth speed transition (faster when boosting)
        const speedLerp = this.state.boosting ? 0.15 : 0.03;
        this.state.speed += (targetSpeed - this.state.speed) * speedLerp;
        this.state.speed = THREE.MathUtils.clamp(this.state.speed, this.minSpeed, this.maxSpeed);

        // Calculate velocity direction from ship quaternion
        const direction = new THREE.Vector3(0, 0, -1);
        direction.applyQuaternion(this.mesh.quaternion);

        // Apply inertia - velocity gradually aligns with direction
        this.state.velocity.lerp(direction, 1 - this.inertia);
        this.state.velocity.normalize();

        // Update position
        const movement = this.state.velocity.clone().multiplyScalar(this.state.speed * delta);
        this.mesh.position.add(movement);
        this.state.position.copy(this.mesh.position);

        // Update visual effects
        this.updateEngineEffects();
    }

    public takeDamage(): boolean {
        this.state.shields--;
        return this.state.shields <= 0;
    }

    public reset(): void {
        this.mesh.position.set(0, 100, 0);  // Higher start
        this.mesh.quaternion.identity();  // Reset to no rotation
        this.state.position.set(0, 100, 0);
        this.state.velocity.set(0, 0, -1);
        this.state.speed = this.baseSpeed;
        this.state.shields = 3;
        this.state.energy = 100;
        this.state.boosting = false;
        this.state.braking = false;
        this.state.boostCooldown = 0;
        this.state.boostTimeLeft = 0;
        this.targetPitch = 0;
        this.targetYaw = 0;
        this.targetRoll = 0;
        this.currentPitch = 0;
        this.currentYaw = 0;
        this.currentRoll = 0;
    }

    public isBoostReady(): boolean {
        return this.state.boostCooldown <= 0 && !this.state.boosting;
    }

    public getBoostCooldownPercent(): number {
        if (this.state.boosting) {
            return this.state.boostTimeLeft / this.boostDuration;
        }
        if (this.state.boostCooldown > 0) {
            return 1 - (this.state.boostCooldown / this.boostCooldownTime);
        }
        return 1;
    }

    /**
     * Get world positions of engine exhausts for particle emission
     */
    public getEnginePositions(): { left: THREE.Vector3; right: THREE.Vector3 } {
        const leftLocal = new THREE.Vector3(-1, 0, 4);
        const rightLocal = new THREE.Vector3(1, 0, 4);

        const left = leftLocal.clone().applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
        const right = rightLocal.clone().applyQuaternion(this.mesh.quaternion).add(this.mesh.position);

        return { left, right };
    }

    /**
     * Get ship's backward direction (for particle emission direction)
     */
    public getBackwardDirection(): THREE.Vector3 {
        const backward = new THREE.Vector3(0, 0, 1);
        backward.applyQuaternion(this.mesh.quaternion);
        return backward;
    }

    /**
     * Grow the ship (snake mechanic)
     */
    public grow(amount: number = 0.1): void {
        const currentScale = this.mesh.scale.x;
        const newScale = currentScale + amount;
        this.mesh.scale.setScalar(newScale);
    }

    /**
     * Get current ship scale for collision detection
     */
    public getScale(): number {
        return this.mesh.scale.x;
    }

    /**
     * Reset scale on game restart
     */
    public resetScale(): void {
        this.mesh.scale.setScalar(1);
    }
}
