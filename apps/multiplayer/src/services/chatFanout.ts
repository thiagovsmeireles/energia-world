import type { ChatBus, ChatEnvelope } from './chatBus';
import type { Logger } from './logger';

/**
 * Ponte entre o ChatBus (uma única inscrição no pub/sub da presença por processo) e as salas:
 * cada sala registra um ouvinte; o fanout repassa cada envelope a todos eles.
 * Evita uma inscrição por sala (EventEmitter/Redis) e limita ouvintes em salas efêmeras.
 */
export class ChatFanout {
  private readonly listeners = new Set<(env: ChatEnvelope) => void>();
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly bus: ChatBus,
    private readonly logger: Logger,
  ) {}

  async start(): Promise<void> {
    if (this.unsubscribe) return;
    this.unsubscribe = await this.bus.subscribe((env) => {
      for (const listener of [...this.listeners]) {
        try {
          listener(env);
        } catch (err) {
          this.logger.error('Falha ao entregar mensagem do barramento a uma sala.', { reason: (err as Error).message });
        }
      }
    });
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.listeners.clear();
  }

  /** Registra o ouvinte de uma sala; devolve a função de cancelamento. */
  register(listener: (env: ChatEnvelope) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  publish(env: ChatEnvelope): Promise<void> {
    return this.bus.publish(env);
  }
}
