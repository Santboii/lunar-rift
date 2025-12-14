import './styles.css';
import { Game } from './Game';
import { inject } from '@vercel/analytics';

// Initialize Vercel Web Analytics
inject();

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

    if (!canvas) {
        console.error('Game canvas not found!');
        return;
    }

    const game = new Game(canvas);
    game.start();

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        game.dispose();
    });
});
