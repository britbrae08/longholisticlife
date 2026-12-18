(() => {
  const button = document.getElementById('install-workbook');
  const dialog = document.getElementById('install-help');
  const standalone = matchMedia('(display-mode: standalone)');
  let promptEvent;
  let installed = false;

  function update() {
    button.hidden = installed || standalone.matches || !!navigator.standalone;
    if (button.hidden && dialog.open) dialog.close();
  }
  function help() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const platform = ios ? 'ios' : /Android/i.test(navigator.userAgent) ? 'android' : 'desktop';
    const section = document.getElementById('install-' + platform);
    dialog.querySelector('details').before(section);
    section.open = true;
    dialog.showModal();
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    update();
  });
  standalone.addEventListener?.('change', update);
  button.addEventListener('click', async () => {
    if (!promptEvent) return help();
    const event = promptEvent;
    promptEvent = null;
    button.disabled = true;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') {
        installed = true;
        update();
      }
    } catch {
      if (!button.hidden) help();
    } finally {
      button.disabled = false;
    }
  });
  update();
})();
