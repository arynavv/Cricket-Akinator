'use client';

import { useState } from 'react';
import { ai, gameSystemInstruction, responseSchema } from '@/lib/gemini';
import { BrainCircuit, Trophy, AlertCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type GameState = 'idle' | 'loading' | 'asking' | 'guessing' | 'finished';

type ContentPart = { text: string };
type Content = { role: string; parts: ContentPart[] };

export function Game() {
  const [gameState, setGameState] = useState<GameState>('idle');
  const [history, setHistory] = useState<Content[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<string>('');
  const [currentGuess, setCurrentGuess] = useState<string>('');
  const [funFact, setFunFact] = useState<string>('');
  const [stats, setStats] = useState<{ runs?: string; wickets?: string; titles?: string } | null>(null);
  const [candidatesRemaining, setCandidatesRemaining] = useState<number>(300); // Rough estimate of notable IPL players
  const [confidence, setConfidence] = useState<number>(0);
  const [turn, setTurn] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  
  const startGame = async () => {
    setGameState('loading');
    setError(null);
    setHistory([]);
    setTurn(1);
    setCandidatesRemaining(300);
    setConfidence(0);

    const initialHistory: Content[] = [
      {
        role: "user",
        parts: [{ text: "Start the game. Please ask your first question." }]
      }
    ];

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: initialHistory,
        config: {
          systemInstruction: gameSystemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });
      
      const responseText = response.text;
      if (!responseText) throw new Error("No response from AI");
      
      const parsed = JSON.parse(responseText);
      
      const newHistory = [...initialHistory, {
        role: "model",
        parts: [{ text: responseText }]
      }];
      
      setHistory(newHistory);
      processAIResponse(parsed);

    } catch (e: any) {
      console.error(e);
      let errorMessage = e.message || "Failed to start game.";
      if (errorMessage.includes("429") || errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        errorMessage = "Whoa, slow down! The AI is thinking too hard right now. Please wait a moment and try again.";
      }
      setError(errorMessage);
      setGameState('idle');
    }
  };

  const processAIResponse = (parsed: any) => {
    if (parsed.estimatedCandidatesRemaining) setCandidatesRemaining(parsed.estimatedCandidatesRemaining);
    if (parsed.confidencePercentage) setConfidence(parsed.confidencePercentage);
    
    if (parsed.action === 'guess') {
      setCurrentGuess(parsed.guessName || "Someone mysterious");
      setFunFact(parsed.funFact || "");
      setStats(parsed.stats || null);
      setGameState('guessing');
    } else {
      setCurrentQuestion(parsed.question || "I'm not sure what to ask next.");
      setGameState('asking');
    }
  };

  const handleAnswer = async (answer: string) => {
    setGameState('loading');
    setError(null);
    setTurn(prev => prev + 1);

    const updatedHistory: Content[] = [
      ...history,
      {
        role: "user",
        parts: [{ text: "User answered: " + answer + ". What's next?" }]
      }
    ];

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: updatedHistory,
        config: {
          systemInstruction: gameSystemInstruction,
          responseMimeType: "application/json",
          responseSchema: responseSchema,
        }
      });

      const responseText = response.text;
      if (!responseText) throw new Error("No response from AI");

      const parsed = JSON.parse(responseText);
      
      setHistory([...updatedHistory, {
        role: "model",
        parts: [{ text: responseText }]
      }]);

      processAIResponse(parsed);

    } catch (e: any) {
      console.error(e);
      let errorMessage = e.message || "Failed to process answer.";
      if (errorMessage.includes("429") || errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        errorMessage = "Whoa, slow down! The AI is thinking too hard right now. Please wait a moment and try again.";
      }
      setError(errorMessage);
      setGameState('asking');
    }
  };

  const resetGame = () => {
    setGameState('idle');
    setHistory([]);
    setTurn(0);
  };

  return (
    <div className="flex-1 flex flex-col relative z-10 w-full h-full">
      {/* Top Navigation & Progress */}
      <nav className="w-full p-4 md:p-8 flex justify-between items-center z-10">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={resetGame}>
          <div className="w-10 h-10 bg-gradient-to-tr from-amber-400 to-amber-600 rounded-lg flex items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.3)]">
            <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>
          </div>
          <span className="text-xl font-bold tracking-tight uppercase">CricAkinator <span className="text-amber-500">AI</span></span>
        </div>
        
        {gameState !== 'idle' && gameState !== 'finished' && (
          <div className="flex flex-col items-end">
            <div className="text-xs text-slate-500 uppercase tracking-widest mb-1">Deduction Progress</div>
            <div className="flex space-x-1">
              {[...Array(8)].map((_, i) => (
                <div key={i} className={`w-4 md:w-8 h-1.5 rounded-full ${i < Math.min(turn, 8) ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]' : 'bg-slate-800'}`}></div>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 md:px-20 relative z-10 w-full overflow-y-auto">
        <AnimatePresence mode="wait">
          {gameState === 'idle' && (
            <motion.div key="idle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-2xl text-center flex flex-col items-center">
              <div className="relative mb-12">
                <div className="absolute inset-0 bg-blue-500/20 blur-[60px] animate-pulse"></div>
                <div className="w-32 h-32 rounded-full border-2 border-blue-500/30 flex items-center justify-center backdrop-blur-md">
                  <div className="w-24 h-24 rounded-full border border-blue-500/50 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-b from-blue-400 to-blue-700 flex items-center justify-center shadow-inner">
                       <BrainCircuit className="w-8 h-8 text-white" />
                    </div>
                  </div>
                </div>
              </div>
              <h1 className="text-4xl md:text-5xl font-semibold leading-tight text-white mb-6 tracking-tight">
                Think of an IPL legend.<br/>I will find them out.
              </h1>
              <p className="text-lg text-slate-400 mb-10 max-w-lg mx-auto">
                No standard questions. Just pure probabilistic reasoning powered by AI.
              </p>
              <button onClick={startGame} className="py-4 px-10 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-lg uppercase tracking-wider transition-all shadow-[0_0_30px_rgba(245,158,11,0.4)] hover:shadow-[0_0_40px_rgba(245,158,11,0.6)]">
                Initialize Search
              </button>
            </motion.div>
          )}

          {gameState === 'loading' && (
             <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center justify-center space-y-6">
                {/* AI Presence Visualizer - Processing mode */}
                <div className="relative">
                  <div className="absolute inset-0 bg-amber-500/20 blur-[60px] animate-pulse"></div>
                  <div className="w-32 h-32 rounded-full border-2 border-amber-500/30 flex items-center justify-center backdrop-blur-md animate-[spin_4s_linear_infinite]">
                    <div className="w-24 h-24 rounded-full border border-amber-500/50 flex items-center justify-center animate-[spin_3s_linear_infinite_reverse]">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-b from-amber-400 to-amber-700 flex items-center justify-center shadow-inner">
                        <div className="w-4 h-4 bg-white rounded-full animate-ping"></div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="text-amber-500 tracking-widest uppercase font-mono text-sm animate-pulse">
                  Calculating probabilities...
                </div>
             </motion.div>
          )}

          {gameState === 'asking' && (
            <motion.div key="asking" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full flex-col flex items-center">
              {/* AI Presence Visualizer */}
              <div className="relative mb-8 md:mb-12 scale-75 md:scale-100">
                <div className="absolute inset-0 bg-amber-500/20 blur-[60px] animate-pulse"></div>
                <div className="w-32 h-32 rounded-full border-2 border-amber-500/30 flex items-center justify-center backdrop-blur-md">
                  <div className="w-24 h-24 rounded-full border border-amber-500/50 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-b from-amber-400 to-amber-700 flex items-center justify-center shadow-inner">
                      <div className="w-4 h-4 bg-white rounded-full blur-[2px]"></div>
                    </div>
                  </div>
                </div>
                {/* Floating Data Bits */}
                <div className="absolute -top-4 -right-8 bg-slate-900/80 border border-slate-700 px-3 py-1 rounded-full text-[10px] font-mono text-amber-400">CONFIDENCE: {Math.round(confidence)}%</div>
                <div className="absolute -bottom-4 -left-8 bg-slate-900/80 border border-slate-700 px-3 py-1 rounded-full text-[10px] font-mono text-blue-400">POOL: {candidatesRemaining}</div>
              </div>

              {/* Question Card */}
              <div className="w-full max-w-2xl text-center">
                <h2 className="text-xs md:text-sm uppercase tracking-[0.3em] text-slate-500 mb-4">Question {String(turn).padStart(2, '0')} of 08</h2>
                <h1 className="text-2xl md:text-4xl font-semibold leading-tight text-white mb-8 md:mb-12">
                  {currentQuestion}
                </h1>

                {error && (
                  <div className="mb-6 bg-red-900/30 border border-red-500/50 text-red-200 p-3 rounded-lg flex items-center gap-2 justify-center">
                    <AlertCircle className="w-5 h-5" />
                    <span className="text-sm">{error}</span>
                  </div>
                )}

                {/* Answer Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
                  {['Yes', 'No', "Don't Know", 'Maybe'].map((ans) => (
                    <button key={ans} onClick={() => handleAnswer(ans)} className="py-4 md:py-5 px-6 md:px-8 rounded-xl bg-slate-900/50 border border-slate-800 hover:border-amber-500 hover:bg-amber-500/10 transition-all group text-left flex items-center justify-between">
                      <span className="text-lg md:text-xl font-medium">{ans}</span>
                      <div className="w-5 h-5 md:w-6 md:h-6 rounded-full border border-slate-700 group-hover:border-amber-500 group-hover:bg-amber-500/20"></div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {gameState === 'guessing' && (
             <motion.div key="guessing" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-2xl text-center flex flex-col items-center">
                <div className="relative mb-8">
                  <div className="absolute inset-0 bg-green-500/30 blur-[80px] animate-pulse"></div>
                  <div className="w-32 h-32 md:w-48 md:h-48 rounded-full border-4 border-green-500/50 flex items-center justify-center backdrop-blur-md overflow-hidden relative bg-slate-800 z-10 shadow-2xl">
                    <img 
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(currentGuess)}&background=10b981&color=fff&size=256`} 
                      alt={currentGuess}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute -top-4 -right-2 md:-right-12 bg-slate-900/80 border border-green-700 px-3 py-1 rounded-full text-[10px] font-mono text-green-400 z-20">MATCH_FOUND</div>
                </div>

                <h2 className="text-sm uppercase tracking-[0.3em] text-slate-400 mb-2">Final Deduction</h2>
                <h1 className="text-5xl md:text-7xl font-bold leading-tight text-white mb-6 uppercase tracking-tighter">
                  {currentGuess}
                </h1>
                <p className="text-lg text-slate-300 mb-12 italic max-w-lg mx-auto">
                  &quot;{funFact}&quot;
                </p>

                <div className="w-full p-6 border-t border-slate-800 bg-slate-900/50 rounded-2xl flex flex-col items-center">
                  <p className="text-sm uppercase tracking-widest text-slate-500 mb-6 font-bold">Did I get it right?</p>
                  <div className="flex gap-4 w-full">
                    <button onClick={() => setGameState('finished')} className="flex-1 py-4 rounded-xl bg-green-600/20 border border-green-500/50 hover:bg-green-600/40 hover:border-green-400 text-green-100 font-bold transition-all">
                      Yes! Spot On.
                    </button>
                    <button onClick={() => {
                        setFunFact("Ah... I am defeated. The dataset must be incomplete!");
                        setCurrentGuess("You beat me!");
                        setGameState('finished');
                    }} className="flex-1 py-4 rounded-xl bg-slate-800 border border-slate-700 hover:bg-slate-700 text-white transition-all">
                      No, missed it.
                    </button>
                  </div>
                </div>
             </motion.div>
          )}

          {gameState === 'finished' && (
             <motion.div key="finished" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-2xl text-center flex flex-col items-center">
                <h1 className="text-4xl md:text-6xl font-bold text-white mb-4">
                  {currentGuess === 'You beat me!' ? 'You win this round!' : 'AI claims victory!'}
                </h1>
                <p className="text-xl text-slate-400 mb-12 max-w-md mx-auto">
                  {funFact}
                </p>

                {currentGuess !== 'You beat me!' && stats && (
                  <div className="flex gap-4 w-full max-w-md mb-12">
                    <div className="flex-1 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col items-center shadow-lg">
                      <span className="text-xs text-slate-500 uppercase tracking-widest mb-1 font-bold">Runs</span>
                      <span className="text-2xl font-black text-amber-500">{stats.runs || '-'}</span>
                    </div>
                    <div className="flex-1 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col items-center shadow-lg">
                      <span className="text-xs text-slate-500 uppercase tracking-widest mb-1 font-bold">Wickets</span>
                      <span className="text-2xl font-black text-amber-500">{stats.wickets || '-'}</span>
                    </div>
                    <div className="flex-1 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col items-center shadow-lg">
                      <span className="text-xs text-slate-500 uppercase tracking-widest mb-1 font-bold">Titles</span>
                      <span className="text-2xl font-black text-amber-500">{stats.titles || '-'}</span>
                    </div>
                  </div>
                )}

                <button onClick={resetGame} className="py-4 px-10 rounded-full bg-slate-100 text-[#05070A] hover:bg-white font-bold text-lg uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                  Play Again
                </button>
             </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Bottom Interface Bar */}
      {(gameState === 'asking' || gameState === 'loading') && (
        <motion.footer initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full p-4 md:p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-8 items-center border-t border-slate-900 bg-slate-950/50 mt-auto z-10 hidden sm:grid">
          {/* Candidate Pool Stats */}
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-slate-900 rounded-lg shrink-0">
              <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Pool Depth</div>
              <div className="text-lg font-mono text-blue-400">~{candidatesRemaining}</div>
            </div>
            <div className="h-10 w-px bg-slate-800 shrink-0"></div>
            <div className="text-xs text-slate-500">
              Narrowing down from<br/><span className="text-slate-300">all active/past franchises</span>
            </div>
          </div>

          {/* Current Reasoning Trail - just visual/fake for immersion or based on history if we parsed it. I'll make it static/visual for UI sake or derive briefly */}
          <div className="flex justify-center space-x-2 flex-wrap gap-y-2 hidden lg:flex">
             {/* We don't have exact parsed traits from the LLM, so I'll just show current turn visualizer. */}
             {turn > 1 && <span className="px-2 py-1 bg-slate-900 border border-slate-800 rounded text-[10px] text-slate-400 uppercase">Q: {turn-1} Answered</span>}
             <span className="px-2 py-1 bg-slate-900/50 border border-slate-800/50 rounded text-[10px] text-slate-500 uppercase animate-pulse">Calculating Info Gain...</span>
          </div>

          {/* Action Info */}
          <div className="flex justify-end hidden md:flex">
            <div className="text-right">
              <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Confidence</div>
              <div className="text-xs text-slate-400 italic">Target threshold: 80%</div>
            </div>
          </div>
        </motion.footer>
      )}
    </div>
  );
}
