interface GameOverProps {
  won: boolean
  durationSec: number
  myShots: number
  oppShots: number
  onNewGame: () => void
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m} min ${s} sek` : `${s} sek`
}

interface StatProps {
  icon: string
  label: string
  value: string
}

function Stat({ icon, label, value }: StatProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-2xl">{icon}</span>
      <span className="text-slate-400 text-xs tracking-wide uppercase">{label}</span>
      <span className="text-white font-bold text-xl">{value}</span>
    </div>
  )
}

export default function GameOver({ won, durationSec, myShots, oppShots, onNewGame }: GameOverProps) {
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-10 p-6">

      {/* Główny wynik */}
      <div className="flex flex-col items-center gap-3">
        <span className="text-7xl">{won ? '🏆' : '💀'}</span>
        <h1 className={`
          text-6xl font-black tracking-widest
          ${won
            ? 'text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-300'
            : 'text-rose-500'}
        `}>
          {won ? 'WYGRAŁEŚ!' : 'PRZEGRAŁEŚ'}
        </h1>
        <p className="text-slate-400 text-base">
          {won ? 'Wszystkie statki przeciwnika zatopione.' : 'Twoja flota została zatopiona.'}
        </p>
      </div>

      {/* Statystyki */}
      <div className="flex gap-8 bg-cyan-950 border border-cyan-800 rounded-2xl px-10 py-6 shadow-xl shadow-cyan-900/40">
        <Stat icon="⏱" label="Czas gry"          value={formatDuration(durationSec)} />
        <div className="w-px bg-cyan-800 self-stretch" />
        <Stat icon="🎯" label="Twoje strzały"     value={String(myShots)} />
        <div className="w-px bg-cyan-800 self-stretch" />
        <Stat icon="⚔️"  label="Strzały opp."     value={String(oppShots)} />
      </div>

      {/* Przycisk nowej gry */}
      <button
        onClick={onNewGame}
        className="px-12 py-4 rounded-xl bg-cyan-700 hover:bg-cyan-600 border border-cyan-500 text-white text-lg font-bold tracking-wide transition-colors duration-150 cursor-pointer shadow-lg shadow-cyan-900/50"
      >
        ↺ NOWA GRA
      </button>
    </div>
  )
}
