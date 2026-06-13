class Leaderboard {
  constructor() {
    this.storageKey = 'tetris_ai_battle_leaderboard';
    this.maxEntries = 50;
    this.entries = this.loadEntries();
  }

  loadEntries() {
    try {
      const data = localStorage.getItem(this.storageKey);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Failed to load leaderboard:', e);
    }
    return [];
  }

  saveEntries() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.entries));
    } catch (e) {
      console.error('Failed to save leaderboard:', e);
    }
  }

  addEntry(entry) {
    const newEntry = {
      id: Date.now(),
      ...entry
    };
    
    this.entries.unshift(newEntry);
    
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(0, this.maxEntries);
    }
    
    this.saveEntries();
    
    return newEntry;
  }

  getEntries(sortBy = 'score') {
    const entries = [...this.entries];
    
    if (sortBy === 'score') {
      return entries.sort((a, b) => {
        const scoreA = Math.max(
          a.players.left.score,
          a.players.right.score
        );
        const scoreB = Math.max(
          b.players.left.score,
          b.players.right.score
        );
        return scoreB - scoreA;
      });
    } else if (sortBy === 'time') {
      return entries.sort((a, b) => b.duration - a.duration);
    }
    
    return entries;
  }

  getTopEntries(n = 10, sortBy = 'score') {
    return this.getEntries(sortBy).slice(0, n);
  }

  deleteEntry(id) {
    this.entries = this.entries.filter(e => e.id !== id);
    this.saveEntries();
  }

  clear() {
    this.entries = [];
    this.saveEntries();
  }

  getHighestScore() {
    if (this.entries.length === 0) return 0;
    
    return Math.max(...this.entries.map(e => 
      Math.max(e.players.left.score, e.players.right.score)
    ));
  }

  getLongestDuration() {
    if (this.entries.length === 0) return 0;
    
    return Math.max(...this.entries.map(e => e.duration));
  }

  getStats() {
    if (this.entries.length === 0) {
      return {
        totalGames: 0,
        highestScore: 0,
        longestDuration: 0,
        averageScore: 0,
        averageDuration: 0
      };
    }
    
    const scores = this.entries.map(e => 
      Math.max(e.players.left.score, e.players.right.score)
    );
    const durations = this.entries.map(e => e.duration);
    
    return {
      totalGames: this.entries.length,
      highestScore: Math.max(...scores),
      longestDuration: Math.max(...durations),
      averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      averageDuration: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    };
  }
}
