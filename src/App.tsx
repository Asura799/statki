import { useState, useMemo, useCallback, useEffect } from 'react'
import GameBoard, { BoardGrid, CellState, cellKey } from './components/GameBoard'
import ShipPanel, { SHIP_DEFS } from './components/ShipPanel'
import { supabase } from './lib/supabase'

// Tworzy pustą planszę 10×10
function createEmptyGrid(): BoardGrid {
  return Array.from({ length: 10 }, () => Array(10).fill('empty') as CellState[])
}

// Oblicza pola zajmowane przez statek przy podanym kotwiczeniu i orientacji
function getShipCells(
  row: number,
  col: number,
  length: number,
  orientation: 'horizontal' | 'vertical',
): [number, number][] {
  return Array.from({ length }, (_, i) =>
    orientation === 'horizontal' ? [row, col + i] : [row + i, col],
  ) as [number, number][]
}

// Sprawdza czy rozmieszczenie jest poprawne (granice + brak kolizji + brak sąsiedztwa)
function isValidPlacement(cells: [number, number][], grid: BoardGrid): boolean {
  // Zbiór pól nowego statku — potrzebny przy sprawdzaniu sąsiadów
  const newCellSet = new Set(cells.map(([r, c]) => `${r},${c}`))

  for (const [r, c] of cells) {
    // Sprawdź granice planszy
    if (r < 0 || r >= 10 || c < 0 || c >= 10) return false
    // Sprawdź kolizję z istniejącym statkiem
    if (grid[r][c] === 'ship') return false

    // Sprawdź wszystkich 8 sąsiadów — statki nie mogą się stykać nawet narożnikami
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr >= 10 || nc < 0 || nc >= 10) continue
        // Pomijamy komórki należące do samego rozmieszczanego statku
        if (newCellSet.has(`${nr},${nc}`)) continue
        if (grid[nr][nc] === 'ship') return false
      }
    }
  }
  return true
}

export default function App() {
  const [grid, setGrid] = useState<BoardGrid>(createEmptyGrid)

  // Test połączenia z Supabase — odczyt liczby rekordów z tabeli games
  useEffect(() => {
    supabase
      .from('games')
      .select('*', { count: 'exact', head: true })
      .then(({ count, error }) => {
        if (error) {
          console.error('[Supabase] błąd połączenia:', error.message)
        } else {
          console.log(`[Supabase] połączono ✓ — rekordów w games: ${count}`)
        }
      })
  }, [])

  // Aktualnie wybrany statek z panelu
  const [selectedShipId, setSelectedShipId] = useState<string | null>(null)

  // Orientacja rozmieszczanego statku
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal')

  // Pole, nad którym unosi się kursor (null = poza planszą)
  const [hoverCell, setHoverCell] = useState<[number, number] | null>(null)

  // Liczba pozostałych egzemplarzy każdego statku do postawienia
  const [remainingCounts, setRemainingCounts] = useState<Record<string, number>>(
    () => Object.fromEntries(SHIP_DEFS.map((s) => [s.id, s.totalCount])),
  )

  // Wyliczony podgląd na podstawie zaznaczonego statku i pozycji kursora
  const { previewCells, previewValid } = useMemo(() => {
    if (!selectedShipId || !hoverCell) return { previewCells: undefined, previewValid: true }

    const ship = SHIP_DEFS.find((s) => s.id === selectedShipId)!
    const cells = getShipCells(hoverCell[0], hoverCell[1], ship.length, orientation)
    const valid = isValidPlacement(cells, grid)
    const cellSet = new Set(cells.map(([r, c]) => cellKey(r, c)))

    return { previewCells: cellSet, previewValid: valid }
  }, [selectedShipId, hoverCell, orientation, grid])

  // Obsługa kliknięcia pola planszy
  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (!selectedShipId) return

      const ship = SHIP_DEFS.find((s) => s.id === selectedShipId)!
      const cells = getShipCells(row, col, ship.length, orientation)

      if (!isValidPlacement(cells, grid)) return

      // Umieść statek na planszy
      setGrid((prev) => {
        const next = prev.map((r) => [...r])
        for (const [r, c] of cells) next[r][c] = 'ship'
        return next
      })

      // Zmniejsz licznik i odznacz statek jeśli wyczerpany
      setRemainingCounts((prev) => {
        const newCount = prev[selectedShipId] - 1
        if (newCount === 0) setSelectedShipId(null)
        return { ...prev, [selectedShipId]: newCount }
      })
    },
    [selectedShipId, orientation, grid],
  )

  const handleSelectShip = useCallback((id: string) => {
    // Kliknięcie tego samego statku ponownie odznacza go
    setSelectedShipId((prev) => (prev === id ? null : id))
  }, [])

  const toggleOrientation = useCallback(() => {
    setOrientation((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'))
  }, [])

  // Klawisz R obraca statek gdy jest wybrany
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && selectedShipId) {
        toggleOrientation()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedShipId, toggleOrientation])

  // Losuje pozycję i orientację dla każdego statku z uwzględnieniem reguł
  const handleRandomPlace = useCallback(() => {
    const grid = createEmptyGrid()

    for (const ship of SHIP_DEFS) {
      for (let instance = 0; instance < ship.totalCount; instance++) {
        let placed = false
        let attempts = 0
        while (!placed && attempts < 300) {
          attempts++
          const orientation: 'horizontal' | 'vertical' =
            Math.random() < 0.5 ? 'horizontal' : 'vertical'
          const row = Math.floor(Math.random() * 10)
          const col = Math.floor(Math.random() * 10)
          const cells = getShipCells(row, col, ship.length, orientation)
          if (isValidPlacement(cells, grid)) {
            for (const [r, c] of cells) grid[r][c] = 'ship'
            placed = true
          }
        }
      }
    }

    setGrid(grid)
    setSelectedShipId(null)
    setRemainingCounts(Object.fromEntries(SHIP_DEFS.map((s) => [s.id, 0])))
  }, [])

  const handleReady = useCallback(() => {
    // Placeholder — docelowo przejście do fazy gry
    alert('Flota gotowa! Czekam na implementację fazy gry.')
  }, [])

  const handleReset = useCallback(() => {
    setGrid(createEmptyGrid())
    setSelectedShipId(null)
    setRemainingCounts(Object.fromEntries(SHIP_DEFS.map((s) => [s.id, s.totalCount])))
  }, [])

  const allPlaced = SHIP_DEFS.every((s) => remainingCounts[s.id] === 0)
  const anyPlaced = SHIP_DEFS.some((s) => remainingCounts[s.id] < s.totalCount)

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-4xl font-bold text-white tracking-wide">Statki – Multiplayer</h1>

      <div className="flex flex-col lg:flex-row items-start gap-6">
        {/* Panel boczny z flotą */}
        <ShipPanel
          remainingCounts={remainingCounts}
          selectedShipId={selectedShipId}
          orientation={orientation}
          allPlaced={allPlaced}
          anyPlaced={anyPlaced}
          onSelectShip={handleSelectShip}
          onToggleOrientation={toggleOrientation}
          onReady={handleReady}
          onRandomPlace={handleRandomPlace}
          onReset={handleReset}
        />

        {/* Plansza gracza */}
        <div className="flex flex-col items-center gap-3">
          <p className="text-cyan-300 text-sm font-semibold tracking-wide">
            {allPlaced
              ? '✓ Flota rozmieszczona – gotowy do gry!'
              : selectedShipId
                ? `Wskaż miejsce na planszy (${orientation === 'horizontal' ? 'poziomo' : 'pionowo'})`
                : 'Wybierz statek z panelu'}
          </p>
          <GameBoard
            grid={grid}
            onCellClick={handleCellClick}
            previewCells={previewCells}
            previewValid={previewValid}
            onCellHover={(r, c) => setHoverCell([r, c])}
            onBoardLeave={() => setHoverCell(null)}
          />
        </div>
      </div>
    </div>
  )
}
