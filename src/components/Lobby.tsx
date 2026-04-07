import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const KEY_NICKNAME  = 'statki_nickname'
const KEY_PLAYER_ID = 'statki_player_id'

// Pobiera lub generuje trwały identyfikator gracza dla tej sesji
function getOrCreatePlayerId(): string {
  let id = sessionStorage.getItem(KEY_PLAYER_ID)
  if (!id) {
    id = crypto.randomUUID()
    sessionStorage.setItem(KEY_PLAYER_ID, id)
  }
  return id
}

export interface GameInfo {
  gameId: string
  code: string
  playerId: string
  isPlayer1: boolean
}

interface LobbyProps {
  onEnterGame: (info: GameInfo) => void
}

export default function Lobby({ onEnterGame }: LobbyProps) {
  const [nickname, setNickname] = useState(
    () => sessionStorage.getItem(KEY_NICKNAME) ?? ''
  )
  const [joinCode, setJoinCode]     = useState('')
  const [createdCode, setCreatedCode] = useState<string | null>(null)
  const [createdGameId, setCreatedGameId] = useState<string | null>(null)
  const [loading, setLoading]       = useState<'create' | 'join' | null>(null)
  const [error, setError]           = useState<string | null>(null)

  // Zapisuj pseudonim do sessionStorage na bieżąco
  useEffect(() => {
    sessionStorage.setItem(KEY_NICKNAME, nickname.trim())
  }, [nickname])

  const playerId = getOrCreatePlayerId()

  const validateNickname = (): boolean => {
    if (!nickname.trim()) {
      setError('Wpisz pseudonim przed wejściem do gry.')
      return false
    }
    return true
  }

  // Tworzy nową grę w bazie i pokazuje wygenerowany kod pokoju
  const handleCreate = async () => {
    if (!validateNickname()) return
    setLoading('create')
    setError(null)

    const { data, error: err } = await supabase
      .from('games')
      .insert({ player1_id: playerId, status: 'waiting' })
      .select('id, code')
      .single()

    setLoading(null)
    if (err || !data) {
      setError(`Błąd tworzenia gry: ${err?.message ?? 'nieznany błąd'}`)
      return
    }
    setCreatedCode(data.code)
    setCreatedGameId(data.id)
  }

  // Dołącza do istniejącej gry po kodzie pokoju
  const handleJoin = async () => {
    if (!validateNickname()) return
    const code = joinCode.trim().toUpperCase()
    if (code.length !== 6) {
      setError('Kod pokoju musi mieć dokładnie 6 znaków.')
      return
    }
    setLoading('join')
    setError(null)

    const { data: game, error: findErr } = await supabase
      .from('games')
      .select('id, code, player1_id, player2_id, status')
      .eq('code', code)
      .single()

    if (findErr || !game) {
      setLoading(null)
      setError('Nie znaleziono gry o podanym kodzie.')
      return
    }
    if (game.player1_id === playerId) {
      setLoading(null)
      setError('Nie możesz dołączyć do własnej gry.')
      return
    }
    if (game.player2_id) {
      setLoading(null)
      setError('Pokój jest już pełny.')
      return
    }
    if (game.status !== 'waiting') {
      setLoading(null)
      setError('Ta gra już się rozpoczęła lub zakończyła.')
      return
    }

    const { error: joinErr } = await supabase
      .from('games')
      .update({ player2_id: playerId, status: 'placing' })
      .eq('id', game.id)

    setLoading(null)
    if (joinErr) {
      setError(`Błąd dołączania: ${joinErr.message}`)
      return
    }

    onEnterGame({ gameId: game.id, code: game.code, playerId, isPlayer1: false })
  }

  const handleEnterCreatedRoom = () => {
    if (createdCode && createdGameId) {
      onEnterGame({ gameId: createdGameId, code: createdCode, playerId, isPlayer1: true })
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-8 p-6">
      {/* Nagłówek */}
      <div className="flex flex-col items-center gap-1">
        <h1 className="text-5xl font-bold text-white tracking-widest">STATKI</h1>
        <p className="text-cyan-400 text-base tracking-wide">Multiplayer</p>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-5">
        {/* Pole pseudonimu */}
        <div className="flex flex-col gap-1.5">
          <label className="text-cyan-300 text-sm font-semibold tracking-wide">
            Pseudonim
          </label>
          <input
            type="text"
            value={nickname}
            onChange={(e) => { setNickname(e.target.value); setError(null) }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="Wpisz swój pseudonim..."
            maxLength={20}
            className="px-4 py-3 rounded-lg bg-cyan-950 border border-cyan-700 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition-colors"
          />
        </div>

        {/* Stwórz grę */}
        <div className="flex flex-col gap-3 bg-cyan-950 border border-cyan-800 rounded-xl p-5">
          <h2 className="text-cyan-200 font-bold tracking-wide">Nowa gra</h2>

          {createdCode ? (
            /* Stan po stworzeniu gry — pokaż kod pokoju */
            <div className="flex flex-col gap-3">
              <p className="text-slate-300 text-sm">
                Podaj ten kod drugiemu graczowi:
              </p>
              <div className="flex items-center gap-2">
                <span className="flex-1 text-center text-3xl font-mono font-bold text-cyan-300 tracking-[0.3em] bg-cyan-900 border border-cyan-600 px-4 py-2 rounded-lg">
                  {createdCode}
                </span>
                <button
                  onClick={() => navigator.clipboard.writeText(createdCode)}
                  title="Kopiuj kod"
                  className="p-2 rounded-lg border border-slate-600 text-slate-400 hover:text-cyan-300 hover:border-cyan-600 transition-colors cursor-pointer"
                >
                  ⎘
                </button>
              </div>
              <button
                onClick={handleEnterCreatedRoom}
                className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-500 text-white font-bold transition-colors cursor-pointer"
              >
                Wejdź do pokoju →
              </button>
            </div>
          ) : (
            <button
              onClick={handleCreate}
              disabled={loading === 'create'}
              className="py-3 rounded-lg bg-cyan-700 hover:bg-cyan-600 border border-cyan-500 text-white font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading === 'create' ? 'Tworzenie...' : '+ Stwórz grę'}
            </button>
          )}
        </div>

        {/* Dołącz do gry */}
        <div className="flex flex-col gap-3 bg-cyan-950 border border-cyan-800 rounded-xl p-5">
          <h2 className="text-cyan-200 font-bold tracking-wide">Dołącz do gry</h2>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => { setJoinCode(e.target.value.toUpperCase()); setError(null) }}
            onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            placeholder="KOD"
            maxLength={6}
            className="px-4 py-3 rounded-lg bg-slate-800 border border-slate-600 text-white placeholder-slate-600 font-mono text-2xl tracking-[0.4em] uppercase focus:outline-none focus:border-cyan-400 transition-colors text-center"
          />
          <button
            onClick={handleJoin}
            disabled={loading === 'join' || joinCode.trim().length !== 6}
            className="py-3 rounded-lg bg-teal-700 hover:bg-teal-600 border border-teal-500 text-white font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading === 'join' ? 'Łączenie...' : 'Dołącz →'}
          </button>
        </div>

        {/* Komunikat błędu */}
        {error && (
          <p className="text-rose-300 text-sm text-center bg-rose-950 border border-rose-800 rounded-lg px-4 py-2.5">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
