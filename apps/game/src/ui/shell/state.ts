import type { AuthResponse, MeResponse, ProgressView } from '@energia/contracts';
import type { PlayerProfile } from '@energia/shared';
import { api } from '../../net/api';
import { multiplayer } from '../../net/multiplayer';

/**
 * Estado da conta no cliente. É a única fonte consultada pela interface para nome,
 * setor, moedas e nível. Progresso continua server-authoritative: aqui só guardamos
 * a última resposta da API — nunca calculamos XP/moedas localmente.
 */

export type ShellStatus = 'restoring' | 'anonymous' | 'authenticated';

type Listener = () => void;

class ShellState {
  status: ShellStatus = 'restoring';
  me: MeResponse | null = null;
  private listeners = new Set<Listener>();

  get profile(): PlayerProfile | null {
    return this.me?.profile ?? null;
  }

  get progress(): ProgressView | null {
    return this.me?.progress ?? null;
  }

  get authenticated(): boolean {
    return this.status === 'authenticated' && !!this.me;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of [...this.listeners]) {
      try {
        fn();
      } catch {
        /* um ouvinte com erro não derruba a interface */
      }
    }
  }

  /** Recupera a sessão do localStorage ao abrir o jogo. */
  async restore(): Promise<void> {
    if (!api.token) {
      this.status = 'anonymous';
      this.me = null;
      this.emit();
      return;
    }
    try {
      this.me = await api.me();
      this.status = 'authenticated';
    } catch {
      api.logout();
      this.me = null;
      this.status = 'anonymous';
    }
    this.emit();
  }

  /** Aplica uma resposta de login/cadastro e busca perfil + progresso completos. */
  async authenticate(auth: AuthResponse): Promise<void> {
    api.setToken(auth.token);
    await this.refresh();
    this.status = 'authenticated';
    this.emit();
  }

  /** Recarrega /me (perfil + progresso). */
  async refresh(): Promise<void> {
    try {
      this.me = await api.me();
      this.status = 'authenticated';
    } catch (err) {
      if (!api.token) {
        this.me = null;
        this.status = 'anonymous';
      }
      throw err;
    } finally {
      this.emit();
    }
  }

  setProfile(profile: PlayerProfile) {
    if (!this.me) return;
    this.me = { ...this.me, profile };
    this.emit();
  }

  setProgress(progress: ProgressView) {
    if (!this.me) return;
    this.me = { ...this.me, progress };
    this.emit();
  }

  logout() {
    api.logout();
    multiplayer.disconnect(false);
    this.me = null;
    this.status = 'anonymous';
    this.emit();
  }
}

export const shellState = new ShellState();
