/**
 * Lets the page call functions in a worker as if they were normal functions.
 * Calls run one at a time, in order.
 */
type Action = (...args: never[]) => unknown;
export type Actions = Record<string, Action>;

type Message =
  | { id: number; result: unknown }
  | { id: number; error: string }
  | { progress: unknown };

const scope = self as unknown as {
  postMessage: (message: Message, transfer?: Transferable[]) => void;
  onmessage: (event: MessageEvent) => void;
};

/** Tells the page how far along a call is. */
export const reportProgress = (progress: unknown) =>
  scope.postMessage({ progress });

/** Worker side: answers calls with these functions. */
export function serve(actions: Actions) {
  let queue = Promise.resolve();
  scope.onmessage = ({ data: { id, name, args } }) => {
    queue = queue.then(async () => {
      try {
        const result = await (actions[name] as (...a: unknown[]) => unknown)(
          ...args,
        );
        scope.postMessage({ id, result });
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        scope.postMessage({ id, error: text });
      }
    });
  };
}

/** Page side. */
export class WorkerClient<T extends Actions> {
  private lastId = 0;
  private readonly waiting = new Map<
    number,
    { resolve: (value: never) => void; reject: (error: Error) => void }
  >();
  onProgress?: (progress: unknown) => void;

  constructor(private readonly worker: Worker) {
    worker.onmessage = ({ data }: MessageEvent<Message>) => {
      if ("progress" in data) return this.onProgress?.(data.progress);
      const call = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if ("error" in data) call?.reject(new Error(data.error));
      else call?.resolve(data.result as never);
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || "A background task stopped");
      this.waiting.forEach(({ reject }) => reject(error));
      this.waiting.clear();
    };
  }

  call<K extends keyof T & string>(
    name: K,
    args: Parameters<T[K]>,
    transfer: Transferable[] = [],
  ): Promise<Awaited<ReturnType<T[K]>>> {
    return new Promise((resolve, reject) => {
      const id = ++this.lastId;
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ id, name, args }, transfer);
    });
  }

  stop = () => this.worker.terminate();
}
