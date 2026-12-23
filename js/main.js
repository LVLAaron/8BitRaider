/* 8-Bit Raider — bootstrap */
(function () {
  'use strict';

  function boot() {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    try {
      const game = new window.Game(canvas);
      window.__game = game;
      game.start();
    } catch (err) {
      // Show a readable failure on the canvas if anything went wrong at startup.
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#070912';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ef4b4b';
      ctx.font = '10px monospace';
      ctx.fillText('STARTUP ERROR: ' + (err && err.message ? err.message : String(err)), 8, 24);
      throw err;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
