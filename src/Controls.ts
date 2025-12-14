import { GestureControls } from './GestureControls';

export interface InputState {
    pitch: number;   // -1 (down) to 1 (up)
    yaw: number;     // -1 (left) to 1 (right)
    roll: number;    // -1 (left) to 1 (right)
    boost: boolean;
    brake: boolean;
}

export class Controls {
    private keys: Set<string> = new Set();
    private inputState: InputState = {
        pitch: 0,
        yaw: 0,
        roll: 0,
        boost: false,
        brake: false,
    };

    private gestureControls: GestureControls;
    private useGestures = false;
    private gestureInitialized = false;

    constructor() {
        this.setupKeyboardListeners();
        this.gestureControls = new GestureControls();
    }

    private setupKeyboardListeners(): void {
        window.addEventListener('keydown', (e) => {
            this.keys.add(e.code);

            // G = toggle gesture mode
            if (e.code === 'KeyG') {
                this.toggleGestureMode();
            }

            // H = toggle gesture preview
            if (e.code === 'KeyH') {
                this.gestureControls.togglePreview();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.code);
        });

        // Prevent keys from sticking when window loses focus
        window.addEventListener('blur', () => {
            this.keys.clear();
        });
    }

    private async toggleGestureMode(): Promise<void> {
        if (!this.gestureInitialized) {
            console.log('Initializing gesture controls...');
            const success = await this.gestureControls.initialize();
            if (!success) {
                console.error('Failed to initialize gesture controls');
                return;
            }
            this.gestureInitialized = true;
        }

        this.useGestures = !this.useGestures;
        this.gestureControls.setActive(this.useGestures);
        console.log(`Gesture mode: ${this.useGestures ? 'ON' : 'OFF'}`);
    }

    /**
     * Auto-enable gesture controls (called on game start)
     */
    public async autoEnableGestures(): Promise<boolean> {
        if (this.gestureInitialized) {
            this.useGestures = true;
            this.gestureControls.setActive(true);
            return true;
        }

        console.log('Auto-initializing gesture controls...');
        const success = await this.gestureControls.initialize();
        if (success) {
            this.gestureInitialized = true;
            this.useGestures = true;
            this.gestureControls.setActive(true);
        }
        return success;
    }

    public update(): InputState {
        // Get gesture input if active
        if (this.useGestures) {
            const gestureInput = this.gestureControls.getInput();

            // Merge with keyboard - keyboard overrides gesture
            this.inputState.pitch = gestureInput.pitch;
            this.inputState.yaw = gestureInput.yaw;
            this.inputState.roll = gestureInput.roll;
            this.inputState.boost = gestureInput.boost;
            this.inputState.brake = gestureInput.brake;

            // Keyboard overrides
            if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
                this.inputState.pitch = 1;
            }
            if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
                this.inputState.pitch = -1;
            }
            if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
                this.inputState.yaw = 1;
            }
            if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
                this.inputState.yaw = -1;
            }
            if (this.keys.has('KeyQ')) {
                this.inputState.roll = 1;
            }
            if (this.keys.has('KeyE')) {
                this.inputState.roll = -1;
            }
            if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) {
                this.inputState.boost = true;
            }
            if (this.keys.has('ControlLeft') || this.keys.has('ControlRight')) {
                this.inputState.brake = true;
            }

            return this.inputState;
        }

        // Keyboard only mode
        this.inputState.pitch = 0;
        this.inputState.yaw = 0;
        this.inputState.roll = 0;
        this.inputState.boost = false;
        this.inputState.brake = false;

        // Pitch (W/S or Up/Down)
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
            this.inputState.pitch = 1;
        }
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
            this.inputState.pitch = -1;
        }

        // Yaw (A/D or Left/Right)
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
            this.inputState.yaw = 1;
        }
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
            this.inputState.yaw = -1;
        }

        // Roll (Q/E)
        if (this.keys.has('KeyQ')) {
            this.inputState.roll = 1;
        }
        if (this.keys.has('KeyE')) {
            this.inputState.roll = -1;
        }

        // Boost (Shift)
        this.inputState.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

        // Brake (Control)
        this.inputState.brake = this.keys.has('ControlLeft') || this.keys.has('ControlRight');

        return this.inputState;
    }

    public isKeyPressed(code: string): boolean {
        return this.keys.has(code);
    }

    public isGestureModeActive(): boolean {
        return this.useGestures;
    }

    public dispose(): void {
        this.keys.clear();
        this.gestureControls.dispose();
    }
}
