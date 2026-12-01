// Tiny reactive value. Replaces @preact/signals so the app has zero
// runtime CDN dependencies and works offline from the very first install.
//
//   const s = signal(0);
//   s.value = 1;              // notifies subscribers
//   const off = s.subscribe(fn);

export function signal(initial) {
  let value = initial;
  const subs = new Set();
  return {
    get value() { return value; },
    set value(next) {
      if (Object.is(next, value)) return;
      value = next;
      subs.forEach((fn) => { try { fn(value); } catch (e) { console.error(e); } });
    },
    peek() { return value; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
