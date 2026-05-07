import { Game } from '@/components/game';

export default function Home() {
  return (
    <div className="w-full min-h-screen bg-[#05070A] text-slate-100 font-sans flex flex-col relative overflow-hidden">
      {/* Atmospheric Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[40vw] h-[40vh] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40vw] h-[40vh] bg-amber-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Subtle Side Accents (HUD style) */}
      <div className="absolute top-1/2 left-4 -translate-y-1/2 h-40 w-1 hidden md:flex flex-col space-y-2 opacity-20 pointer-events-none">
        <div className="bg-white w-full h-8"></div>
        <div className="bg-white w-full h-2"></div>
        <div className="bg-white w-full h-2"></div>
        <div className="bg-white w-full h-12"></div>
      </div>
      <div className="absolute top-1/2 right-4 -translate-y-1/2 h-40 w-1 hidden md:flex flex-col space-y-2 opacity-20 items-end pointer-events-none">
        <div className="bg-white w-full h-12"></div>
        <div className="bg-white w-full h-2"></div>
        <div className="bg-white w-full h-2"></div>
        <div className="bg-white w-full h-8"></div>
      </div>

      <Game />
    </div>
  );
}
