/**
 * Wraps an async task so two never run at once. A call made while one is running does not share that run's
 * result (it may have read data from before the call): it queues exactly one more run that starts when the
 * current one ends. Any number of calls during a run share that one queued run, and the latest arguments win.
 */
export function serialRunner<A extends unknown[], T>(task: (...args: A) => Promise<T>): (...args: A) => Promise<T> {
  let active: Promise<T> | null = null;
  let next: { args: A; promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } | null = null;

  const launch = (args: A): Promise<T> => {
    let p: Promise<T>;
    try { p = task(...args); } catch (e) { p = Promise.reject(e); }
    active = p;
    const after = () => {
      active = null;
      const n = next;
      next = null;
      if (n) launch(n.args).then(n.resolve, n.reject);
    };
    p.then(after, after);
    return p;
  };

  return (...args: A) => {
    if (!active) return launch(args);
    if (next) { next.args = args; return next.promise; }
    let resolve!: (v: T) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    next = { args, promise, resolve, reject };
    return promise;
  };
}
