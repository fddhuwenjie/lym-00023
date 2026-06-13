class App {
  constructor() {
    this.game = new Game();
    this.ui = new UIRenderer(this.game);
    this.keyboard = new KeyboardController(this.game);
    
    this.isReplayMode = false;
    this.currentSortBy = 'score';
    
    this.setupEventListeners();
    this.init();
  }

  init() {
    this.game.onUpdate = () => {
      this.ui.render();
    };
    
    this.game.onGameOver = (winner) => {
      this.ui.render();
      this.updateLeaderboard();
      if (this.game.getReplaySystem().hasFrames()) {
        this.ui.showReplayControls();
        this.ui.updateReplayUI();
      }
    };
    
    const replaySystem = this.game.getReplaySystem();
    replaySystem.onFrameChange = (frame, index) => {
      this.ui.renderReplayFrame(frame);
      this.ui.updateReplayUI();
    };
    
    replaySystem.onReplayEnd = () => {
      document.getElementById('replayPlay').textContent = '播放';
    };
    
    this.game.setGameMode('pve');
    this.updateAISelectors();
    this.updateLeaderboard();
    this.ui.render();
  }

  setupEventListeners() {
    document.getElementById('startBtn').addEventListener('click', () => this.startGame());
    document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
    document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());
    document.getElementById('speedUpBtn').addEventListener('click', () => this.adjustSpeed(0.5));
    document.getElementById('speedDownBtn').addEventListener('click', () => this.adjustSpeed(-0.5));
    
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.setGameMode(e.target.dataset.mode));
    });
    
    document.querySelectorAll('.ai-type').forEach(select => {
      select.addEventListener('change', (e) => {
        const side = e.target.dataset.side;
        const type = e.target.value;
        this.game.setPlayerAIType(side, type);
        this.ui.render();
      });
    });
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.setLeaderboardSort(e.target.dataset.tab));
    });
    
    document.getElementById('clearLeaderboard').addEventListener('click', () => this.clearLeaderboard());
    
    document.getElementById('replayPrev').addEventListener('click', () => this.replayPrev());
    document.getElementById('replayNext').addEventListener('click', () => this.replayNext());
    document.getElementById('replayPlay').addEventListener('click', () => this.toggleReplayPlay());
    document.getElementById('replayExit').addEventListener('click', () => this.exitReplay());
    document.getElementById('replaySlider').addEventListener('input', (e) => this.replaySeek(e.target.value));
    
    document.getElementById('exportReplay').addEventListener('click', () => this.exportReplay());
    document.getElementById('importReplay').addEventListener('click', () => document.getElementById('importFile').click());
    document.getElementById('importFile').addEventListener('change', (e) => this.importReplay(e));
  }

  startGame() {
    if (this.isReplayMode) {
      this.exitReplay();
    }
    
    this.ui.hideReplayControls();
    this.game.start();
    this.ui.render();
  }

  togglePause() {
    if (!this.game.isRunning) return;
    this.game.pause();
    this.ui.render();
  }

  resetGame() {
    this.exitReplay();
    this.game.reset();
    this.ui.hideReplayControls();
    this.ui.render();
  }

  adjustSpeed(delta) {
    const newSpeed = Math.max(0.25, Math.min(this.game.speedMultiplier + delta, 4));
    this.game.setSpeed(newSpeed);
    this.ui.render();
  }

  setGameMode(mode) {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    
    this.game.setGameMode(mode);
    this.updateAISelectors();
    this.ui.render();
  }

  updateAISelectors() {
    document.querySelector('.ai-type[data-side="left"]').value = this.game.leftPlayer.aiType;
    document.querySelector('.ai-type[data-side="right"]').value = this.game.rightPlayer.aiType;
  }

  setLeaderboardSort(sortBy) {
    this.currentSortBy = sortBy;
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === sortBy);
    });
    this.updateLeaderboard();
  }

  updateLeaderboard() {
    this.ui.updateLeaderboard(this.currentSortBy);
  }

  clearLeaderboard() {
    if (confirm('确定要清空排行榜吗？')) {
      this.game.getLeaderboard().clear();
      this.updateLeaderboard();
    }
  }

  replayPrev() {
    const replay = this.game.getReplaySystem();
    if (replay.hasFrames()) {
      replay.prevFrame();
    }
  }

  replayNext() {
    const replay = this.game.getReplaySystem();
    if (replay.hasFrames()) {
      replay.nextFrame();
    }
  }

  toggleReplayPlay() {
    const replay = this.game.getReplaySystem();
    if (replay.isPlaying) {
      replay.pause();
      document.getElementById('replayPlay').textContent = '播放';
    } else {
      if (!this.isReplayMode) {
        this.enterReplayMode();
      }
      replay.play(1);
      document.getElementById('replayPlay').textContent = '暂停';
    }
  }

  replaySeek(value) {
    const replay = this.game.getReplaySystem();
    replay.goToFrame(parseInt(value));
  }

  enterReplayMode() {
    if (!this.game.getReplaySystem().hasFrames()) {
      this.ui.setShareStatus('没有可回放的对局数据', true);
      return;
    }
    
    this.isReplayMode = true;
    this.game.isRunning = false;
    
    const replay = this.game.getReplaySystem();
    replay.startReplay();
    
    document.getElementById('replayPlay').textContent = '播放';
    this.ui.updateReplayUI();
  }

  exitReplay() {
    this.isReplayMode = false;
    const replay = this.game.getReplaySystem();
    replay.stopReplay();
    
    document.getElementById('replayPlay').textContent = '播放';
    
    if (!this.game.isRunning && !this.game.gameOver) {
      this.ui.render();
    }
  }

  exportReplay() {
    const replayData = this.game.getReplaySystem().getReplayData();
    
    if (!replayData || replayData.frames.length === 0) {
      this.ui.setShareStatus('没有可导出的回放数据', true);
      return;
    }
    
    const dataStr = JSON.stringify(replayData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(dataBlob);
    link.download = `tetris-replay-${Date.now()}.json`;
    link.click();
    
    URL.revokeObjectURL(link.href);
    this.ui.setShareStatus('回放已导出');
  }

  importReplay(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        const replay = this.game.getReplaySystem();
        
        if (replay.loadReplayData(data)) {
          this.exitReplay();
          this.enterReplayMode();
          this.ui.setShareStatus('回放导入成功');
        } else {
          this.ui.setShareStatus('回放数据格式错误', true);
        }
      } catch (err) {
        console.error('Import error:', err);
        this.ui.setShareStatus('文件解析失败', true);
      }
    };
    
    reader.readAsText(file);
    event.target.value = '';
  }

  destroy() {
    this.keyboard.destroy();
    this.game.destroy();
  }
}

let app = null;

document.addEventListener('DOMContentLoaded', () => {
  app = new App();
});

window.addEventListener('beforeunload', () => {
  if (app) {
    app.destroy();
  }
});
