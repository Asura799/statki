import { useState } from 'react'
import GameBoard, { BoardGrid, CellState } from './components/GameBoard'

// Tworzy pustą planszę 10×10
function createEmptyGrid(): BoardGrid {
  return Array.from({ length: 10 }, () => Array(10).fill('empty') as CellState[])
}

// Przykładowa plansza z kilkoma statkami do testów wizualnych
function createTestGrid(): BoardGrid {
  const grid = createEmptyGrid()
  // Okręt 4-masztowy poziomo (wiersz B, kolumny 2–5)
  for (let c = 1; c <= 4; c++) grid[1][c] = 'ship'
  // Okręt 3-masztowy pionowo (kolumna 7, wiersze D–F)
  for (let r = 3; r <= 5; r++) grid[r][6] = 'ship'
  // Jedno trafienie i jedno pudło do demonstracji kolorów
  grid[1][2] = 'hit'
  grid[4][3] = 'miss'
  return grid
}

export default function App() {
  const [grid, setGrid] = useState<BoardGrid>(createTestGrid)

  // Cykl stanów przy klikaniu — tylko do testów wizualnych
  const cycleState = (row: number, col: number) => {
    const cycle: CellState[] = ['empty', 'ship', 'hit', 'miss']
    setGrid((prev) => {
      const next = prev.map((r) => [...r])
      const current = next[row][col]
      const idx = cycle.indexOf(current)
      next[row][col] = cycle[(idx + 1) % cycle.length]
      return next
    })
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-8">
      <h1 className="text-4xl font-bold text-white tracking-wide">Statki – Multiplayer</h1>
      <GameBoard grid={grid} onCellClick={cycleState} />
      <p className="text-blue-300 text-sm">Kliknij pole, aby zmienić jego stan (tryb testowy)</p>
    </div>
  )
}
