import { useState, useCallback } from 'react'

// Oznaczenia wierszy i kolumn planszy
const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']
const COLS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

// Możliwe stany pojedynczego pola
export type CellState = 'empty' | 'ship' | 'hit' | 'miss'

// Plansza to tablica 10×10 stanów pól
export type BoardGrid = CellState[][]

interface GameBoardProps {
  grid: BoardGrid
  onCellClick: (row: number, col: number) => void
  // Flaga ukrywająca statki (np. na planszy przeciwnika)
  hideShips?: boolean
}

// Zwraca klasy tła i tekstu dla danego stanu pola
function cellColorClass(state: CellState, hideShips: boolean): string {
  if (state === 'hit')
    return 'bg-rose-500 hover:bg-rose-400 text-white border-rose-700'
  if (state === 'miss')
    return 'bg-teal-100 hover:bg-teal-50 text-teal-600 border-teal-300'
  if (state === 'ship' && !hideShips)
    return 'bg-slate-500 hover:bg-slate-400 text-slate-200 border-slate-600'
  // puste pole — głęboki ocean
  return 'bg-cyan-700 hover:bg-cyan-500 border-cyan-900'
}

interface CellProps {
  state: CellState
  hideShips: boolean
  rowLabel: string
  colIndex: number
  onClick: () => void
}

// Pojedyncze pole planszy z animacją kliknięcia
function Cell({ state, hideShips, rowLabel, colIndex, onClick }: CellProps) {
  const [splashing, setSplashing] = useState(false)

  const handleClick = useCallback(() => {
    // Uruchom animację, zdejmij po zakończeniu
    setSplashing(true)
    setTimeout(() => setSplashing(false), 350)
    onClick()
  }, [onClick])

  let content = ''
  if (state === 'hit') content = '✕'
  else if (state === 'miss') content = '·'

  const colorClass = cellColorClass(state, hideShips)
  const animClass = splashing ? 'animate-[cell-splash]' : ''

  return (
    <div
      className={`
        w-12 h-12 sm:w-14 sm:h-14
        flex items-center justify-center
        text-base sm:text-lg font-bold
        border cursor-pointer select-none
        transition-colors duration-150
        ${colorClass} ${animClass}
      `}
      onClick={handleClick}
      role="button"
      aria-label={`${rowLabel}${colIndex + 1}`}
    >
      {content}
    </div>
  )
}

export default function GameBoard({ grid, onCellClick, hideShips = false }: GameBoardProps) {
  return (
    <div className="inline-block rounded-xl overflow-hidden shadow-2xl shadow-cyan-900/60 border border-cyan-800">
      {/* Nagłówek z numerami kolumn */}
      <div className="flex bg-cyan-950">
        {/* Pusty narożnik */}
        <div className="w-8 sm:w-10 h-8 sm:h-10" />
        {COLS.map((col) => (
          <div
            key={col}
            className="w-12 sm:w-14 h-8 sm:h-10 flex items-center justify-center text-xs sm:text-sm font-semibold text-cyan-300"
          >
            {col}
          </div>
        ))}
      </div>

      {/* Wiersze planszy */}
      {ROWS.map((row, rowIndex) => (
        <div key={row} className="flex">
          {/* Etykieta wiersza */}
          <div className="w-8 sm:w-10 h-12 sm:h-14 flex items-center justify-center text-xs sm:text-sm font-semibold text-cyan-300 bg-cyan-950">
            {row}
          </div>

          {/* Pola wiersza */}
          {COLS.map((_, colIndex) => (
            <Cell
              key={colIndex}
              state={grid[rowIndex][colIndex]}
              hideShips={hideShips}
              rowLabel={row}
              colIndex={colIndex}
              onClick={() => onCellClick(rowIndex, colIndex)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
