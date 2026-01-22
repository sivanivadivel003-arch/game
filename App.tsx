
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Direction, Point, GameState, GeminiReview } from './types';
import { GRID_SIZE, INITIAL_SPEED, INITIAL_SNAKE, SPEED_INCREMENT, MIN_SPEED } from './constants';
import { getGourmetReview } from './services/geminiService';
import { SnakeIcon, TrophyIcon } from './components/SnakeIcon';

const App: React.FC = () => {
  const [game, setGame] = useState<GameState>({
    snake: INITIAL_SNAKE,
    food: { x: 5, y: 5 },
    direction: Direction.UP,
    score: 0,
    isGameOver: false,
    isPaused: true,
    highScore: parseInt(localStorage.getItem('neon_snake_highscore') || '0'),
    speed: INITIAL_SPEED,
  });

  const [review, setReview] = useState<GeminiReview | null>(null);
  const [isLoadingReview, setIsLoadingReview] = useState(false);
  const gameLoopRef = useRef<number | null>(null);

  const getRandomPoint = useCallback((): Point => {
    return {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  }, []);

  const spawnFood = useCallback((currentSnake: Point[]): Point => {
    let newFood = getRandomPoint();
    // Ensure food doesn't spawn on snake
    while (currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
      newFood = getRandomPoint();
    }
    return newFood;
  }, [getRandomPoint]);

  const resetGame = () => {
    setGame(prev => ({
      ...prev,
      snake: INITIAL_SNAKE,
      food: spawnFood(INITIAL_SNAKE),
      direction: Direction.UP,
      score: 0,
      isGameOver: false,
      isPaused: false,
      speed: INITIAL_SPEED,
    }));
    setReview(null);
  };

  const gameOver = useCallback(async () => {
    setGame(prev => {
      const newHighScore = Math.max(prev.score, prev.highScore);
      localStorage.setItem('neon_snake_highscore', newHighScore.toString());
      return { ...prev, isGameOver: true, isPaused: true, highScore: newHighScore };
    });

    setIsLoadingReview(true);
    // Use latest state values manually since this is a callback
    const currentScore = game.score;
    const currentLength = game.snake.length;
    const gourmetReview = await getGourmetReview(currentScore, currentLength);
    setReview(gourmetReview);
    setIsLoadingReview(false);
  }, [game.score, game.snake.length]);

  const moveSnake = useCallback(() => {
    if (game.isPaused || game.isGameOver) return;

    setGame(prev => {
      const head = { ...prev.snake[0] };

      switch (prev.direction) {
        case Direction.UP: head.y -= 1; break;
        case Direction.DOWN: head.y += 1; break;
        case Direction.LEFT: head.x -= 1; break;
        case Direction.RIGHT: head.x += 1; break;
      }

      // Wall collision
      if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
        gameOver();
        return prev;
      }

      // Self collision
      if (prev.snake.some(segment => segment.x === head.x && segment.y === head.y)) {
        gameOver();
        return prev;
      }

      const newSnake = [head, ...prev.snake];
      let newFood = prev.food;
      let newScore = prev.score;
      let newSpeed = prev.speed;

      // Food collision
      if (head.x === prev.food.x && head.y === prev.food.y) {
        newFood = spawnFood(newSnake);
        newScore += 10;
        newSpeed = Math.max(MIN_SPEED, prev.speed - SPEED_INCREMENT);
      } else {
        newSnake.pop();
      }

      return {
        ...prev,
        snake: newSnake,
        food: newFood,
        score: newScore,
        speed: newSpeed,
      };
    });
  }, [game.isPaused, game.isGameOver, spawnFood, gameOver]);

  // Handle Keyboard Controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (game.isGameOver) return;
      
      switch (e.key) {
        case 'ArrowUp':
          if (game.direction !== Direction.DOWN) setGame(p => ({ ...p, direction: Direction.UP, isPaused: false }));
          break;
        case 'ArrowDown':
          if (game.direction !== Direction.UP) setGame(p => ({ ...p, direction: Direction.DOWN, isPaused: false }));
          break;
        case 'ArrowLeft':
          if (game.direction !== Direction.RIGHT) setGame(p => ({ ...p, direction: Direction.LEFT, isPaused: false }));
          break;
        case 'ArrowRight':
          if (game.direction !== Direction.LEFT) setGame(p => ({ ...p, direction: Direction.RIGHT, isPaused: false }));
          break;
        case ' ':
          setGame(p => ({ ...p, isPaused: !p.isPaused }));
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game.direction, game.isGameOver]);

  // Game Loop
  useEffect(() => {
    if (!game.isPaused && !game.isGameOver) {
      gameLoopRef.current = window.setInterval(moveSnake, game.speed);
    } else if (gameLoopRef.current) {
      clearInterval(gameLoopRef.current);
    }
    return () => {
      if (gameLoopRef.current) clearInterval(gameLoopRef.current);
    };
  }, [game.isPaused, game.isGameOver, game.speed, moveSnake]);

  // Directional Click Helpers
  const handleDirectionClick = (dir: Direction) => {
    if (game.isGameOver) return;
    setGame(prev => {
      // Prevent 180 degree turns
      const invalid = 
        (dir === Direction.UP && prev.direction === Direction.DOWN) ||
        (dir === Direction.DOWN && prev.direction === Direction.UP) ||
        (dir === Direction.LEFT && prev.direction === Direction.RIGHT) ||
        (dir === Direction.RIGHT && prev.direction === Direction.LEFT);
      
      if (invalid) return prev;
      return { ...prev, direction: dir, isPaused: false };
    });
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-slate-950 overflow-hidden">
      {/* Header UI */}
      <div className="w-full max-w-lg flex items-center justify-between mb-6 px-4 py-3 bg-slate-900/50 backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl">
        <div className="flex flex-col">
          <span className="text-slate-400 text-xs uppercase tracking-widest font-semibold">Score</span>
          <span className="text-emerald-400 text-2xl font-orbitron font-bold neon-text-emerald">{game.score}</span>
        </div>
        <div className="flex flex-col items-center">
          <SnakeIcon className="w-8 h-8 text-emerald-500 animate-pulse" />
          <h1 className="text-slate-200 text-sm font-orbitron font-bold tracking-tighter mt-1">NEON SERPENT</h1>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-slate-400 text-xs uppercase tracking-widest font-semibold">High Score</span>
          <span className="text-rose-400 text-2xl font-orbitron font-bold neon-text-rose">{game.highScore}</span>
        </div>
      </div>

      {/* Main Game Board */}
      <div className="relative group">
        <div 
          className="grid gap-0 bg-slate-900 border-4 border-slate-800 rounded-xl overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)] neon-border"
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            width: 'min(90vw, 500px)',
            height: 'min(90vw, 500px)',
          }}
        >
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
            const x = i % GRID_SIZE;
            const y = Math.floor(i / GRID_SIZE);
            const isSnakeHead = game.snake[0].x === x && game.snake[0].y === y;
            const isSnakeBody = game.snake.slice(1).some(s => s.x === x && s.y === y);
            const isFood = game.food.x === x && game.food.y === y;

            return (
              <div 
                key={i} 
                className={`w-full h-full relative transition-all duration-200 ${
                  isSnakeHead ? 'bg-emerald-400 z-10 scale-105 rounded-sm shadow-[0_0_15px_rgba(52,211,153,0.8)]' :
                  isSnakeBody ? 'bg-emerald-600 scale-95 rounded-sm' :
                  isFood ? 'bg-rose-500 scale-75 rounded-full animate-bounce shadow-[0_0_20px_rgba(244,63,94,0.6)]' :
                  'bg-slate-900 border-[0.5px] border-slate-800/30'
                }`}
              />
            );
          })}
        </div>

        {/* Overlays */}
        {(game.isPaused && !game.isGameOver) && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm rounded-xl z-20">
            <button 
              onClick={() => setGame(p => ({ ...p, isPaused: false }))}
              className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-orbitron font-bold rounded-lg transition-transform hover:scale-110 active:scale-95 shadow-xl"
            >
              RESUME GAME
            </button>
          </div>
        )}

        {game.isGameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-md rounded-xl z-30 p-6 overflow-y-auto">
            <h2 className="text-rose-500 text-4xl font-orbitron font-bold mb-2 neon-text-rose">CRASHED!</h2>
            
            {isLoadingReview ? (
              <div className="flex flex-col items-center my-6 space-y-3">
                <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-slate-400 italic font-medium animate-pulse">Summoning the Gourmet Critics...</p>
              </div>
            ) : review ? (
              <div className="w-full bg-slate-900/50 border border-slate-700 p-4 rounded-xl mb-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="inline-flex items-center px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-xs font-bold mb-3 border border-emerald-500/20">
                  <TrophyIcon className="w-3 h-3 mr-2" />
                  RANK: {review.rank}
                </div>
                <h3 className="text-xl font-orbitron text-slate-100 mb-2">{review.title}</h3>
                <p className="text-slate-300 text-sm leading-relaxed mb-4 italic">"{review.critique}"</p>
                <div className="text-xs text-emerald-500/80 font-semibold border-t border-slate-800 pt-3 uppercase tracking-widest">
                  Critique Tip: {review.recommendation}
                </div>
              </div>
            ) : null}

            <button 
              onClick={resetGame}
              className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-orbitron font-bold rounded-lg transition-transform hover:scale-105 active:scale-95 shadow-xl"
            >
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Touch/Click Controls */}
      <div className="mt-8 grid grid-cols-3 gap-3">
        <div />
        <ControlButton icon="▲" onClick={() => handleDirectionClick(Direction.UP)} active={game.direction === Direction.UP} />
        <div />
        <ControlButton icon="◀" onClick={() => handleDirectionClick(Direction.LEFT)} active={game.direction === Direction.LEFT} />
        <ControlButton icon="▼" onClick={() => handleDirectionClick(Direction.DOWN)} active={game.direction === Direction.DOWN} />
        <ControlButton icon="▶" onClick={() => handleDirectionClick(Direction.RIGHT)} active={game.direction === Direction.RIGHT} />
      </div>

      <div className="mt-6 text-slate-500 text-xs font-medium uppercase tracking-[0.2em]">
        Use Arrow Keys or Click the Pads
      </div>
    </div>
  );
};

const ControlButton: React.FC<{ icon: string; onClick: () => void; active?: boolean }> = ({ icon, onClick, active }) => (
  <button 
    onClick={onClick}
    className={`w-16 h-16 flex items-center justify-center text-2xl font-bold rounded-2xl transition-all active:scale-90 border-2 ${
      active 
        ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.4)]' 
        : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700 hover:bg-slate-800'
    }`}
  >
    {icon}
  </button>
);

export default App;
