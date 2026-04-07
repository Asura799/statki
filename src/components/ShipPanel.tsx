export interface ShipDef {
  id: string
  name: string
  length: number
  totalCount: number
}

// Definicje floty — kolejność zgodna z klasycznymi zasadami statków
export const SHIP_DEFS: ShipDef[] = [
  { id: 'carrier',    name: 'Lotniskowiec', length: 5, totalCount: 1 },
  { id: 'battleship', name: 'Pancernik',    length: 4, totalCount: 1 },
  { id: 'cruiser',    name: 'Krążownik',    length: 3, totalCount: 2 },
  { id: 'destroyer',  name: 'Niszczyciel',  length: 2, totalCount: 1 },
]

interface ShipPanelProps {
  remainingCounts: Record<string, number>
  selectedShipId: string | null
  orientation: 'horizontal' | 'vertical'
  allPlaced: boolean
  anyPlaced: boolean
  onSelectShip: (id: string) => void
  onToggleOrientation: () => void
  onReady: () => void
  onRandomPlace: () => void
  onReset: () => void
}

// Wizualna reprezentacja długości statku jako bloczki
function ShipBlocks({ length, selected }: { length: number; selected: boolean }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length }).map((_, i) => (
        <div
          key={i}
          className={`w-5 h-5 rounded-sm border ${
            selected
              ? 'bg-cyan-400 border-cyan-300'
              : 'bg-slate-500 border-slate-400'
          }`}
        />
      ))}
    </div>
  )
}

export default function ShipPanel({
  remainingCounts,
  selectedShipId,
  orientation,
  allPlaced,
  anyPlaced,
  onSelectShip,
  onToggleOrientation,
  onReady,
  onRandomPlace,
  onReset,
}: ShipPanelProps) {
  return (
    <div className="flex flex-col gap-4 w-56 bg-cyan-950 border border-cyan-800 rounded-xl p-4 shadow-xl shadow-cyan-900/60">
      <h2 className="text-cyan-200 font-bold text-base tracking-wide">Flota do rozmieszczenia</h2>

      <div className="flex flex-col gap-2">
        {SHIP_DEFS.map((ship) => {
          const remaining = remainingCounts[ship.id] ?? ship.totalCount
          const isSelected = selectedShipId === ship.id
          const isPlaced = remaining === 0

          return (
            <button
              key={ship.id}
              disabled={isPlaced}
              onClick={() => !isPlaced && onSelectShip(ship.id)}
              className={`
                flex flex-col gap-1.5 p-3 rounded-lg border text-left transition-colors duration-150
                ${isPlaced
                  ? 'opacity-40 cursor-not-allowed border-slate-700 bg-slate-800'
                  : isSelected
                    ? 'border-cyan-400 bg-cyan-900 cursor-pointer'
                    : 'border-slate-700 bg-slate-800 hover:border-cyan-600 hover:bg-slate-700 cursor-pointer'
                }
              `}
            >
              {/* Nazwa i licznik */}
              <div className="flex items-center justify-between">
                <span className={`text-sm font-semibold ${isSelected ? 'text-cyan-300' : 'text-slate-300'}`}>
                  {ship.name}
                </span>
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                  isPlaced
                    ? 'bg-slate-700 text-slate-400'
                    : 'bg-cyan-800 text-cyan-200'
                }`}>
                  {isPlaced ? '✓' : `${remaining}/${ship.totalCount}`}
                </span>
              </div>
              {/* Bloczki długości statku */}
              <ShipBlocks length={ship.length} selected={isSelected} />
            </button>
          )
        })}
      </div>

      {/* Przycisk rotacji — aktywny tylko gdy wybrany statek */}
      <button
        onClick={onToggleOrientation}
        disabled={!selectedShipId}
        className={`
          mt-auto flex items-center justify-center gap-2 py-2 rounded-lg border font-semibold text-sm
          transition-colors duration-150
          ${selectedShipId
            ? 'border-teal-600 bg-teal-900 text-teal-200 hover:bg-teal-800 cursor-pointer'
            : 'border-slate-700 bg-slate-800 text-slate-500 cursor-not-allowed opacity-50'
          }
        `}
      >
        {/* Ikona strzałek rotacji */}
        <span className={`text-lg transition-transform duration-300 ${orientation === 'vertical' ? 'rotate-90' : ''}`}>
          ↔
        </span>
        <span>OBRÓĆ {orientation === 'horizontal' ? '(poziomo)' : '(pionowo)'}</span>
        <kbd className="ml-auto text-xs px-1.5 py-0.5 rounded border border-teal-700 bg-teal-950 font-mono">R</kbd>
      </button>

      <p className="text-xs text-slate-500 text-center leading-relaxed">
        Kliknij statek, wskaż miejsce na planszy.<br />
        Statki nie mogą się stykać.
      </p>

      {/* Losowe rozmieszczenie i reset — obok siebie */}
      <div className="flex gap-2">
        <button
          onClick={onRandomPlace}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:border-slate-500 text-sm font-semibold transition-colors duration-150 cursor-pointer"
        >
          🎲 Losowe
        </button>
        <button
          onClick={onReset}
          disabled={!anyPlaced}
          className={`
            flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border text-sm font-semibold transition-colors duration-150
            ${anyPlaced
              ? 'border-rose-700 bg-rose-950 text-rose-300 hover:bg-rose-900 cursor-pointer'
              : 'border-slate-700 bg-slate-800 text-slate-600 cursor-not-allowed opacity-50'
            }
          `}
        >
          ↺ Resetuj
        </button>
      </div>

      {/* Przycisk GOTOWY — aktywny tylko gdy cała flota rozstawiona */}
      <button
        onClick={onReady}
        disabled={!allPlaced}
        className={`
          py-3 rounded-lg border font-bold text-base tracking-wide transition-all duration-200
          ${allPlaced
            ? 'border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer shadow-lg shadow-emerald-900/50'
            : 'border-slate-700 bg-slate-800 text-slate-600 cursor-not-allowed opacity-50'
          }
        `}
      >
        {allPlaced ? '✓ GOTOWY' : 'GOTOWY'}
      </button>
    </div>
  )
}
