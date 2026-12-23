import { useStore } from "../store";
import type { Finish, Settings } from "../store";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let ac: AudioContext | null = null;
/** Quiet tick on snaps. Off unless the user turns sound on. */
export function tick(f = 1400, v = 0.025) {
  if (!useStore.getState().settings.sound) return;
  ac ??= new AudioContext();
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime;
  o.frequency.value = f;
  o.type = "triangle";
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.06);
}
/** Sparks from a point, coloured by the element's --c. */
export function burst(el: Element) {
  if (calm()) return;
  const r = el.getBoundingClientRect(),
    c = getComputedStyle(el).getPropertyValue("--c") || "#fff";
  for (let i = 0; i < 10; i++) {
    const d = document.createElement("i"),
      a = (i / 10) * Math.PI * 2 + 0.3,
      n = 20 + (i % 3) * 9;
    d.className = "spark";
    d.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${c}`;
    document.body.append(d);
    d.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)" },
        { transform: `translate(calc(-50% + ${Math.cos(a) * n}px),calc(-50% + ${Math.sin(a) * n}px)) scale(.2)`, opacity: 0 },
      ],
      { duration: 520, easing: "cubic-bezier(.16,1,.3,1)" },
    ).onfinish = () => d.remove();
  }
}
/** Fly a chip from where it was to the event it became. */
export function flyTo(from: DOMRect, id: string, delay = 0) {
  if (calm()) return;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-ev="${id}"]`);
      if (!el) return;
      const to = el.getBoundingClientRect(),
        d = document.createElement("div");
      d.className = "fly";
      d.style.cssText = `--c:${getComputedStyle(el).getPropertyValue("--c")};left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`;
      document.body.append(d);
      el.style.opacity = "0";
      const dx = from.left - to.left,
        dy = from.top - to.top;
      d.animate(
        [
          { transform: `translate(${dx}px,${dy}px) scale(${from.width / to.width},${from.height / to.height})`, opacity: 0.4 },
          { transform: `translate(${dx * 0.35}px,${dy * 0.35 - 36}px) scale(1.04)`, opacity: 1, offset: 0.55 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 560, delay, easing: "cubic-bezier(.32,.72,0,1)", fill: "backwards" },
      ).onfinish = () => {
        d.remove();
        el.style.opacity = "";
        tick(900);
      };
    }),
  );
}
/** Change theme with a circle that opens from the control that was pressed. */
export function restyle(p: Partial<Pick<Settings, "mode">> & { finish?: Finish }, at?: { x: number; y: number }) {
  const apply = () => {
    useStore.getState().set(p);
    paint();
  };
  if (!document.startViewTransition || calm() || !at) return apply();
  document
    .startViewTransition(apply)
    .ready.then(() => {
      const r = Math.hypot(Math.max(at.x, innerWidth - at.x), Math.max(at.y, innerHeight - at.y));
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${at.x}px ${at.y}px)`, `circle(${r}px at ${at.x}px ${at.y}px)`] },
        { duration: 620, easing: "cubic-bezier(.65,0,.15,1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
}
export function paint() {
  const { finish, mode } = useStore.getState().settings,
    d = document.documentElement;
  d.dataset.finish = finish;
  d.dataset.mode = mode;
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", getComputedStyle(d).getPropertyValue("--shell").trim());
}
