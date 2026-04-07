import { useState, useMemo, useCallback, useEffect } from 'react'
import GameBoard, { BoardGrid, CellState, cellKey } from './components/GameBoard'
import ShipPanel, { SHIP_DEFS } from './components/ShipPanel'
import Lobby, { GameInfo } from './components/Lobby'
import WaitingRoom from './components/WaitingRoom'
import { supabase } from './lib/supabase'

type Screen = 'lobby' | 'waiting' | 'setup' | 'battle'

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
  const newCellSet = new Set(cells.map(([r, c]) => `${r},${c}`))

  for (const [r, c] of cells) {
    if (r < 0 || r >= 10 || c < 0 || c >= 10) return false
    if (grid[r][c] === 'ship') return false

    // Statki nie mogą się stykać nawet narożnikami
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue
        const nr = r + dr
        const nc = c + dc
        if (nr < 0 || nr >= 10 || nc < 0 || nc >= 10) continue
        if (newCellSet.has(`${nr},${nc}`)) continue
        if (grid[nr][nc] === 'ship') return false
      }
    }
  }
  return true
}

export default function App() {
  const [screen, setScreen]     = useState<Screen>('lobby')
  const [gameInfo, setGameInfo] = useState<GameInfo | null>(null)

  // ── Stan rozstawiania statków ──────────────────────────────
  const [grid, setGrid]           = useState<BoardGrid>(createEmptyGrid)
  const [selectedShipId, setSelectedShipId] = useState<string | null>(null)
  const [orientation, setOrientation]       = useState<'horizontal' | 'vertical'>('horizontal')
  const [hoverCell, setHoverCell]           = useState<[number, number] | null>(null)
  const [remainingCounts, setRemainingCounts] = useState<Record<string, number>>(
    () => Object.fromEntries(SHIP_DEFS.map((s) => [s.id, s.totalCount])),
  )
  // Czy gracz wysłał już swoją planszę (czeka na przeciwnika)
  const [waitingForOpponent, setWaitingForOpponent] = useState(false)

  // ── Realtime: nasłuchuj zmian statusu gry ─────────────────
  useEffect(() => {
    if (!gameInfo || screen === 'lobby') return

    const channel = supabase
      .channel(`game-status:${gameInfo.gameId}`)
      .on(
        'postgres_changes',
        {
          event:  'UPDATE',
          schema: 'public',
          table:  'games',
          filter: `id=eq.${gameInfo.gameId}`,
        },
        (payload) => {
          const newStatus = (payload.new as { status: string }).status

          // Gracz 1 na ekranie waiting — przeciwnik dołączył, można rozstawiać
          if (newStatus === 'placing' && screen === 'waiting') {
            setScreen('setup')
          }

          // Obaj gracze gotowi — zaczyna się bitwa
          if (newStatus === 'playing') {
            setScreen('battle')
          }
        },
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [gameInfo, screen])

  // ── Obsługa wejścia do gry z lobby ────────────────────────
  const handleEnterGame = useCallback((info: GameInfo) => {
    setGameInfo(info)
    // Gracz 1 czeka na przeciwnika; gracz 2 od razu widzi planszę
    setScreen(info.isPlayer1 ? 'waiting' : 'setup')
  }, [])

  const handleLeaveGame = useCallback(() => {
    setGameInfo(null)
    setScreen('lobby')
    setGrid(createEmptyGrid())
    setSelectedShipId(null)
    setRemainingCounts(Object.fromEntries(SHIP_DEFS.map((s) => [s.id, s.totalCount])))
    setWaitingForOpponent(false)
  }, [])

  // ── Logika planszy ────────────────────────────────────────
  const { previewCells, previewValid } = useMemo(() => {
    if (!selectedShipId || !hoverCell) return { previewCells: undefined, previewValid: true }
    const ship  = SHIP_DEFS.find((s) => s.id === selectedShipId)!
    const cells = getShipCells(hoverCell[0], hoverCell[1], ship.length, orientation)
    const valid = isValidPlacement(cells, grid)
    return { previewCells: new Set(cells.map(([r, c]) => cellKey(r, c))), previewValid: valid }
  }, [selectedShipId, hoverCell, orientation, grid])

  const handleCellClick = useCallback(
    (row: number, col: number) => {
      if (!selectedShipId) return
      const ship  = SHIP_DEFS.find((s) => s.id === selectedShipId)!
      const cells = getShipCells(row, col, ship.length, orientation)
      if (!isValidPlacement(cells, grid)) return

      setGrid((prev) => {
        const next = prev.map((r) => [...r])
        for (const [r, c] of cells) next[r][c] = 'ship'
        return next
      })
      setRemainingCounts((prev) => {
        const newCount = prev[selectedShipId] - 1
        if (newCount === 0) setSelectedShipId(null)
        return { ...prev, [selectedShipId]: newCount }
      })
    },
    [selectedShipId, orientation, grid],
  )

  const handleSelectShip    = useCallback((id: string) => setSelectedShipId((p) => p === id ? null : id), [])
  const toggleOrientation   = useCallback(() => setOrientation((p) => p === 'horizontal' ? 'vertical' : 'horizontal'), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && selectedShipId) toggleOrientation()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedShipId, toggleOrientation])

  const handleRandomPlace = useCallback(() => {
    const g = createEmptyGrid()
    for (const ship of SHIP_DEFS) {
      for (let i = 0; i < ship.totalCount; i++) {
        let placed = false, attempts = 0
        while (!placed && attempts < 300) {
          attempts++
          const o: 'horizontal' | 'vertical' = Math.random() < 0.5 ? 'horizontal' : 'vertical'
          const r = Math.floor(Math.random() * 10)
          const c = Math.floor(Math.random() * 10)
          const cells = getShipCells(r, c, ship.length, o)
          if (isValidPlacement(cells, g)) {
            for (const [rr, cc] of cells) g[rr][cc] = 'ship'
            placed = true
          }
        }
      }
    }
    setGrid(g)
    setSelectedShipId(null)
    setRemainingCounts(Object.fromEntries(SHIP_DEFS.map((s) => [s.id, 0])))
  }, [])

  const handleReset = useCallback(() => {
    setGrid(createEmptyGrid())
    setSelectedShipId(null)
    setWaitingForOpponent(false)
    setRemainingCounts(Object.fromEntries(SHIP_DEFS.map((s) => [s.id, s.totalCount])))
  }, [])

  // Gracz klika GOTOWY — zapisuje planszę do Supabase
  // Trigger DB sprawdza czy obaj gotowi i ewentualnie zmienia status na 'playing'
  const handleReady = useCallback(async () => {
    if (!gameInfo) return
    setWaitingForOpponent(true)

    await supabase
      .from('boards')
      .upsert(
        {
          game_id:      gameInfo.gameId,
          player_id:    gameInfo.playerId,
          grid:         grid,
          ships_placed: true,
        },
        { onConflict: 'game_id,player_id' },
      )
  }, [gameInfo, grid])

  const allPlaced = SHIP_DEFS.every((s) => remainingCounts[s.id] === 0)
  const anyPlaced = SHIP_DEFS.some((s)  => remainingCounts[s.id] < s.totalCount)

  // ── Renderowanie ekranów ──────────────────────────────────
  if (screen === 'lobby') {
    return <Lobby onEnterGame={handleEnterGame} />
  }

  if (screen === 'waiting') {
    return <WaitingRoom code={gameInfo!.code} onLeave={handleLeaveGame} />
  }

  if (screen === 'battle') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-2xl font-bold text-cyan-300">
          ⚔️ Bitwa rozpoczęta! (wkrótce…)
        </p>
      </div>
    )
  }

  // screen === 'setup'
  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-6 p-6">
      {/* Pasek pokoju */}
      <div className="flex items-center gap-3 text-sm text-slate-400">
        <span>Pokój:</span>
        <span className="font-mono font-bold text-cyan-300 tracking-widest">{gameInfo?.code}</span>
        <span>·</span>
        <span>{gameInfo?.isPlayer1 ? 'Gracz 1' : 'Gracz 2'}</span>
        <button
          onClick={handleLeaveGame}
          className="ml-4 text-xs text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
        >
          ✕ Opuść grę
        </button>
      </div>

      <h1 className="text-4xl font-bold text-white tracking-wide">Statki – Multiplayer</h1>

      <div className="flex flex-col lg:flex-row items-start gap-6">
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

        <div className="flex flex-col items-center gap-3">
          {/* Komunikat stanu */}
          <p className="text-cyan-300 text-sm font-semibold tracking-wide">
            {waitingForOpponent
              ? '⏳ Czekam aż przeciwnik rozstawi flotę…'
              : allPlaced
                ? '✓ Flota rozmieszczona – kliknij GOTOWY!'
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
