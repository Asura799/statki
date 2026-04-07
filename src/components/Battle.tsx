import { useState, useEffect, useCallback } from 'react'
import GameBoard, { BoardGrid, CellState } from './GameBoard'
import GameOver from './GameOver'
import { supabase } from '../lib/supabase'
import { GameInfo } from './Lobby'

interface BattleProps {
  gameInfo: GameInfo
  myGrid: BoardGrid
  onLeave: () => void
}

interface GameState {
  player1Id:   string
  player2Id:   string
  currentTurn: string | null
  winnerId:    string | null
  status:      string
}

type ShotRow = { shooter_id: string; row: number; col: number; result: string }

// Flood fill — zwraca wszystkie komórki statku połączone ortogonalnie z (row, col)
function findShipCells(grid: BoardGrid, row: number, col: number): [number, number][] {
  const visited = new Set<string>()
  const cells:   [number, number][] = []
  const queue:   [number, number][] = [[row, col]]

  while (queue.length > 0) {
    const [r, c] = queue.shift()!
    const key = `${r},${c}`
    if (visited.has(key)) continue
    visited.add(key)
    if (r < 0 || r >= 10 || c < 0 || c >= 10) continue
    if (grid[r][c] !== 'ship') continue
    cells.push([r, c])
    queue.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1])
  }
  return cells
}

// Sprawdza czy statek trafiony w (row, col) jest już w pełni zatopiony na planszy board
function checkSunk(originalGrid: BoardGrid, board: BoardGrid, row: number, col: number): [number, number][] | null {
  const shipCells = findShipCells(originalGrid, row, col)
  const allHit = shipCells.every(([r, c]) => board[r][c] === 'hit' || board[r][c] === 'sunk')
  return allHit ? shipCells : null
}

// Nakłada historię strzałów na planszę; po załadowaniu oznacza zatopione statki
function applyShots(base: BoardGrid, shots: ShotRow[], originalGrid?: BoardGrid): BoardGrid {
  const grid = base.map((r) => [...r]) as BoardGrid
  for (const s of shots) grid[s.row][s.col] = s.result as CellState

  // Przeglądnij wszystkie trafienia i oznacz zatopione statki
  if (originalGrid) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (grid[r][c] === 'hit') {
          const sunkCells = checkSunk(originalGrid, grid, r, c)
          if (sunkCells) sunkCells.forEach(([sr, sc]) => { grid[sr][sc] = 'sunk' })
        }
      }
    }
  }
  return grid
}

export default function Battle({ gameInfo, myGrid, onLeave }: BattleProps) {
  const [gameState, setGameState]       = useState<GameState | null>(null)
  const [opponentGrid, setOpponentGrid] = useState<BoardGrid | null>(null)
  const [myBoard, setMyBoard]           = useState<BoardGrid>(myGrid)
  const [oppBoard, setOppBoard]         = useState<BoardGrid>(
    Array.from({ length: 10 }, () => Array(10).fill('empty') as CellState[]),
  )
  const [loading,  setLoading]  = useState(true)
  const [shooting, setShooting] = useState(false)
  // Krótki komunikat po strzale (trafienie / pudło)
  const [shotFeedback,  setShotFeedback]  = useState<'hit' | 'miss' | null>(null)
  // Komunikat o zatopieniu (znika po 2.5 s)
  const [sunkMessage, setSunkMessage] = useState<string | null>(null)
  // Pomiar czasu: startedAt ustawiany przy montowaniu, finishedAt gdy gra się kończy
  const [startedAt]  = useState(() => Date.now())
  const [finishedAt, setFinishedAt] = useState<number | null>(null)

  // ── Inicjalizacja: pobierz grę, planszę przeciwnika, historię strzałów ──
  useEffect(() => {
    const init = async () => {
      const { data: game } = await supabase
        .from('games')
        .select('player1_id, player2_id, current_turn, winner_id, status')
        .eq('id', gameInfo.gameId)
        .single()

      if (!game) return

      setGameState({
        player1Id:   game.player1_id,
        player2Id:   game.player2_id,
        currentTurn: game.current_turn,
        winnerId:    game.winner_id,
        status:      game.status,
      })

      // Plansza przeciwnika — potrzebna do obliczenia wyników strzałów
      const opponentId = gameInfo.isPlayer1 ? game.player2_id : game.player1_id
      const { data: oppBoardRow } = await supabase
        .from('boards')
        .select('grid')
        .eq('game_id', gameInfo.gameId)
        .eq('player_id', opponentId)
        .single()

      const fetchedOppGrid = oppBoardRow?.grid as BoardGrid | null
      if (fetchedOppGrid) setOpponentGrid(fetchedOppGrid)

      // Odtwórz stan plansz z historii strzałów
      const { data: shots } = await supabase
        .from('shots')
        .select('shooter_id, row, col, result')
        .eq('game_id', gameInfo.gameId)
        .order('created_at', { ascending: true })

      if (shots) {
        const myShots  = shots.filter((s) => s.shooter_id === gameInfo.playerId)
        const oppShots = shots.filter((s) => s.shooter_id !== gameInfo.playerId)
        // Przekaż originalGrid żeby applyShots mógł wykryć zatopione statki
        setOppBoard(applyShots(
          Array.from({ length: 10 }, () => Array(10).fill('empty') as CellState[]),
          myShots,
          fetchedOppGrid ?? undefined,
        ))
        setMyBoard(applyShots(myGrid, oppShots, myGrid))
      }

      setLoading(false)
    }
    init()
  }, [gameInfo, myGrid])

  // ── Zarejestruj czas zakończenia gdy gra się kończy ─────────────────────
  useEffect(() => {
    if (gameState?.status === 'finished' && !finishedAt) {
      setFinishedAt(Date.now())
    }
  }, [gameState?.status, finishedAt])

  // ── Realtime: subskrybuj natychmiast — nie czekaj na zakończenie ładowania
  // Dzięki temu żaden strzał nie może wypaść w oknie między fetchem a subscribe
  useEffect(() => {
    const channel = supabase
      .channel(`battle:${gameInfo.gameId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shots', filter: `game_id=eq.${gameInfo.gameId}` },
        (payload) => {
          const s = payload.new as ShotRow

          if (s.shooter_id === gameInfo.playerId) {
            // Własny strzał — już zaktualizowany optymistycznie w handleShoot, pomijamy
            return
          }

          // Strzał przeciwnika — zaktualizuj moją planszę i sprawdź zatopienie
          setMyBoard((prev) => {
            const next = prev.map((r) => [...r]) as BoardGrid
            next[s.row][s.col] = s.result as CellState
            // Wykryj czy przeciwnik zatopił mój statek
            if (s.result === 'hit') {
              const sunkCells = checkSunk(myGrid, next, s.row, s.col)
              if (sunkCells) {
                sunkCells.forEach(([r, c]) => { next[r][c] = 'sunk' })
                setSunkMessage('💀 Twój statek został zatopiony!')
                setTimeout(() => setSunkMessage(null), 2500)
              }
            }
            return next
          })
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameInfo.gameId}` },
        (payload) => {
          const g = payload.new as {
            current_turn: string | null; winner_id: string | null
            status: string; player1_id: string; player2_id: string
          }
          setGameState((prev) =>
            prev
              ? { ...prev, currentTurn: g.current_turn, winnerId: g.winner_id, status: g.status }
              : prev,
          )
        },
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [gameInfo])

  // ── Strzał ──────────────────────────────────────────────────────────────
  const handleShoot = useCallback(
    async (row: number, col: number) => {
      if (!gameState || !opponentGrid || shooting) return
      if (gameState.currentTurn !== gameInfo.playerId) return
      if (oppBoard[row][col] !== 'empty') return  // pole już ostrzeliwane

      setShooting(true)

      const result: 'hit' | 'miss' =
        opponentGrid[row][col] === 'ship' ? 'hit' : 'miss'

      // Oblicz nowy stan planszy synchronicznie (setState jest async — nie możemy na nim polegać)
      const newOppBoard = oppBoard.map((r) => [...r]) as BoardGrid
      newOppBoard[row][col] = result

      // Sprawdź zatopienie: czy wszystkie pola statku są trafione
      let shipSunk = false
      if (result === 'hit') {
        const sunkCells = checkSunk(opponentGrid, newOppBoard, row, col)
        if (sunkCells) {
          sunkCells.forEach(([r, c]) => { newOppBoard[r][c] = 'sunk' })
          shipSunk = true
          setSunkMessage('💣 Zatopiony!')
          setTimeout(() => setSunkMessage(null), 2500)
        }
      }

      // Zastosuj optymistyczną aktualizację z pełną informacją o zatopieniu
      setOppBoard(newOppBoard)
      void shipSunk  // używane poniżej w warunku wygranej

      // Zapisz strzał do bazy (Realtime powiadomi przeciwnika)
      await supabase.from('shots').insert({
        game_id:    gameInfo.gameId,
        shooter_id: gameInfo.playerId,
        row,
        col,
        result,
      })

      // Sprawdź warunek wygranej: wszystkie pola statków przeciwnika oznaczone jako sunk
      const totalShipCells = opponentGrid.flat().filter((c) => c === 'ship').length
      const totalSunkAfter = newOppBoard.flat().filter((c) => c === 'hit' || c === 'sunk').length
      const isWinningShot  = totalSunkAfter >= totalShipCells

      if (isWinningShot) {
        await supabase
          .from('games')
          .update({ winner_id: gameInfo.playerId, status: 'finished', current_turn: null })
          .eq('id', gameInfo.gameId)
      } else if (result === 'miss') {
        // Pudło — tura przechodzi na przeciwnika
        const opponentId = gameInfo.isPlayer1 ? gameState.player2Id : gameState.player1Id
        await supabase
          .from('games')
          .update({ current_turn: opponentId })
          .eq('id', gameInfo.gameId)
      }
      // Trafienie bez wygranej — tura zostaje u tego samego gracza (brak UPDATE)

      // Pokaż feedback przez 1.5 s
      setShotFeedback(result)
      setTimeout(() => setShotFeedback(null), 1500)

      setShooting(false)
    },
    [gameState, opponentGrid, oppBoard, gameInfo, shooting],
  )

  // ── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-cyan-300 text-lg animate-pulse">Ładowanie bitwy…</p>
      </div>
    )
  }

  const isMyTurn   = gameState?.currentTurn === gameInfo.playerId
  const isFinished = gameState?.status === 'finished'
  const iWon       = gameState?.winnerId === gameInfo.playerId

  // Moje strzały = niezerowe komórki na planszy przeciwnika
  const myShots  = oppBoard.flat().filter((c) => c !== 'empty').length
  // Strzały przeciwnika = komórki mojej planszy zmienione względem oryginału
  const oppShots = myBoard.flat().filter((c, i) => {
    const r = Math.floor(i / 10), col = i % 10
    return myGrid[r][col] !== c
  }).length

  // ── Ekran końcowy ────────────────────────────────────────────────────────
  if (isFinished) {
    const durationSec = Math.round(((finishedAt ?? Date.now()) - startedAt) / 1000)
    return (
      <GameOver
        won={iWon}
        durationSec={durationSec}
        myShots={myShots}
        oppShots={oppShots}
        onNewGame={onLeave}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-6 p-4">
      {/* Pasek pokoju */}
      <div className="flex items-center gap-3 text-sm text-slate-400">
        <span>Pokój:</span>
        <span className="font-mono font-bold text-cyan-300 tracking-widest">{gameInfo.code}</span>
        <span>·</span>
        <span>{gameInfo.isPlayer1 ? 'Gracz 1' : 'Gracz 2'}</span>
        <button
          onClick={onLeave}
          className="ml-4 text-xs text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
        >
          ✕ Opuść
        </button>
      </div>

      {/* Toast "Zatopiony!" — pojawia się na 2.5 s */}
      {sunkMessage && (
        <div className="px-6 py-2 rounded-full bg-orange-950 border border-orange-600 text-orange-200 font-bold text-sm tracking-wide animate-pulse">
          {sunkMessage}
        </div>
      )}

      {/* Wskaźnik tury / końca gry / feedback po strzale */}
      <div className={`
        px-8 py-2.5 rounded-full font-bold tracking-wide border transition-all duration-300 text-sm
        ${shotFeedback === 'hit'
            ? 'bg-rose-900  border-rose-500  text-rose-200'
          : shotFeedback === 'miss'
            ? 'bg-slate-700 border-slate-500 text-slate-200'
          : isMyTurn
            ? 'bg-cyan-900  border-cyan-500  text-cyan-200 animate-pulse'
            : 'bg-slate-800 border-slate-600 text-slate-400'
        }
      `}>
        {shotFeedback === 'hit'  ? '💥 Trafienie! Strzelasz ponownie…'
        : shotFeedback === 'miss' ? '💨 Pudło! Tura przechodzi na przeciwnika.'
        : isMyTurn                ? '🎯 Twoja tura — kliknij planszę przeciwnika!'
                                  : '⏳ Tura przeciwnika — czekaj…'}
      </div>

      {/* Dwie plansze */}
      <div className="flex flex-col xl:flex-row gap-10 items-start justify-center w-full">

        {/* Moja flota */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-slate-500" />
            <p className="text-slate-400 text-sm font-semibold tracking-wide">Moja flota</p>
          </div>
          <GameBoard
            grid={myBoard}
            onCellClick={() => {}}
            hideShips={false}
          />
        </div>

        {/* Flota przeciwnika */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full transition-colors ${isMyTurn && !isFinished ? 'bg-cyan-400 animate-pulse' : 'bg-slate-500'}`} />
            <p className={`text-sm font-semibold tracking-wide transition-colors ${isMyTurn && !isFinished ? 'text-cyan-300' : 'text-slate-400'}`}>
              Flota przeciwnika
              {isMyTurn && !isFinished && <span className="ml-2 text-xs font-normal text-cyan-500">← kliknij żeby strzelać</span>}
            </p>
          </div>
          {/* Podświetlenie gdy moja tura, przyciemnienie gdy zablokowana */}
          <div className={`
            rounded-xl transition-all duration-300 relative
            ${isMyTurn && !isFinished
              ? 'ring-2 ring-cyan-500 ring-offset-2 ring-offset-gray-950'
              : 'opacity-60'}
          `}>
            <GameBoard
              grid={oppBoard}
              onCellClick={isMyTurn && !isFinished && !shooting ? handleShoot : () => {}}
              hideShips={true}
            />
            {/* Nakładka blokująca gdy nie moja tura */}
            {!isMyTurn && (
              <div className="absolute inset-0 rounded-xl cursor-not-allowed" />
            )}
          </div>
        </div>

      </div>
    </div>
  )
}
