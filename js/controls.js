class KeyboardController {
  constructor(game) {
    this.game = game;
    this.keys = {};
    this.keyRepeatTimers = {};
    this.repeatDelay = 150;
    this.repeatInterval = 50;
    
    this.keyBindings = {
      left: {
        'ArrowLeft': 'left',
        'KeyA': 'left'
      },
      right: {
        'ArrowRight': 'right',
        'KeyD': 'right'
      },
      down: {
        'ArrowDown': 'down',
        'KeyS': 'down'
      },
      rotate: {
        'ArrowUp': 'rotate',
        'KeyW': 'rotate',
        'KeyX': 'rotate'
      },
      rotateCCW: {
        'KeyZ': 'rotateCCW'
      },
      hardDrop: {
        'Space': 'hardDrop'
      },
      hold: {
        'KeyC': 'hold',
        'ShiftLeft': 'hold'
      },
      pause: {
        'KeyP': 'pause',
        'Escape': 'pause'
      }
    };
    
    this.setupEventListeners();
  }

  setupEventListeners() {
    document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    document.addEventListener('keyup', (e) => this.handleKeyUp(e));
  }

  handleKeyDown(e) {
    const code = e.code;
    
    if (this.keys[code]) return;
    
    this.keys[code] = true;
    
    if (this.game.isPaused) {
      if (this.keyBindings.pause[code]) {
        e.preventDefault();
        this.game.pause();
      }
      return;
    }
    
    if (this.keyBindings.pause[code]) {
      e.preventDefault();
      this.game.pause();
      return;
    }
    
    if (!this.game.isRunning || this.game.gameOver) return;
    
    const leftPlayer = this.game.leftPlayer;
    const rightPlayer = this.game.rightPlayer;
    
    if (leftPlayer.isHuman() && !leftPlayer.gameOver) {
      for (const [action, keys] of Object.entries(this.keyBindings)) {
        if (action === 'pause') continue;
        if (keys[code]) {
          e.preventDefault();
          this.executeAction('left', action);
          this.startKeyRepeat('left', code, action);
          break;
        }
      }
    }
    
    if (rightPlayer.isHuman() && !rightPlayer.gameOver) {
      if (code === 'KeyJ') {
        e.preventDefault();
        this.executeAction('right', 'left');
        this.startKeyRepeat('right', code, 'left');
      } else if (code === 'KeyL') {
        e.preventDefault();
        this.executeAction('right', 'right');
        this.startKeyRepeat('right', code, 'right');
      } else if (code === 'KeyK') {
        e.preventDefault();
        this.executeAction('right', 'down');
        this.startKeyRepeat('right', code, 'down');
      } else if (code === 'KeyI') {
        e.preventDefault();
        this.executeAction('right', 'rotate');
      } else if (code === 'KeyU') {
        e.preventDefault();
        this.executeAction('right', 'rotateCCW');
      } else if (code === 'Enter') {
        e.preventDefault();
        this.executeAction('right', 'hardDrop');
      } else if (code === 'KeyM') {
        e.preventDefault();
        this.executeAction('right', 'hold');
      }
    }
  }

  handleKeyUp(e) {
    const code = e.code;
    this.keys[code] = false;
    this.stopKeyRepeat(code);
  }

  startKeyRepeat(side, code, action) {
    if (action === 'hardDrop' || action === 'hold' || action === 'rotate' || action === 'rotateCCW') {
      return;
    }
    
    this.stopKeyRepeat(code);
    
    this.keyRepeatTimers[code] = setTimeout(() => {
      this.keyRepeatTimers[code] = setInterval(() => {
        if (this.keys[code] && this.game.isRunning && !this.game.isPaused) {
          this.executeAction(side, action);
        } else {
          this.stopKeyRepeat(code);
        }
      }, this.repeatInterval);
    }, this.repeatDelay);
  }

  stopKeyRepeat(code) {
    if (this.keyRepeatTimers[code]) {
      clearTimeout(this.keyRepeatTimers[code]);
      clearInterval(this.keyRepeatTimers[code]);
      delete this.keyRepeatTimers[code];
    }
  }

  executeAction(side, action) {
    const player = side === 'left' ? this.game.leftPlayer : this.game.rightPlayer;
    
    if (player.gameOver) return;
    
    let moved = false;
    
    switch (action) {
      case 'left':
        moved = player.moveLeft();
        break;
      case 'right':
        moved = player.moveRight();
        break;
      case 'down':
        moved = player.moveDown();
        break;
      case 'rotate':
        moved = player.rotate(1);
        break;
      case 'rotateCCW':
        moved = player.rotate(-1);
        break;
      case 'hardDrop':
        const result = player.hardDrop();
        this.game.handleLineClear(side, result);
        moved = true;
        break;
      case 'hold':
        moved = player.hold();
        if (moved && !player.currentPiece) {
          this.game.spawnPieceForPlayer(player);
        }
        break;
    }
    
    if (moved) {
      this.game.recordState(action, side);
    }
  }

  destroy() {
    Object.keys(this.keyRepeatTimers).forEach(code => this.stopKeyRepeat(code));
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('keyup', this.handleKeyUp);
  }
}
