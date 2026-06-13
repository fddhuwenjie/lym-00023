class ReplaySystem {
  constructor() {
    this.frames = [];
    this.isRecording = false;
    this.isReplaying = false;
    this.currentFrameIndex = 0;
    this.playbackSpeed = 1;
    this.isPlaying = false;
    this.playbackTimer = null;
    this.onFrameChange = null;
    this.onReplayEnd = null;
  }

  startRecording() {
    this.frames = [];
    this.isRecording = true;
    this.isReplaying = false;
    this.currentFrameIndex = 0;
  }

  stopRecording() {
    this.isRecording = false;
  }

  recordFrame(frameData) {
    if (!this.isRecording) return;
    
    this.frames.push(JSON.parse(JSON.stringify(frameData)));
  }

  startReplay() {
    if (this.frames.length === 0) return false;
    
    this.isReplaying = true;
    this.isRecording = false;
    this.currentFrameIndex = 0;
    this.isPlaying = false;
    
    this.applyFrame(this.currentFrameIndex);
    
    return true;
  }

  stopReplay() {
    this.isReplaying = false;
    this.isPlaying = false;
    if (this.playbackTimer) {
      clearInterval(this.playbackTimer);
      this.playbackTimer = null;
    }
  }

  applyFrame(index) {
    if (index < 0 || index >= this.frames.length) return null;
    
    this.currentFrameIndex = index;
    const frame = this.frames[index];
    
    if (this.onFrameChange) {
      this.onFrameChange(frame, index);
    }
    
    return frame;
  }

  nextFrame() {
    if (this.currentFrameIndex < this.frames.length - 1) {
      return this.applyFrame(this.currentFrameIndex + 1);
    }
    
    if (this.onReplayEnd) {
      this.onReplayEnd();
    }
    
    return null;
  }

  prevFrame() {
    if (this.currentFrameIndex > 0) {
      return this.applyFrame(this.currentFrameIndex - 1);
    }
    return null;
  }

  goToFrame(index) {
    if (index >= 0 && index < this.frames.length) {
      return this.applyFrame(index);
    }
    return null;
  }

  play(speed = 1) {
    if (this.isPlaying) return;
    
    this.isPlaying = true;
    this.playbackSpeed = speed;
    
    const frameInterval = 100 / speed;
    
    this.playbackTimer = setInterval(() => {
      if (this.currentFrameIndex < this.frames.length - 1) {
        this.nextFrame();
      } else {
        this.pause();
        if (this.onReplayEnd) {
          this.onReplayEnd();
        }
      }
    }, frameInterval);
  }

  pause() {
    this.isPlaying = false;
    if (this.playbackTimer) {
      clearInterval(this.playbackTimer);
      this.playbackTimer = null;
    }
  }

  togglePlayPause() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play(this.playbackSpeed);
    }
  }

  setPlaybackSpeed(speed) {
    this.playbackSpeed = Math.max(0.25, Math.min(speed, 8));
    
    if (this.isPlaying) {
      this.pause();
      this.play(this.playbackSpeed);
    }
  }

  getTotalFrames() {
    return this.frames.length;
  }

  getCurrentFrameIndex() {
    return this.currentFrameIndex;
  }

  getCurrentFrame() {
    return this.frames[this.currentFrameIndex];
  }

  hasFrames() {
    return this.frames.length > 0;
  }

  getReplayData() {
    return {
      frames: [...this.frames],
      metadata: {
        totalFrames: this.frames.length,
        duration: this.frames.length > 0 
          ? this.frames[this.frames.length - 1].gameDuration 
          : 0,
        recordedAt: new Date().toISOString()
      }
    };
  }

  loadReplayData(data) {
    if (!data || !data.frames || !Array.isArray(data.frames)) {
      return false;
    }
    
    this.frames = [...data.frames];
    this.isReplaying = false;
    this.isRecording = false;
    this.currentFrameIndex = 0;
    this.isPlaying = false;
    
    return true;
  }

  exportToJSON() {
    return JSON.stringify(this.getReplayData(), null, 2);
  }

  importFromJSON(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      return this.loadReplayData(data);
    } catch (e) {
      console.error('Failed to parse replay JSON:', e);
      return false;
    }
  }

  destroy() {
    this.stopReplay();
    this.frames = [];
  }
}
