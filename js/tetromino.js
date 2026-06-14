class Tetromino {
  constructor(type) {
    this.type = type;
    this.rotation = 0;
    this.shape = SHAPES[type][this.rotation];
    this.color = COLORS[type];
    this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
    this.y = 0;
  }

  rotate(dir = 1) {
    this.rotation = (this.rotation + dir + 4) % 4;
    this.shape = SHAPES[this.type][this.rotation];
    return this;
  }

  getRotatedShape(dir = 1) {
    const rotation = (this.rotation + dir + 4) % 4;
    return SHAPES[this.type][rotation];
  }

  move(dx, dy) {
    this.x += dx;
    this.y += dy;
    return this;
  }

  clone() {
    const clone = new Tetromino(this.type);
    clone.rotation = this.rotation;
    clone.shape = this.shape.map(row => [...row]);
    clone.x = this.x;
    clone.y = this.y;
    return clone;
  }

  getBlocks() {
    const blocks = [];
    for (let y = 0; y < this.shape.length; y++) {
      for (let x = 0; x < this.shape[y].length; x++) {
        if (this.shape[y][x]) {
          blocks.push({ x: this.x + x, y: this.y + y, color: this.color, type: this.type });
        }
      }
    }
    return blocks;
  }

  getWidth() {
    return this.shape[0].length;
  }

  getHeight() {
    return this.shape.length;
  }
}

class BagRandomizer {
  constructor(seed = Date.now()) {
    this.initialSeed = seed;
    this.bag = [];
    this.seed = seed;
    this.history = [];
    this.refillBag();
  }

  seededRandom() {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }

  refillBag() {
    const pieces = [...TETROMINO_TYPES];
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(this.seededRandom() * (i + 1));
      [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
    }
    this.bag.push(...pieces);
  }

  next() {
    if (this.bag.length < 7) {
      this.refillBag();
    }
    const piece = this.bag.shift();
    this.history.push(piece);
    return new Tetromino(piece);
  }

  peek(n = 1) {
    while (this.bag.length < n) {
      this.refillBag();
    }
    return this.bag.slice(0, n).map(type => new Tetromino(type));
  }

  clone() {
    const newBag = new BagRandomizer(this.initialSeed);
    newBag.bag = [...this.bag];
    newBag.seed = this.seed;
    newBag.history = [...this.history];
    return newBag;
  }

  getState() {
    return {
      bag: [...this.bag],
      seed: this.seed,
      initialSeed: this.initialSeed,
      history: [...this.history]
    };
  }

  setState(state) {
    this.bag = [...state.bag];
    this.seed = state.seed;
    this.initialSeed = state.initialSeed !== undefined ? state.initialSeed : this.initialSeed;
    this.history = [...state.history];
  }
}
