class Game {
  constructor() {
    this.leftPlayer = new Player('left', 'human');
    this.rightPlayer = new Player('right', 'heuristic');
    
    this.sharedSeed = Date.now();
    this.leftBag = null;
    this.rightBag = null;
    
    this.isRunning = false;
    this.isPaused = false;
    this.gameOver = false;
    this.gameMode = 'pve';
    this.speedMultiplier = 1;
    
    this.replaySystem = new ReplaySystem();
    this.leaderboard = new Leaderboard();
    
    this.gameStartTime = 0;
    this.gameDuration = 0;
    this.winner = null;
    
    this.dropTimers = { left: 0, right: 0 };
    this.aiThinkTimers = { left: null, right: null };
    
    this.animationFrameId = null;
    this.lastFrameTime = 0;
    
    this.logs = [];
    this.onUpdate = null;
    this.onGameOver = null;
  }

  setGameMode(mode) {
    this.gameMode = mode;
    if (mode === 'pve') {
      this.leftPlayer.setAIType('human');
      this.rightPlayer.setAIType('heuristic');
      this.leftPlayer.name = '玩家';
      this.rightPlayer.name = 'AI 对手';
    } else if (mode === 'aivai') {
      this.leftPlayer.setAIType('greedy');
      this.rightPlayer.setAIType('heuristic');
      this.leftPlayer.name = 'AI 1 (贪心)';
      this.rightPlayer.name = 'AI 2 (启发式)';
    }
  }

  setPlayerAIType(side, type) {
    const player = side === 'left' ? this.leftPlayer : this.rightPlayer;
    player.setAIType(type);
    
    if (type === 'human') {
      player.name = side === 'left' ? '玩家 1' : '玩家 2';
    } else {
      const typeNames = {
        greedy: '贪心 AI',
        heuristic: '启发式 AI',
        neural: '神经网络 AI'
      };
      player.name = typeNames[type] || 'AI';
    }
  }

  start() {
    this.reset();
    this.isRunning = true;
    this.isPaused = false;
    this.gameOver = false;
    this.gameStartTime = Date.now();
    this.winner = null;
    this.logs = [];
    
    this.sharedSeed = Date.now();
    this.leftBag = new BagRandomizer(this.sharedSeed);
    this.rightBag = this.leftBag.clone();
    
    this.spawnInitialPieces();
    
    this.replaySystem.startRecording();
    this.recordState('start');
    
    this.addLog('游戏开始！双方方块序列已同步');
    
    this.gameLoop(performance.now());
  }

  reset() {
    this.leftPlayer.reset();
    this.rightPlayer.reset();
    
    this.leftBag = null;
    this.rightBag = null;
    
    this.isRunning = false;
    this.isPaused = false;
    this.gameOver = false;
    this.gameDuration = 0;
    this.winner = null;
    this.speedMultiplier = 1;
    
    this.dropTimers = { left: 0, right: 0 };
    
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    
    this.logs = [];
  }

  pause() {
    if (!this.isRunning) return;
    this.isPaused = !this.isPaused;
    this.leftPlayer.isPaused = this.isPaused;
    this.rightPlayer.isPaused = this.isPaused;
    
    this.addLog(this.isPaused ? '游戏暂停' : '游戏继续');
  }

  getBagForPlayer(player) {
    return player.side === 'left' ? this.leftBag : this.rightBag;
  }

  spawnInitialPieces() {
    this.leftPlayer.spawnPiece(this.leftBag.next());
    this.leftPlayer.setNextPiece(this.leftBag.peek(1)[0]);
    
    this.rightPlayer.spawnPiece(this.rightBag.next());
    this.rightPlayer.setNextPiece(this.rightBag.peek(1)[0]);
  }

  spawnPieceForPlayer(player) {
    const bag = this.getBagForPlayer(player);
    const piece = bag.next();
    const nextPiece = bag.peek(1)[0];
    
    player.spawnPiece(piece);
    player.setNextPiece(nextPiece);
    
    if (player.pendingAttack > 0) {
      player.applyGarbage();
      player.pendingAttack = 0;
    }
  }

  gameLoop(currentTime) {
    if (!this.isRunning) return;
    
    const deltaTime = currentTime - this.lastFrameTime;
    this.lastFrameTime = currentTime;
    
    if (!this.isPaused && !this.gameOver) {
      this.gameDuration = Date.now() - this.gameStartTime;
      
      this.updateAI('left', deltaTime);
      this.updateAI('right', deltaTime);
      
      this.updateDrop('left', deltaTime);
      this.updateDrop('right', deltaTime);
      
      this.checkGameOver();
      
      if (this.onUpdate) {
        this.onUpdate();
      }
    }
    
    this.animationFrameId = requestAnimationFrame((t) => this.gameLoop(t));
  }

  updateAI(side, deltaTime) {
    const player = side === 'left' ? this.leftPlayer : this.rightPlayer;
    
    if (player.isHuman() || player.gameOver || !player.currentPiece) return;
    
    if (player.ai && !player.ai.thinking && player.ai.currentActions.length === 0) {
      this.thinkForPlayer(player, side);
    }
    
    if (player.ai && player.ai.hasMoreActions()) {
      const prevState = player.currentPiece 
        ? { x: player.currentPiece.x, y: player.currentPiece.y, rotation: player.currentPiece.rotation }
        : null;
      
      const action = player.ai.getNextAction();
      const moved = this.executeAction(side, action);
      
      if (!moved && prevState && player.ai.currentActions.length > 1) {
        const newState = player.currentPiece
          ? { x: player.currentPiece.x, y: player.currentPiece.y, rotation: player.currentPiece.rotation }
          : null;
        
        if (newState && prevState.x === newState.x && prevState.y === newState.y && prevState.rotation === newState.rotation) {
          player.ai.currentActions = [];
          player.ai.actionIndex = 0;
        }
      }
    }
  }

  thinkForPlayer(player, side) {
    if (!player.ai || player.ai.thinking) return;
    
    player.ai.think(
      player.board,
      player.currentPiece,
      player.nextPiece,
      player.holdPiece,
      player.canHold
    );
  }

  updateDrop(side, deltaTime) {
    const player = side === 'left' ? this.leftPlayer : this.rightPlayer;
    
    if (player.gameOver || !player.currentPiece) return;
    
    const dropSpeed = player.getDropSpeed() / this.speedMultiplier;
    
    this.dropTimers[side] += deltaTime;
    
    if (this.dropTimers[side] >= dropSpeed) {
      this.dropTimers[side] = 0;
      
      if (player.moveDown()) {
        this.recordState('drop', side);
      } else {
        const result = player.lockAndClear();
        this.handleLineClear(side, result);
      }
    }
  }

  executeAction(side, action) {
    const player = side === 'left' ? this.leftPlayer : this.rightPlayer;
    
    if (player.gameOver) return false;
    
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
      case 'hold':
        moved = player.hold();
        if (moved && !player.currentPiece) {
          this.spawnPieceForPlayer(player);
        }
        break;
      case 'hardDrop':
        const result = player.hardDrop();
        this.handleLineClear(side, result);
        moved = true;
        break;
    }
    
    if (moved) {
      this.recordState(action, side);
    }
    
    return moved;
  }

  handleLineClear(side, result) {
    const player = side === 'left' ? this.leftPlayer : this.rightPlayer;
    const opponent = side === 'left' ? this.rightPlayer : this.leftPlayer;
    
    if (result.attack > 0 && !opponent.gameOver) {
      opponent.receiveAttack(result.attack);
      opponent.pendingAttack += result.attack;
      
      const playerName = player.name;
      const attackText = result.linesCleared === 4 ? 'Tetris!' : `${result.linesCleared} 行消除`;
      this.addLog(`${playerName}: ${attackText}，向对手发送 ${result.attack} 行垃圾行！`);
    }
    
    this.spawnPieceForPlayer(player);
  }

  checkGameOver() {
    const leftOver = this.leftPlayer.gameOver;
    const rightOver = this.rightPlayer.gameOver;
    
    if (leftOver || rightOver) {
      this.gameOver = true;
      this.isRunning = false;
      
      if (leftOver && rightOver) {
        this.winner = 'draw';
        this.addLog('平局！双方同时游戏结束');
      } else if (leftOver) {
        this.winner = 'right';
        this.addLog(`${this.rightPlayer.name} 获胜！`);
      } else {
        this.winner = 'left';
        this.addLog(`${this.leftPlayer.name} 获胜！`);
      }
      
      this.recordState('gameover');
      this.replaySystem.stopRecording();
      
      this.saveToLeaderboard();
      
      if (this.onGameOver) {
        this.onGameOver(this.winner);
      }
    }
  }

  recordState(action, side = null) {
    this.replaySystem.recordFrame({
      leftState: this.leftPlayer.getState(),
      rightState: this.rightPlayer.getState(),
      action,
      side,
      timestamp: Date.now(),
      gameDuration: this.gameDuration,
      leftBagState: this.leftBag ? this.leftBag.getState() : null,
      rightBagState: this.rightBag ? this.rightBag.getState() : null
    });
  }

  saveToLeaderboard() {
    const entry = {
      date: new Date().toISOString(),
      duration: this.gameDuration,
      winner: this.winner,
      players: {
        left: {
          name: this.leftPlayer.name,
          aiType: this.leftPlayer.aiType,
          score: this.leftPlayer.score,
          lines: this.leftPlayer.lines,
          attack: this.leftPlayer.attack
        },
        right: {
          name: this.rightPlayer.name,
          aiType: this.rightPlayer.aiType,
          score: this.rightPlayer.score,
          lines: this.rightPlayer.lines,
          attack: this.rightPlayer.attack
        }
      },
      replayData: this.replaySystem.getReplayData()
    };
    
    this.leaderboard.addEntry(entry);
  }

  addLog(message) {
    const timestamp = new Date().toLocaleTimeString();
    this.logs.push({ timestamp, message });
    
    if (this.logs.length > 50) {
      this.logs.shift();
    }
  }

  setSpeed(multiplier) {
    this.speedMultiplier = Math.max(0.25, Math.min(multiplier, 4));
  }

  getState() {
    return {
      left: this.leftPlayer.getState(),
      right: this.rightPlayer.getState(),
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      gameOver: this.gameOver,
      gameMode: this.gameMode,
      gameDuration: this.gameDuration,
      winner: this.winner,
      speedMultiplier: this.speedMultiplier,
      logs: [...this.logs]
    };
  }

  getReplaySystem() {
    return this.replaySystem;
  }

  getLeaderboard() {
    return this.leaderboard;
  }

  destroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.isRunning = false;
  }
}
