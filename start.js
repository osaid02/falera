// A sticky card can still intersect the screen when the next card covers its whole preview.
const cardStack = (() => {
  const cards = [...document.querySelectorAll('.stack article')], watches = [], covered = new Set();
  let dirty = true, inView = false, revision = 0;
  const refresh = () => { dirty = true; };
  addEventListener('scroll', refresh, { passive: true });
  addEventListener('resize', refresh);
  const sizes = new ResizeObserver(refresh);
  sizes.observe(document.body);
  for (const card of cards) sizes.observe(card);
  new IntersectionObserver(list => { inView = list.at(-1).isIntersecting; refresh(); }).observe(document.getElementById('features'));

  function watch(panel, threshold, show, rootMargin = '0px') {
    const item = { panel, show, index: cards.indexOf(panel.closest('article')), near: false, on: false };
    watches.push(item);
    new IntersectionObserver(list => { item.near = list.at(-1).isIntersecting; refresh(); }, { threshold, rootMargin }).observe(panel);
  }

  function update() {
    if (!dirty) return;
    dirty = false;
    revision++;
    covered.clear();
    const stacked = inView && innerWidth > 900 && !document.documentElement.classList.contains('calm');
    if (stacked) {
      const boxes = cards.map(card => card.getBoundingClientRect());
      const heights = cards.map(card => card.offsetHeight);
      for (const { panel, index, near } of watches) {
        if (!near || index < 0 || covered.has(panel)) continue;
        const r = panel.getBoundingClientRect();
        if (boxes.some((b, i) => i > index && b.top <= r.top && b.bottom >= r.bottom &&
            b.left + 34 <= r.left && b.right - 34 >= r.right)) covered.add(panel);
      }
      // A card steps back as the next one slides over it. Check again after its scale changes.
      for (let i = 0; i < cards.length - 1; i++) {
        const behind = Math.min(1, Math.max(0, 1 - (boxes[i + 1].top - boxes[i].top) / heights[i])).toFixed(3);
        if (cards[i].style.getPropertyValue('--behind') !== behind) {
          cards[i].style.setProperty('--behind', behind);
          dirty = true;
        }
      }
    } else if (inView) {
      for (const card of cards) card.style.removeProperty('--behind');
    }
    for (const item of watches) {
      const on = item.near && !covered.has(item.panel);
      if (item.on !== on) item.show(item.on = on);
    }
  }
  return { watch, update, covered, refresh, get revision() { return revision; } };
})();

// Pause looping effects outside the viewport in light mode. Observe just those effects,
// including any that start later, instead of measuring every animation twice a second.
function lighten() {
  const root = document.documentElement;
  if (root.classList.contains('lite')) return;
  root.classList.add('lite');
  const held = new WeakSet();
  const loops = animation => animation.effect?.getTiming().iterations === Infinity;
  const visibility = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      for (const animation of target.getAnimations().filter(loops)) {
        if (!isIntersecting && animation.playState === 'running') {
          held.add(animation);
          animation.pause();
        } else if (isIntersecting && held.delete(animation)) animation.play();
      }
    }
  }, { rootMargin: '50px' });
  for (const animation of document.getAnimations().filter(loops)) visibility.observe(animation.effect.target);
  document.addEventListener('animationstart', ({ target }) => {
    if (!target.getAnimations().some(loops)) return;
    visibility.unobserve(target);
    visibility.observe(target);
  });
}

/* Decides how the page shows its game: live, or as a film where the browser or the graphics card can't do it. */
(() => {
  const paper = document.createElement('canvas'), kept = () => { try { return sessionStorage.getItem('falera-film'); } catch { return null; } }, film = location.search.includes('film') || !!kept(), root = document.documentElement; let world = null;
  try { if (!film) world = makeWorld(paper, { logo: 'media/logo.png', strict: true, shared: true }); } catch (error) { console.warn(error); }
  if (!world && !location.search.includes('film')) { root.classList.add('soft'); lighten(); } // no graphics card at work: small films and no soft glass
  else if (navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4) lighten(); // a weak phone or PC starts light
  window.FALERA_LIVE = world && { world, paper }; document.documentElement.classList.add(world ? 'live-game' : 'film-game');
  const code = document.createElement('script'); code.src = world ? 'script.js?v=18' : 'film.js?v=19'; document.body.append(code);
})();
