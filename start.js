/* Decides how the page shows its game: live, or as a film where the browser or the graphics card can't do it. */
(() => {
  const paper = document.createElement('canvas'), kept = () => { try { return sessionStorage.getItem('falera-film'); } catch { return null; } }, film = location.search.includes('film') || !!kept(), root = document.documentElement; let world = null;
  try { if (!film) world = makeWorld(paper, { logo: 'media/logo.png', strict: true, shared: true }); } catch (error) { console.warn(error); }
  if (!world && !location.search.includes('film')) root.classList.add('lite', 'soft'); // no graphics card at work: small films and no soft glass
  else if (navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4) root.classList.add('lite'); // a weak phone or PC starts light
  window.FALERA_LIVE = world && { world, paper }; document.documentElement.classList.add(world ? 'live-game' : 'film-game');
  const code = document.createElement('script'); code.src = world ? 'script.js?v=13' : 'film.js?v=13'; document.body.append(code);
})();
