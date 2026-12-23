/* Decides how the page shows its game: live, or as a film where the browser or the graphics card can't do it. */
(() => {
  const paper = document.createElement('canvas'), film = location.search.includes('film'); let world = null;
  try { if (!film) world = makeWorld(paper, { logo: 'media/logo.png', strict: true, shared: true }); } catch (error) { console.warn(error); }
  window.FALERA_LIVE = world && { world, paper }; document.documentElement.classList.add(world ? 'live-game' : 'film-game');
  const code = document.createElement('script'); code.src = world ? 'script.js?v=10' : 'film.js?v=10'; document.body.append(code);
})();
