class Board {
  constructor() {
    this.grid = this.createEmptyGrid();
    this.pendingGarbage = 0;
  }

  createEmptyGrid() {
    return Array(ROWS).fill(null).map(() => Array(COLS).fill(null));
  }

  reset() {
    this.grid = this.createEmptyGrid();
    this.pendingGarbage = 0;
  }

  isValidPosition(piece, offsetX = 0, offsetY = 0, shape = null) {
    const testShape = shape || piece.shape;
    for (let y = 0; y < testShape.length; y++) {
      for (let x = 0; x < testShape[y].length; x++) {
        if (testShape[y][x]) {
          const newX = piece.x + x + offsetX;
          const newY = piece.y + y + offsetY;
          
          if (newX < 0 || newX >= COLS || newY >= ROWS) {
            return false;
          }
          
          if (newY >= 0 && this.grid[newY][newX]) {
            return false;
          }
        }
      }
    }
    return true;
  }

  lockPiece(piece) {
    const blocks = piece.getBlocks();
    for (const block of blocks) {
      if (block.y >= 0 && block.y < ROWS && block.x >= 0 && block.x < COLS) {
        this.grid[block.y][block.x] = { color: block.color, type: block.type };
      }
    }
  }

  checkLines() {
    const linesCleared = [];
    for (let y = ROWS - 1; y >= 0; y--) {
      if (this.grid[y].every(cell => cell !== null)) {
        linesCleared.push(y);
      }
    }
    return linesCleared;
  }

  clearLines(lines) {
    for (const line of lines) {
      this.grid.splice(line, 1);
      this.grid.unshift(Array(COLS).fill(null));
    }
    return lines.length;
  }

  addGarbage(lines) {
    if (lines <= 0) return;
    
    const holeIndex = Math.floor(Math.random() * COLS);
    
    for (let i = 0; i < lines; i++) {
      const garbageRow = Array(COLS).fill(null).map((_, x) => 
        x === holeIndex ? null : { color: COLORS.GARBAGE, type: 'GARBAGE' }
      );
      
      this.grid.push(garbageRow);
      if (this.grid.length > ROWS) {
        this.grid.shift();
      }
    }
    
    return holeIndex;
  }

  queueGarbage(lines) {
    this.pendingGarbage += lines;
  }

  applyPendingGarbage() {
    if (this.pendingGarbage > 0) {
      const hole = this.addGarbage(this.pendingGarbage);
      this.pendingGarbage = 0;
      return hole;
    }
    return -1;
  }

  getGhostPieceY(piece) {
    let ghostY = piece.y;
    while (this.isValidPosition(piece, 0, ghostY - piece.y + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  getColumnHeights() {
    const heights = [];
    for (let x = 0; x < COLS; x++) {
      let height = 0;
      for (let y = 0; y < ROWS; y++) {
        if (this.grid[y][x]) {
          height = ROWS - y;
          break;
        }
      }
      heights.push(height);
    }
    return heights;
  }

  getAggregateHeight() {
    return this.getColumnHeights().reduce((a, b) => a + b, 0);
  }

  getMaxHeight() {
    return Math.max(...this.getColumnHeights());
  }

  getHoles() {
    let holes = 0;
    const heights = this.getColumnHeights();
    for (let x = 0; x < COLS; x++) {
      let foundBlock = false;
      for (let y = 0; y < ROWS; y++) {
        if (this.grid[y][x]) {
          foundBlock = true;
        } else if (foundBlock && y < ROWS - heights[x]) {
          holes++;
        }
      }
    }
    return holes;
  }

  getBumpiness() {
    const heights = this.getColumnHeights();
    let bumpiness = 0;
    for (let i = 0; i < heights.length - 1; i++) {
      bumpiness += Math.abs(heights[i] - heights[i + 1]);
    }
    return bumpiness;
  }

  getWellDepth() {
    const heights = this.getColumnHeights();
    let totalWellDepth = 0;
    for (let x = 0; x < COLS; x++) {
      let wellDepth = 0;
      const leftHeight = x > 0 ? heights[x - 1] : Infinity;
      const rightHeight = x < COLS - 1 ? heights[x + 1] : Infinity;
      const minSideHeight = Math.min(leftHeight, rightHeight);
      
      if (heights[x] < minSideHeight) {
        wellDepth = minSideHeight - heights[x];
      }
      totalWellDepth += wellDepth;
    }
    return totalWellDepth;
  }

  clone() {
    const newBoard = new Board();
    newBoard.grid = this.grid.map(row => row.map(cell => cell ? { ...cell } : null));
    newBoard.pendingGarbage = this.pendingGarbage;
    return newBoard;
  }

  getState() {
    return {
      grid: this.grid.map(row => row.map(cell => cell ? { ...cell } : null)),
      pendingGarbage: this.pendingGarbage
    };
  }

  setState(state) {
    this.grid = state.grid.map(row => row.map(cell => cell ? { ...cell } : null));
    this.pendingGarbage = state.pendingGarbage || 0;
  }

  isGameOver() {
    for (let x = 0; x < COLS; x++) {
      if (this.grid[0][x] || this.grid[1][x]) {
        return true;
      }
    }
    return false;
  }
}
