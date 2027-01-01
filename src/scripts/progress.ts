/** Progress lives only in this browser. No account, nothing sent anywhere. */
const KEY = 'fundum:v1:done';

export function doneIds(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markDone(id: string): void {
  const done = doneIds();
  done.add(id);
  localStorage.setItem(KEY, JSON.stringify([...done]));
  paintProgress();
}

/** Marks `[data-progress-id]` as done and fills `[data-progress-count]` for its module. */
export function paintProgress(): void {
  const done = doneIds();
  document.querySelectorAll<HTMLElement>('[data-progress-id]').forEach((el) => {
    el.dataset.done = String(done.has(el.dataset.progressId!));
  });
  document.querySelectorAll<HTMLElement>('[data-progress-count]').forEach((el) => {
    const ids = el.dataset.progressCount!.split(' ').filter(Boolean);
    const count = ids.filter((id) => done.has(id)).length;
    el.textContent = `${count}/${ids.length}`;
    const bar = el.closest('[data-progress-module]')?.querySelector<HTMLElement>('[data-progress-bar]');
    if (bar) bar.style.width = ids.length ? `${(count / ids.length) * 100}%` : '0';
  });
}
