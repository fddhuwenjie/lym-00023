class AIStrategy {
  constructor(type) {
    this.type = type;
    this.weights = this.getWeights();
  }

  getWeights() {
    switch (this.type) {
      case 'greedy':
        return {
          completeLines: 100,
          heightPenalty: -1,
          holes: -50
        };
      case 'heuristic':
        return HEURISTIC_WEIGHTS;
      case 'neural':
        return NEURAL_WEIGHTS;
      default:
        return HEURISTIC_WEIGHTS;
    }
  }

  evaluate(board, piece, nextPiece = null, holdPiece = null) {
    switch (this.type) {
      case 'greedy':
        return this.evaluateGreedy(board, piece);
      case 'heuristic':
        return this.evaluateHeuristic(board, piece);
      case 'neural':
        return this.evaluateNeural(board, piece);
      default:
        return this.evaluateHeuristic(board, piece);
    }
  }

  evaluateGreedy(board, piece) {
    const testBoard = board.clone();
    const testPiece = piece.clone();
    testPiece.y = board.getGhostPieceY(testPiece);
    
    testBoard.lockPiece(testPiece);
    const lines = testBoard.checkLines();
    
    let score = 0;
    score += lines.length * this.weights.completeLines;
    
    const heights = testBoard.getColumnHeights();
    const maxHeight = Math.max(...heights);
    score += maxHeight * this.weights.heightPenalty;
    
    const holes = testBoard.getHoles();
    score += holes * this.weights.holes;
    
    return score;
  }

  evaluateHeuristic(board, piece) {
    const testBoard = board.clone();
    const testPiece = piece.clone();
    testPiece.y = board.getGhostPieceY(testPiece);
    
    testBoard.lockPiece(testPiece);
    const lines = testBoard.checkLines();
    const linesCleared = lines.length;
    
    const aggregateHeight = testBoard.getAggregateHeight();
    const holes = testBoard.getHoles();
    const bumpiness = testBoard.getBumpiness();
    
    const score = 
      this.weights.aggregateHeight * aggregateHeight +
      this.weights.completeLines * linesCleared +
      this.weights.holes * holes +
      this.weights.bumpiness * bumpiness;
    
    return score;
  }

  evaluateNeural(board, piece) {
    const testBoard = board.clone();
    const testPiece = piece.clone();
    testPiece.y = board.getGhostPieceY(testPiece);
    
    testBoard.lockPiece(testPiece);
    const lines = testBoard.checkLines();
    const linesCleared = lines.length;
    
    const aggregateHeight = testBoard.getAggregateHeight();
    const holes = testBoard.getHoles();
    const bumpiness = testBoard.getBumpiness();
    const maxHeight = testBoard.getMaxHeight();
    const wellDepth = testBoard.getWellDepth();
    
    const score = 
      this.weights.aggregateHeight * aggregateHeight +
      this.weights.completeLines * linesCleared +
      this.weights.holes * holes +
      this.weights.bumpiness * bumpiness +
      this.weights.maxHeight * maxHeight +
      this.weights.wellDepth * wellDepth;
    
    return score;
  }

  findBestMove(board, currentPiece, nextPiece = null, holdPiece = null, canHold = true) {
    let bestScore = -Infinity;
    let bestMoves = [];

    const candidates = this.generateMoveCandidates(board, currentPiece);
    
    for (const move of candidates) {
      const testPiece = currentPiece.clone();
      testPiece.x = move.x;
      testPiece.rotation = move.rotation;
      testPiece.shape = SHAPES[testPiece.type][move.rotation];
      
      if (!board.isValidPosition(testPiece)) continue;
      
      let score = this.evaluate(board, testPiece, nextPiece, holdPiece);
      
      if (nextPiece && this.type !== 'greedy') {
        const testBoard = board.clone();
        const placedPiece = testPiece.clone();
        placedPiece.y = board.getGhostPieceY(placedPiece);
        testBoard.lockPiece(placedPiece);
        const testLines = testBoard.checkLines();
        if (testLines.length > 0) {
          testBoard.clearLines(testLines);
        }
        
        const nextCandidates = this.generateMoveCandidates(testBoard, nextPiece);
        let nextBestScore = -Infinity;
        for (const nextMove of nextCandidates.slice(0, 10)) {
          const nextTestPiece = nextPiece.clone();
          nextTestPiece.x = nextMove.x;
          nextTestPiece.rotation = nextMove.rotation;
          nextTestPiece.shape = SHAPES[nextTestPiece.type][nextMove.rotation];
          if (!testBoard.isValidPosition(nextTestPiece)) continue;
          const nextScore = this.evaluate(testBoard, nextTestPiece);
          nextBestScore = Math.max(nextBestScore, nextScore);
        }
        score += nextBestScore * 0.3;
      }
      
      move.score = score;
      
      if (score > bestScore + 0.001) {
        bestScore = score;
        bestMoves = [move];
      } else if (Math.abs(score - bestScore) < 0.001) {
        bestMoves.push(move);
      }
    }

    if (canHold && holdPiece) {
      const holdCandidates = this.generateMoveCandidates(board, holdPiece);
      for (const move of holdCandidates) {
        const testPiece = holdPiece.clone();
        testPiece.x = move.x;
        testPiece.rotation = move.rotation;
        testPiece.shape = SHAPES[testPiece.type][move.rotation];
        
        if (!board.isValidPosition(testPiece)) continue;
        
        let score = this.evaluate(board, testPiece, nextPiece, currentPiece);
        
        if (score > bestScore + 0.001) {
          bestScore = score;
          bestMoves = [{ ...move, shouldHold: true }];
        } else if (Math.abs(score - bestScore) < 0.001) {
          bestMoves.push({ ...move, shouldHold: true });
        }
      }
    }

    if (bestMoves.length === 0) {
      return { x: currentPiece.x, rotation: currentPiece.rotation, score: 0 };
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  generateMoveCandidates(board, piece) {
    const candidates = [];
    const rotations = piece.type === 'O' ? 1 : (piece.type === 'I' || piece.type === 'S' || piece.type === 'Z' ? 2 : 4);
    
    for (let rotation = 0; rotation < rotations; rotation++) {
      const rotatedShape = SHAPES[piece.type][rotation];
      const pieceWidth = rotatedShape[0].length;
      
      for (let x = -2; x <= COLS - pieceWidth + 2; x++) {
        const testPiece = piece.clone();
        testPiece.x = x;
        testPiece.rotation = rotation;
        testPiece.shape = rotatedShape;
        
        if (board.isValidPosition(testPiece)) {
          candidates.push({ x, rotation });
        }
      }
    }
    
    return candidates;
  }

  generateActionsToTarget(board, currentPiece, targetX, targetRotation) {
    const actions = [];
    let piece = currentPiece.clone();
    
    while (piece.rotation !== targetRotation) {
      const dir = ((targetRotation - piece.rotation) + 4) % 4;
      if (dir <= 2) {
        actions.push('rotate');
        piece.rotate(1);
      } else {
        actions.push('rotateCCW');
        piece.rotate(-1);
      }
    }
    
    while (piece.x !== targetX) {
      if (piece.x < targetX) {
        if (board.isValidPosition(piece, 1, 0)) {
          actions.push('right');
          piece.move(1, 0);
        } else {
          break;
        }
      } else {
        if (board.isValidPosition(piece, -1, 0)) {
          actions.push('left');
          piece.move(-1, 0);
        } else {
          break;
        }
      }
    }
    
    actions.push('hardDrop');
    
    return actions;
  }
}

class AIPlayer {
  constructor(strategyType) {
    this.strategy = new AIStrategy(strategyType);
    this.currentActions = [];
    this.actionIndex = 0;
    this.thinking = false;
    this.lastMoveTime = 0;
    this.moveDelay = AI_THINK_TIME[strategyType] || 100;
  }

  setStrategy(type) {
    this.strategy = new AIStrategy(type);
    this.moveDelay = AI_THINK_TIME[type] || 100;
    this.currentActions = [];
    this.actionIndex = 0;
  }

  async think(board, currentPiece, nextPiece, holdPiece, canHold) {
    if (this.thinking) return null;
    
    this.thinking = true;
    
    return new Promise(resolve => {
      setTimeout(() => {
        const bestMove = this.strategy.findBestMove(
          board, currentPiece, nextPiece, holdPiece, canHold
        );
        
        if (bestMove.shouldHold) {
          this.currentActions = ['hold'];
        } else {
          this.currentActions = this.strategy.generateActionsToTarget(
            board, currentPiece, bestMove.x, bestMove.rotation
          );
        }
        
        this.actionIndex = 0;
        this.thinking = false;
        resolve(this.currentActions);
      }, this.moveDelay);
    });
  }

  getNextAction() {
    if (this.actionIndex < this.currentActions.length) {
      return this.currentActions[this.actionIndex++];
    }
    return null;
  }

  hasMoreActions() {
    return this.actionIndex < this.currentActions.length;
  }

  reset() {
    this.currentActions = [];
    this.actionIndex = 0;
    this.thinking = false;
  }
}
