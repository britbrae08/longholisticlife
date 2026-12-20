(() => {
  const section = document.querySelector('.nc-live');
  if (!section) return;
  const start = Date.parse(section.querySelector('time').dateTime);
  if (!Number.isFinite(start)) return;
  const clock = section.querySelector('.nc-clock');
  const fields = clock.querySelectorAll('strong');
  function update() {
    const left = Math.ceil((start - Date.now()) / 1000);
    if (left <= 0) {
      section.hidden = true;
      return;
    }
    const parts = [Math.floor(left / 86400), Math.floor(left / 3600) % 24,
      Math.floor(left / 60) % 60, left % 60];
    parts.forEach((value, index) => {
      const label = String(value).padStart(2, '0');
      if (fields[index].textContent !== label) fields[index].textContent = label;
    });
    clock.hidden = false;
    window.setTimeout(update, 1000 - Date.now() % 1000);
  }
  update();
})();
