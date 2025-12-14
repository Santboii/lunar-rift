export class HUD {
    private speedElement: HTMLElement;
    private distanceElement: HTMLElement;
    private scoreElement: HTMLElement;
    private shieldPips: NodeListOf<Element>;
    private energyFill: HTMLElement;
    private gameOverScreen: HTMLElement;
    private startScreen: HTMLElement;
    private finalDistanceElement: HTMLElement;
    private gestureModeElement: HTMLElement | null = null;
    private centerSteeringCanvas: HTMLCanvasElement | null = null;
    private centerSteeringCtx: CanvasRenderingContext2D | null = null;

    constructor() {
        this.speedElement = document.getElementById('speed-value')!;
        this.distanceElement = document.getElementById('distance-value')!;
        this.scoreElement = document.getElementById('score-value')!;
        this.shieldPips = document.querySelectorAll('.pip');
        this.energyFill = document.getElementById('energy-fill')!;
        this.gameOverScreen = document.getElementById('game-over')!;
        this.startScreen = document.getElementById('start-screen')!;
        this.finalDistanceElement = document.getElementById('final-distance')!;

        // Create gesture mode indicator
        this.createGestureModeIndicator();
    }

    private createGestureModeIndicator(): void {
        this.gestureModeElement = document.createElement('div');
        this.gestureModeElement.id = 'gesture-mode';
        this.gestureModeElement.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 8px 16px;
            background: rgba(0, 0, 0, 0.7);
            border: 2px solid rgba(0, 255, 255, 0.5);
            border-radius: 8px;
            color: #0ff;
            font-family: 'Orbitron', sans-serif;
            font-size: 14px;
            z-index: 50;
        `;
        this.gestureModeElement.innerHTML = 'Press <b>G</b> for Gesture Mode';
        document.body.appendChild(this.gestureModeElement);

        // Create center steering indicator canvas
        this.centerSteeringCanvas = document.createElement('canvas');
        this.centerSteeringCanvas.width = 120;
        this.centerSteeringCanvas.height = 120;
        this.centerSteeringCanvas.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            pointer-events: none;
            z-index: 40;
            display: none;
        `;
        document.body.appendChild(this.centerSteeringCanvas);
        this.centerSteeringCtx = this.centerSteeringCanvas.getContext('2d');
    }

    public updateGestureMode(active: boolean): void {
        if (!this.gestureModeElement) return;

        if (active) {
            this.gestureModeElement.innerHTML = '✋ <b>GESTURE MODE</b> (G to disable)';
            this.gestureModeElement.style.borderColor = 'rgba(0, 255, 100, 0.8)';
            this.gestureModeElement.style.color = '#0f8';
        } else {
            this.gestureModeElement.innerHTML = 'Press <b>G</b> for Gesture Mode';
            this.gestureModeElement.style.borderColor = 'rgba(0, 255, 255, 0.5)';
            this.gestureModeElement.style.color = '#0ff';
        }

        // Show/hide center steering indicator
        if (this.centerSteeringCanvas) {
            this.centerSteeringCanvas.style.display = active ? 'block' : 'none';
        }
    }

    public updateCenterSteering(yaw: number, pitch: number): void {
        if (!this.centerSteeringCtx || !this.centerSteeringCanvas) return;

        const w = this.centerSteeringCanvas.width;
        const h = this.centerSteeringCanvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const r = 45;

        this.centerSteeringCtx.clearRect(0, 0, w, h);

        // Subtle ring
        this.centerSteeringCtx.beginPath();
        this.centerSteeringCtx.arc(cx, cy, r, 0, 2 * Math.PI);
        this.centerSteeringCtx.strokeStyle = 'rgba(0, 255, 255, 0.2)';
        this.centerSteeringCtx.lineWidth = 2;
        this.centerSteeringCtx.stroke();

        // Deadzone indicator (dashed inner circle) - proportional to actual deadzone
        const deadzoneRadius = 18;  // ~0.25 * 35 * 2 scaled for this canvas
        this.centerSteeringCtx.beginPath();
        this.centerSteeringCtx.arc(cx, cy, deadzoneRadius, 0, 2 * Math.PI);
        this.centerSteeringCtx.strokeStyle = 'rgba(255, 255, 100, 0.3)';
        this.centerSteeringCtx.lineWidth = 1;
        this.centerSteeringCtx.setLineDash([3, 3]);
        this.centerSteeringCtx.stroke();
        this.centerSteeringCtx.setLineDash([]);

        // Crosshair
        this.centerSteeringCtx.beginPath();
        this.centerSteeringCtx.moveTo(cx - 8, cy);
        this.centerSteeringCtx.lineTo(cx + 8, cy);
        this.centerSteeringCtx.moveTo(cx, cy - 8);
        this.centerSteeringCtx.lineTo(cx, cy + 8);
        this.centerSteeringCtx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        this.centerSteeringCtx.lineWidth = 1;
        this.centerSteeringCtx.stroke();

        // Steering dot (position based on input - negate yaw to match hand direction)
        const dotX = cx - yaw * 35;
        const dotY = cy - pitch * 35;
        this.centerSteeringCtx.beginPath();
        this.centerSteeringCtx.arc(dotX, dotY, 6, 0, 2 * Math.PI);
        this.centerSteeringCtx.fillStyle = 'rgba(0, 255, 255, 0.6)';
        this.centerSteeringCtx.fill();
    }

    public updateSpeed(speed: number): void {
        this.speedElement.textContent = Math.round(speed).toString();
    }

    public updateDistance(distance: number): void {
        this.distanceElement.textContent = Math.round(distance).toString();
    }

    public updateScore(score: number): void {
        this.scoreElement.textContent = score.toString();
    }

    public updateShields(shields: number): void {
        this.shieldPips.forEach((pip, index) => {
            pip.classList.remove('active', 'warning', 'critical');
            if (index < shields) {
                if (shields === 1) {
                    pip.classList.add('critical');
                } else if (shields === 2) {
                    pip.classList.add('warning');
                } else {
                    pip.classList.add('active');
                }
            }
        });
    }

    public updateEnergy(energy: number): void {
        this.energyFill.style.width = `${energy}%`;

        // Change color based on energy level
        if (energy < 20) {
            this.energyFill.style.background = 'linear-gradient(90deg, #f44, #f66)';
        } else if (energy < 50) {
            this.energyFill.style.background = 'linear-gradient(90deg, #fa0, #fc0)';
        } else {
            this.energyFill.style.background = 'linear-gradient(90deg, #0cf, #0ff)';
        }
    }

    public showGameOver(distance: number, score: number): void {
        this.finalDistanceElement.textContent = Math.round(distance).toString();
        const finalScoreEl = document.getElementById('final-score');
        if (finalScoreEl) finalScoreEl.textContent = score.toString();
        this.gameOverScreen.classList.remove('hidden');
    }

    public hideGameOver(): void {
        this.gameOverScreen.classList.add('hidden');
    }

    public showStartScreen(): void {
        this.startScreen.classList.remove('hidden');
    }

    public hideStartScreen(): void {
        this.startScreen.classList.add('hidden');
    }

    public reset(): void {
        this.updateSpeed(0);
        this.updateDistance(0);
        this.updateShields(3);
        this.updateEnergy(100);
        this.hideGameOver();
    }
}
