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

  tryRotate(board, piece, dir) {
    const rotatedShape = piece.getRotatedShape(dir);
    const kicks = [0, -1, 1, -2, 2];
    
    for (const kick of kicks) {
      if (board.isValidPosition(piece, kick, 0, rotatedShape)) {
        piece.rotate(dir);
        piece.x += kick;
        return true;
      }
    }
    return false;
  }

  generateActionsToTarget(board, currentPiece, targetX, targetRotation) {
    const strategies = [
      this.generateActionsRotateFirst.bind(this),
      this.generateActionsMoveFirst.bind(this)
    ];
    
    let bestActions = null;
    let bestDistance = Infinity;
    
    for (const strategy of strategies) {
      const result = strategy(board, currentPiece, targetX, targetRotation);
      if (result && result.actions.length > 0) {
        const finalPiece = result.finalPiece;
        const distance = Math.abs(finalPiece.x - targetX) + Math.abs(finalPiece.rotation - targetRotation);
        if (distance < bestDistance || (distance === bestDistance && result.actions.length < bestActions.length)) {
          bestDistance = distance;
          bestActions = result.actions;
        }
      }
    }
    
    if (bestActions && bestActions.length > 0) {
      return bestActions;
    }
    
    return ['hardDrop'];
  }

  generateActionsRotateFirst(board, currentPiece, targetX, targetRotation) {
    const actions = [];
    const piece = currentPiece.clone();
    
    let rotationSuccess = true;
    while (piece.rotation !== targetRotation) {
      const diff = ((targetRotation - piece.rotation) + 4) % 4;
      const dir = diff <= 2 ? 1 : -1;
      
      if (this.tryRotate(board, piece, dir)) {
        actions.push(dir === 1 ? 'rotate' : 'rotateCCW');
      } else {
        rotationSuccess = false;
        break;
      }
    }
    
    if (!rotationSuccess) {
      return null;
    }
    
    let moveSuccess = true;
    const maxAttempts = 20;
    let attempts = 0;
    while (piece.x !== targetX && attempts < maxAttempts) {
      attempts++;
      const dx = piece.x < targetX ? 1 : -1;
      if (board.isValidPosition(piece, dx, 0)) {
        piece.move(dx, 0);
        actions.push(dx === 1 ? 'right' : 'left');
      } else {
        moveSuccess = false;
        break;
      }
    }
    
    actions.push('hardDrop');
    
    return { actions, finalPiece: piece, success: piece.x === targetX && piece.rotation === targetRotation };
  }

  generateActionsMoveFirst(board, currentPiece, targetX, targetRotation) {
    const actions = [];
    const piece = currentPiece.clone();
    
    let moveSuccess = true;
    const maxAttempts = 20;
    let attempts = 0;
    
    const testRotatedPiece = piece.clone();
    testRotatedPiece.rotation = targetRotation;
    testRotatedPiece.shape = SHAPES[testRotatedPiece.type][targetRotation];
    const pieceWidth = testRotatedPiece.getWidth();
    let safeTargetX = Math.max(0, Math.min(targetX, COLS - pieceWidth));
    
    while (piece.x !== safeTargetX && attempts < maxAttempts) {
      attempts++;
      const dx = piece.x < safeTargetX ? 1 : -1;
      if (board.isValidPosition(piece, dx, 0)) {
        piece.move(dx, 0);
        actions.push(dx === 1 ? 'right' : 'left');
      } else {
        break;
      }
    }
    
    let rotationSuccess = true;
    attempts = 0;
    while (piece.rotation !== targetRotation && attempts < 5) {
      attempts++;
      const diff = ((targetRotation - piece.rotation) + 4) % 4;
      const dir = diff <= 2 ? 1 : -1;
      
      if (this.tryRotate(board, piece, dir)) {
        actions.push(dir === 1 ? 'rotate' : 'rotateCCW');
      } else {
        rotationSuccess = false;
        break;
      }
    }
    
    if (piece.x !== safeTargetX) {
      attempts = 0;
      while (piece.x !== safeTargetX && attempts < maxAttempts) {
        attempts++;
        const dx = piece.x < safeTargetX ? 1 : -1;
        if (board.isValidPosition(piece, dx, 0)) {
          piece.move(dx, 0);
          actions.push(dx === 1 ? 'right' : 'left');
        } else {
          break;
        }
      }
    }
    
    actions.push('hardDrop');
    
    return { actions, finalPiece: piece, success: piece.x === safeTargetX && piece.rotation === targetRotation };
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
