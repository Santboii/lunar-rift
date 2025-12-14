import { Hands, Results } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';
import { InputState } from './Controls';

/**
 * Gesture-based ship controls using MediaPipe Hands.
 * Maps hand position and gestures to ship input.
 */
export class GestureControls {
    private hands: Hands | null = null;
    private camera: Camera | null = null;
    private videoElement: HTMLVideoElement | null = null;
    private canvasElement: HTMLCanvasElement | null = null;
    private canvasCtx: CanvasRenderingContext2D | null = null;

    private inputState: InputState = {
        pitch: 0,
        yaw: 0,
        roll: 0,
        boost: false,
        brake: false,
    };

    private isActive = false;
    private isInitialized = false;
    private showPreview = true;

    // Calibration
    private centerX = 0.5;
    private centerY = 0.5;
    private sensitivity = 3.0;
    private deadzone = 0.25;  // Large deadzone for easier straight flight
    private smoothing = 0.15;
    private activeZoneRadius = 0.4;  // Larger zone for easier control
    private handInZone = false;

    // Smoothed values
    private smoothedYaw = 0;
    private smoothedPitch = 0;
    private smoothedRoll = 0;

    constructor() { }

    public async initialize(): Promise<boolean> {
        if (this.isInitialized) return true;

        try {
            this.videoElement = document.createElement('video');
            this.videoElement.id = 'gesture-video';
            this.videoElement.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                width: 240px;
                height: 180px;
                border-radius: 10px;
                border: 2px solid rgba(0, 255, 255, 0.5);
                z-index: 100;
                transform: scaleX(-1);
            `;
            document.body.appendChild(this.videoElement);

            this.canvasElement = document.createElement('canvas');
            this.canvasElement.id = 'gesture-canvas';
            this.canvasElement.width = 240;
            this.canvasElement.height = 180;
            this.canvasElement.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                width: 240px;
                height: 180px;
                border-radius: 10px;
                z-index: 101;
                pointer-events: none;
                transform: scaleX(-1);
            `;
            document.body.appendChild(this.canvasElement);
            this.canvasCtx = this.canvasElement.getContext('2d');

            this.hands = new Hands({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
            });

            this.hands.setOptions({
                maxNumHands: 1,
                modelComplexity: 0,
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5,
            });

            this.hands.onResults((results) => this.onResults(results));

            this.camera = new Camera(this.videoElement, {
                onFrame: async () => {
                    if (this.hands && this.videoElement) {
                        await this.hands.send({ image: this.videoElement });
                    }
                },
                width: 320,
                height: 240,
            });

            await this.camera.start();
            this.isInitialized = true;
            return true;
        } catch (error) {
            console.error('Failed to initialize gesture controls:', error);
            return false;
        }
    }

    private onResults(results: Results): void {
        if (!this.canvasCtx || !this.canvasElement) return;

        this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);

        if (this.showPreview) {
            this.drawActiveZone();
        }

        if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
            this.inputState.pitch = 0;
            this.inputState.yaw = 0;
            this.inputState.roll = 0;
            this.inputState.boost = false;
            this.inputState.brake = false;
            this.handInZone = false;
            return;
        }

        const landmarks = results.multiHandLandmarks[0];
        const wrist = landmarks[0];

        // Check if hand is in active zone
        const distFromCenter = Math.sqrt(
            Math.pow(wrist.x - this.centerX, 2) +
            Math.pow(wrist.y - this.centerY, 2)
        );
        this.handInZone = distFromCenter <= this.activeZoneRadius;

        if (this.showPreview) {
            this.drawLandmarks(landmarks);
        }

        // Only control if hand is in active zone
        if (!this.handInZone) {
            this.inputState.pitch = 0;
            this.inputState.yaw = 0;
            this.inputState.roll = 0;
            this.inputState.boost = false;
            this.inputState.brake = false;
            return;
        }

        // Calculate input values
        // Video is mirrored, so negate X. Y increases downward, so negate for up=positive.
        let rawYaw = -(wrist.x - this.centerX) * this.sensitivity * 2;   // Left hand = left turn
        let rawPitch = -(wrist.y - this.centerY) * this.sensitivity * 2; // Up hand = up ship

        if (Math.abs(rawYaw) < this.deadzone) rawYaw = 0;
        if (Math.abs(rawPitch) < this.deadzone) rawPitch = 0;

        rawYaw = Math.max(-1, Math.min(1, rawYaw));
        rawPitch = Math.max(-1, Math.min(1, rawPitch));

        this.smoothedYaw += (rawYaw - this.smoothedYaw) * (1 - this.smoothing);
        this.smoothedPitch += (rawPitch - this.smoothedPitch) * (1 - this.smoothing);

        this.inputState.yaw = -this.smoothedYaw;  // Negate so left hand = left turn
        this.inputState.pitch = this.smoothedPitch;

        // Roll from hand rotation
        const middleBase = landmarks[9];
        const dx = middleBase.x - wrist.x;
        const dy = middleBase.y - wrist.y;
        const angle = Math.atan2(dx, -dy);

        let rawRoll = angle * 1.5;
        if (Math.abs(rawRoll) < this.deadzone) rawRoll = 0;
        rawRoll = Math.max(-1, Math.min(1, rawRoll));
        this.smoothedRoll += (rawRoll - this.smoothedRoll) * (1 - this.smoothing);
        this.inputState.roll = this.smoothedRoll;

        // Gesture detection
        const fingerStates = this.getFingerStates(landmarks);
        this.inputState.boost = fingerStates.every(f => !f);  // Fist
        this.inputState.brake = fingerStates.every(f => f);   // Spread
    }

    private drawActiveZone(): void {
        if (!this.canvasCtx || !this.canvasElement) return;

        const w = this.canvasElement.width;
        const h = this.canvasElement.height;
        const cx = this.centerX * w;
        const cy = this.centerY * h;
        const r = this.activeZoneRadius * Math.min(w, h);

        // Zone circle
        this.canvasCtx.beginPath();
        this.canvasCtx.arc(cx, cy, r, 0, 2 * Math.PI);
        this.canvasCtx.strokeStyle = this.handInZone ? 'rgba(0, 255, 100, 0.8)' : 'rgba(255, 100, 100, 0.5)';
        this.canvasCtx.lineWidth = 3;
        this.canvasCtx.stroke();

        // Crosshair with direction labels
        this.canvasCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        this.canvasCtx.lineWidth = 1;
        this.canvasCtx.beginPath();
        this.canvasCtx.moveTo(cx - r + 10, cy);
        this.canvasCtx.lineTo(cx + r - 10, cy);
        this.canvasCtx.moveTo(cx, cy - r + 10);
        this.canvasCtx.lineTo(cx, cy + r - 10);
        this.canvasCtx.stroke();

        // Direction hints
        this.canvasCtx.font = 'bold 9px sans-serif';
        this.canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.canvasCtx.textAlign = 'center';
        this.canvasCtx.fillText('↑ UP', cx, cy - r + 20);
        this.canvasCtx.fillText('↓ DOWN', cx, cy + r - 12);
        this.canvasCtx.fillText('← LEFT', cx - r + 25, cy + 3);
        this.canvasCtx.fillText('RIGHT →', cx + r - 25, cy + 3);

        // Show current steering direction with dot
        if (this.handInZone) {
            const arrowX = cx - this.smoothedYaw * 30;   // Negated to match hand movement
            const arrowY = cy - this.smoothedPitch * 30;
            this.canvasCtx.beginPath();
            this.canvasCtx.arc(arrowX, arrowY, 8, 0, 2 * Math.PI);
            this.canvasCtx.fillStyle = 'rgba(0, 255, 255, 0.9)';
            this.canvasCtx.fill();
        }

        // Draw deadzone indicator (inner circle)
        const deadzoneRadius = this.deadzone * Math.min(w, h) * this.sensitivity;
        this.canvasCtx.beginPath();
        this.canvasCtx.arc(cx, cy, deadzoneRadius, 0, 2 * Math.PI);
        this.canvasCtx.strokeStyle = 'rgba(255, 255, 100, 0.4)';
        this.canvasCtx.lineWidth = 2;
        this.canvasCtx.setLineDash([4, 4]);
        this.canvasCtx.stroke();
        this.canvasCtx.setLineDash([]);

        // Status text
        this.canvasCtx.font = '10px sans-serif';
        this.canvasCtx.fillStyle = this.handInZone ? '#0f8' : '#f55';
        this.canvasCtx.textAlign = 'center';
        this.canvasCtx.fillText(
            this.handInZone ? 'STEERING ACTIVE' : 'Move hand inside circle',
            cx, cy + r + 15
        );
    }

    private getFingerStates(landmarks: { x: number; y: number; z: number }[]): boolean[] {
        const tips = [4, 8, 12, 16, 20];
        const pips = [3, 6, 10, 14, 18];

        return tips.map((tip, i) => {
            if (i === 0) {
                return Math.abs(landmarks[tip].x - landmarks[pips[i]].x) > 0.05;
            }
            return landmarks[tip].y < landmarks[pips[i]].y - 0.02;
        });
    }

    private drawLandmarks(landmarks: { x: number; y: number; z: number }[]): void {
        if (!this.canvasCtx || !this.canvasElement) return;

        const w = this.canvasElement.width;
        const h = this.canvasElement.height;

        const connections = [
            [0, 1], [1, 2], [2, 3], [3, 4],
            [0, 5], [5, 6], [6, 7], [7, 8],
            [0, 9], [9, 10], [10, 11], [11, 12],
            [0, 13], [13, 14], [14, 15], [15, 16],
            [0, 17], [17, 18], [18, 19], [19, 20],
            [5, 9], [9, 13], [13, 17],
        ];

        this.canvasCtx.strokeStyle = 'rgba(0, 255, 255, 0.7)';
        this.canvasCtx.lineWidth = 2;

        for (const [start, end] of connections) {
            this.canvasCtx.beginPath();
            this.canvasCtx.moveTo(landmarks[start].x * w, landmarks[start].y * h);
            this.canvasCtx.lineTo(landmarks[end].x * w, landmarks[end].y * h);
            this.canvasCtx.stroke();
        }

        this.canvasCtx.fillStyle = 'rgba(255, 0, 255, 0.9)';
        for (const lm of landmarks) {
            this.canvasCtx.beginPath();
            this.canvasCtx.arc(lm.x * w, lm.y * h, 3, 0, 2 * Math.PI);
            this.canvasCtx.fill();
        }
    }

    public getInput(): InputState {
        if (!this.isActive) {
            return { pitch: 0, yaw: 0, roll: 0, boost: false, brake: false };
        }
        return { ...this.inputState };
    }

    public setActive(active: boolean): void {
        this.isActive = active;
        if (this.videoElement) {
            this.videoElement.style.display = active && this.showPreview ? 'block' : 'none';
        }
        if (this.canvasElement) {
            this.canvasElement.style.display = active && this.showPreview ? 'block' : 'none';
        }
    }

    public togglePreview(): void {
        this.showPreview = !this.showPreview;
        if (this.videoElement) {
            this.videoElement.style.display = this.isActive && this.showPreview ? 'block' : 'none';
        }
        if (this.canvasElement) {
            this.canvasElement.style.display = this.isActive && this.showPreview ? 'block' : 'none';
        }
    }

    public isGestureActive(): boolean {
        return this.isActive;
    }

    public dispose(): void {
        if (this.camera) this.camera.stop();
        if (this.videoElement) this.videoElement.remove();
        if (this.canvasElement) this.canvasElement.remove();
        this.isInitialized = false;
    }
}
