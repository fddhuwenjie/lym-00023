class UIRenderer {
  constructor(game) {
    this.game = game;
    this.canvases = {
      left: document.querySelector('.game-canvas[data-side="left"]'),
      right: document.querySelector('.game-canvas[data-side="right"]')
    };
    this.holdCanvases = {
      left: document.querySelector('.hold-canvas[data-side="left"]'),
      right: document.querySelector('.hold-canvas[data-side="right"]')
    };
    this.nextCanvases = {
      left: document.querySelector('.next-canvas[data-side="left"]'),
      right: document.querySelector('.next-canvas[data-side="right"]')
    };
    this.ctxs = {
      left: this.canvases.left.getContext('2d'),
      right: this.canvases.right.getContext('2d')
    };
    this.holdCtxs = {
      left: this.holdCanvases.left.getContext('2d'),
      right: this.holdCanvases.right.getContext('2d')
    };
    this.nextCtxs = {
      left: this.nextCanvases.left.getContext('2d'),
      right: this.nextCanvases.right.getContext('2d')
    };
  }

  render() {
    this.renderBoard('left');
    this.renderBoard('right');
    this.renderHold('left');
    this.renderHold('right');
    this.renderNext('left');
    this.renderNext('right');
    this.updateStats();
    this.updateLog();
  }

  renderBoard(side) {
    const player = side === 'left' ? this.game.leftPlayer : this.game.rightPlayer;
    const ctx = this.ctxs[side];
    const canvas = this.canvases[side];
    
    ctx.fillStyle = COLORS.EMPTY;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    this.drawGrid(ctx, canvas.width, canvas.height);
    
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const cell = player.board.grid[y][x];
        if (cell) {
          this.drawBlock(ctx, x, y, cell.color);
        }
      }
    }
    
    if (player.currentPiece && !player.gameOver) {
      const ghostY = player.getGhostY();
      this.drawGhostPiece(ctx, player.currentPiece, ghostY);
      this.drawPiece(ctx, player.currentPiece);
    }
    
    if (player.board.pendingGarbage > 0) {
      this.drawGarbageIndicator(ctx, player.board.pendingGarbage);
    }
  }

  drawGrid(ctx, width, height) {
    ctx.strokeStyle = COLORS.GRID;
    ctx.lineWidth = 0.5;
    
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * BLOCK_SIZE, 0);
      ctx.lineTo(x * BLOCK_SIZE, height);
      ctx.stroke();
    }
    
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * BLOCK_SIZE);
      ctx.lineTo(width, y * BLOCK_SIZE);
      ctx.stroke();
    }
  }

  drawBlock(ctx, x, y, color, size = BLOCK_SIZE) {
    const px = x * size;
    const py = y * size;
    
    ctx.fillStyle = color;
    ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(px + 1, py + 1, size - 2, 3);
    ctx.fillRect(px + 1, py + 1, 3, size - 2);
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(px + 1, py + size - 4, size - 2, 3);
    ctx.fillRect(px + size - 4, py + 1, 3, size - 2);
  }

  drawPiece(ctx, piece) {
    const blocks = piece.getBlocks();
    for (const block of blocks) {
      if (block.y >= 0) {
        this.drawBlock(ctx, block.x, block.y, block.color);
      }
    }
  }

  drawGhostPiece(ctx, piece, ghostY) {
    const shape = piece.shape;
    const offsetY = ghostY - piece.y;
    
    ctx.globalAlpha = 0.3;
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (shape[y][x]) {
          const drawY = piece.y + y + offsetY;
          if (drawY >= 0) {
            this.drawBlock(ctx, piece.x + x, drawY, piece.color);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  drawGarbageIndicator(ctx, lines) {
    ctx.fillStyle = 'rgba(255, 0, 0, 0.7)';
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`垃圾行: ${lines}`, 150, 30);
  }

  renderHold(side) {
    const player = side === 'left' ? this.game.leftPlayer : this.game.rightPlayer;
    const ctx = this.holdCtxs[side];
    const canvas = this.holdCanvases[side];
    
    ctx.fillStyle = COLORS.EMPTY;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if (player.holdPiece) {
      this.drawPreviewPiece(ctx, player.holdPiece, canvas.width, canvas.height, !player.canHold);
    }
  }

  renderNext(side) {
    const player = side === 'left' ? this.game.leftPlayer : this.game.rightPlayer;
    const ctx = this.nextCtxs[side];
    const canvas = this.nextCanvases[side];
    
    ctx.fillStyle = COLORS.EMPTY;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if (player.nextPiece) {
      this.drawPreviewPiece(ctx, player.nextPiece, canvas.width, canvas.height);
    }
  }

  drawPreviewPiece(ctx, piece, canvasWidth, canvasHeight, disabled = false) {
    const shape = piece.shape;
    const offsetX = (canvasWidth - shape[0].length * PREVIEW_BLOCK_SIZE) / 2;
    const offsetY = (canvasHeight - shape.length * PREVIEW_BLOCK_SIZE) / 2;
    
    if (disabled) {
      ctx.globalAlpha = 0.5;
    }
    
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (shape[y][x]) {
          const px = offsetX + x * PREVIEW_BLOCK_SIZE;
          const py = offsetY + y * PREVIEW_BLOCK_SIZE;
          
          ctx.fillStyle = piece.color;
          ctx.fillRect(px + 1, py + 1, PREVIEW_BLOCK_SIZE - 2, PREVIEW_BLOCK_SIZE - 2);
          
          ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
          ctx.fillRect(px + 1, py + 1, PREVIEW_BLOCK_SIZE - 2, 3);
          ctx.fillRect(px + 1, py + 1, 3, PREVIEW_BLOCK_SIZE - 2);
          
          ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.fillRect(px + 1, py + PREVIEW_BLOCK_SIZE - 4, PREVIEW_BLOCK_SIZE - 2, 3);
          ctx.fillRect(px + PREVIEW_BLOCK_SIZE - 4, py + 1, 3, PREVIEW_BLOCK_SIZE - 2);
        }
      }
    }
    
    ctx.globalAlpha = 1;
  }

  updateStats() {
    const sides = ['left', 'right'];
    
    for (const side of sides) {
      const player = side === 'left' ? this.game.leftPlayer : this.game.rightPlayer;
      
      document.querySelector(`.score[data-side="${side}"]`).textContent = player.score;
      document.querySelector(`.lines[data-side="${side}"]`).textContent = player.lines;
      document.querySelector(`.attack[data-side="${side}"]`).textContent = player.attack;
      document.querySelector(`.time[data-side="${side}"]`).textContent = 
        Math.floor(this.game.gameDuration / 1000) + 's';
      
      document.querySelector(`.player-panel.${side} .player-name`).textContent = player.name;
      
      const overlay = document.querySelector(`.game-over-overlay[data-side="${side}"]`);
      if (player.gameOver) {
        overlay.style.display = 'flex';
        overlay.querySelector('.final-score').textContent = `得分: ${player.score}`;
      } else {
        overlay.style.display = 'none';
      }
    }
    
    document.getElementById('speedValue').textContent = this.game.speedMultiplier + 'x';
  }

  updateLog() {
    const logContent = document.getElementById('logContent');
    logContent.innerHTML = '';
    
    for (let i = this.game.logs.length - 1; i >= 0; i--) {
      const log = this.game.logs[i];
      const div = document.createElement('div');
      div.className = 'log-item';
      div.innerHTML = `<span class="log-time">[${log.timestamp}]</span> ${log.message}`;
      logContent.appendChild(div);
    }
  }

  renderReplayFrame(frame) {
    if (!frame) return;
    
    const tempLeftState = this.game.leftPlayer.getState();
    const tempRightState = this.game.rightPlayer.getState();
    
    this.game.leftPlayer.setState(frame.leftState);
    this.game.rightPlayer.setState(frame.rightState);
    
    this.render();
    
    this.game.leftPlayer.setState(tempLeftState);
    this.game.rightPlayer.setState(tempRightState);
  }

  updateLeaderboard(sortBy = 'score') {
    const entries = this.game.leaderboard.getTopEntries(10, sortBy);
    const list = document.getElementById('leaderboardList');
    list.innerHTML = '';
    
    if (entries.length === 0) {
      list.innerHTML = '<div class="empty-leaderboard">暂无记录</div>';
      return;
    }
    
    entries.forEach((entry, index) => {
      const div = document.createElement('div');
      div.className = 'leaderboard-item';
      
      const maxScore = Math.max(entry.players.left.score, entry.players.right.score);
      const duration = Math.floor(entry.duration / 1000);
      const date = new Date(entry.date).toLocaleDateString();
      
      const winnerText = entry.winner === 'left' ? entry.players.left.name :
                        entry.winner === 'right' ? entry.players.right.name : '平局';
      
      div.innerHTML = `
        <div class="rank">${index + 1}</div>
        <div class="info">
          <div class="names">${entry.players.left.name} vs ${entry.players.right.name}</div>
          <div class="winner">胜者: ${winnerText}</div>
          <div class="date">${date}</div>
        </div>
        <div class="score">${maxScore}</div>
        <div class="duration">${duration}s</div>
      `;
      
      list.appendChild(div);
    });
  }

  showReplayControls() {
    document.querySelector('.replay-controls').style.display = 'block';
  }

  hideReplayControls() {
    document.querySelector('.replay-controls').style.display = 'none';
  }

  updateReplayUI() {
    const replay = this.game.getReplaySystem();
    const current = replay.getCurrentFrameIndex() + 1;
    const total = replay.getTotalFrames();
    
    document.getElementById('replayStep').textContent = `${current} / ${total}`;
    
    const slider = document.getElementById('replaySlider');
    slider.max = total - 1;
    slider.value = replay.getCurrentFrameIndex();
  }

  setShareStatus(message, isError = false) {
    const status = document.getElementById('shareStatus');
    status.textContent = message;
    status.className = 'share-status' + (isError ? ' error' : '');
    
    setTimeout(() => {
      status.textContent = '';
      status.className = 'share-status';
    }, 3000);
  }
}
