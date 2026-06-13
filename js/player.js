class Player {
  constructor(side, aiType = 'human') {
    this.side = side;
    this.aiType = aiType;
    this.board = new Board();
    this.currentPiece = null;
    this.nextPiece = null;
    this.holdPiece = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.attack = 0;
    this.level = 1;
    this.gameOver = false;
    this.isPaused = false;
    this.name = side === 'left' ? '玩家' : 'AI 对手';
    
    if (aiType !== 'human') {
      this.ai = new AIPlayer(aiType);
    } else {
      this.ai = null;
    }
    
    this.lastAction = null;
    this.pendingAttack = 0;
  }

  setAIType(type) {
    this.aiType = type;
    if (type !== 'human') {
      this.ai = new AIPlayer(type);
    } else {
      this.ai = null;
    }
  }

  isHuman() {
    return this.aiType === 'human';
  }

  spawnPiece(piece) {
    this.currentPiece = piece;
    this.canHold = true;
    this.pendingAttack = 0;
    
    if (!this.board.isValidPosition(this.currentPiece)) {
      this.gameOver = true;
    }
  }

  setNextPiece(piece) {
    this.nextPiece = piece;
  }

  moveLeft() {
    if (this.gameOver || this.isPaused) return false;
    if (this.board.isValidPosition(this.currentPiece, -1, 0)) {
      this.currentPiece.move(-1, 0);
      this.lastAction = 'left';
      return true;
    }
    return false;
  }

  moveRight() {
    if (this.gameOver || this.isPaused) return false;
    if (this.board.isValidPosition(this.currentPiece, 1, 0)) {
      this.currentPiece.move(1, 0);
      this.lastAction = 'right';
      return true;
    }
    return false;
  }

  moveDown() {
    if (this.gameOver || this.isPaused) return false;
    if (this.board.isValidPosition(this.currentPiece, 0, 1)) {
      this.currentPiece.move(0, 1);
      this.score += SCORE_TABLE.SOFT_DROP;
      this.lastAction = 'down';
      return true;
    }
    return false;
  }

  rotate(dir = 1) {
    if (this.gameOver || this.isPaused) return false;
    
    const rotatedShape = this.currentPiece.getRotatedShape(dir);
    
    const kicks = [0, -1, 1, -2, 2];
    
    for (const kick of kicks) {
      if (this.board.isValidPosition(this.currentPiece, kick, 0, rotatedShape)) {
        this.currentPiece.rotate(dir);
        this.currentPiece.x += kick;
        this.lastAction = 'rotate';
        return true;
      }
    }
    
    return false;
  }

  hardDrop() {
    if (this.gameOver || this.isPaused) return { linesCleared: 0, attack: 0 };
    
    let dropDistance = 0;
    while (this.board.isValidPosition(this.currentPiece, 0, dropDistance + 1)) {
      dropDistance++;
    }
    
    this.currentPiece.move(0, dropDistance);
    this.score += dropDistance * SCORE_TABLE.HARD_DROP;
    
    return this.lockAndClear();
  }

  hold() {
    if (!this.canHold || this.gameOver || this.isPaused) return false;
    
    const temp = this.holdPiece;
    this.holdPiece = new Tetromino(this.currentPiece.type);
    this.holdPiece.x = Math.floor(COLS / 2) - Math.floor(this.holdPiece.shape[0].length / 2);
    this.holdPiece.y = 0;
    
    if (temp) {
      this.currentPiece = temp;
    } else {
      this.currentPiece = null;
    }
    
    this.canHold = false;
    this.lastAction = 'hold';
    
    return this.currentPiece === null;
  }

  lockAndClear() {
    this.board.lockPiece(this.currentPiece);
    
    const lines = this.board.checkLines();
    const linesCleared = this.board.clearLines(lines);
    
    let attack = 0;
    if (linesCleared > 0) {
      this.lines += linesCleared;
      this.score += SCORE_TABLE[linesCleared] * this.level;
      
      attack = ATTACK_TABLE[linesCleared];
      this.attack += attack;
      
      this.level = Math.floor(this.lines / LINES_PER_LEVEL) + 1;
    }
    
    this.lastAction = 'lock';
    
    return { linesCleared, attack, lines };
  }

  receiveAttack(lines) {
    if (lines > 0) {
      this.board.queueGarbage(lines);
    }
  }

  applyGarbage() {
    return this.board.applyPendingGarbage();
  }

  getDropSpeed() {
    const speed = INITIAL_SPEED - (this.level - 1) * SPEED_DECREASE_PER_LEVEL;
    return Math.max(speed, MIN_SPEED);
  }

  getGhostY() {
    return this.board.getGhostPieceY(this.currentPiece);
  }

  reset() {
    this.board.reset();
    this.currentPiece = null;
    this.nextPiece = null;
    this.holdPiece = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.attack = 0;
    this.level = 1;
    this.gameOver = false;
    this.isPaused = false;
    this.lastAction = null;
    this.pendingAttack = 0;
    
    if (this.ai) {
      this.ai.reset();
    }
  }

  getState() {
    return {
      side: this.side,
      aiType: this.aiType,
      board: this.board.getState(),
      currentPiece: this.currentPiece ? {
        type: this.currentPiece.type,
        rotation: this.currentPiece.rotation,
        x: this.currentPiece.x,
        y: this.currentPiece.y
      } : null,
      nextPiece: this.nextPiece ? {
        type: this.nextPiece.type,
        rotation: this.nextPiece.rotation,
        x: this.nextPiece.x,
        y: this.nextPiece.y
      } : null,
      holdPiece: this.holdPiece ? {
        type: this.holdPiece.type,
        rotation: this.holdPiece.rotation,
        x: this.holdPiece.x,
        y: this.holdPiece.y
      } : null,
      canHold: this.canHold,
      score: this.score,
      lines: this.lines,
      attack: this.attack,
      level: this.level,
      gameOver: this.gameOver,
      name: this.name
    };
  }

  setState(state) {
    this.aiType = state.aiType;
    this.board.setState(state.board);
    
    if (state.currentPiece) {
      this.currentPiece = new Tetromino(state.currentPiece.type);
      this.currentPiece.rotation = state.currentPiece.rotation;
      this.currentPiece.shape = SHAPES[state.currentPiece.type][state.currentPiece.rotation];
      this.currentPiece.x = state.currentPiece.x;
      this.currentPiece.y = state.currentPiece.y;
    } else {
      this.currentPiece = null;
    }
    
    if (state.nextPiece) {
      this.nextPiece = new Tetromino(state.nextPiece.type);
      this.nextPiece.rotation = state.nextPiece.rotation;
      this.nextPiece.shape = SHAPES[state.nextPiece.type][state.nextPiece.rotation];
      this.nextPiece.x = state.nextPiece.x;
      this.nextPiece.y = state.nextPiece.y;
    } else {
      this.nextPiece = null;
    }
    
    if (state.holdPiece) {
      this.holdPiece = new Tetromino(state.holdPiece.type);
      this.holdPiece.rotation = state.holdPiece.rotation;
      this.holdPiece.shape = SHAPES[state.holdPiece.type][state.holdPiece.rotation];
      this.holdPiece.x = state.holdPiece.x;
      this.holdPiece.y = state.holdPiece.y;
    } else {
      this.holdPiece = null;
    }
    
    this.canHold = state.canHold;
    this.score = state.score;
    this.lines = state.lines;
    this.attack = state.attack;
    this.level = state.level;
    this.gameOver = state.gameOver;
    this.name = state.name;
  }
}
