interface WaitingRoomProps {
  code: string
  onLeave: () => void
}

export default function WaitingRoom({ code, onLeave }: WaitingRoomProps) {
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-10 p-6">
      <div className="flex flex-col items-center gap-1">
        <h1 className="text-5xl font-bold text-white tracking-widest">STATKI</h1>
        <p className="text-cyan-400 text-base tracking-wide">Multiplayer</p>
      </div>

      <div className="flex flex-col items-center gap-6 bg-cyan-950 border border-cyan-800 rounded-2xl p-8 w-full max-w-sm shadow-2xl shadow-cyan-900/60">
        <p className="text-cyan-200 font-semibold tracking-wide">Czekam na przeciwnika…</p>

        {/* Animowane kropki */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-full bg-cyan-400"
              style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </div>

        {/* Kod pokoju */}
        <div className="flex flex-col items-center gap-2 w-full">
          <p className="text-slate-400 text-sm">Podaj ten kod drugiemu graczowi:</p>
          <div className="flex items-center gap-2 w-full">
            <span className="flex-1 text-center text-3xl font-mono font-bold text-cyan-300 tracking-[0.3em] bg-cyan-900 border border-cyan-600 px-4 py-3 rounded-xl">
              {code}
            </span>
            <button
              onClick={() => navigator.clipboard.writeText(code)}
              title="Kopiuj kod"
              className="p-3 rounded-xl border border-slate-600 text-slate-400 hover:text-cyan-300 hover:border-cyan-600 transition-colors cursor-pointer"
            >
              ⎘
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={onLeave}
        className="text-sm text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
      >
        ✕ Anuluj i wróć do lobby
      </button>

      {/* Animacja bounce zdefiniowana inline — Tailwind animate-bounce ma stałe wartości */}
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0);    opacity: 0.4; }
          40%            { transform: translateY(-10px); opacity: 1;   }
        }
      `}</style>
    </div>
  )
}
