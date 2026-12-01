const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function mountGlobe(canvas) {
  const scope = canvas.closest('.projects') || canvas.parentElement.parentElement;
  const context = canvas.getContext('2d');
  const limePins = canvas.hasAttribute('data-lime-pins');
  const mapSelection = scope.querySelector('[data-map-selection]');
  const projects = [...scope.querySelectorAll('[data-longitude][data-latitude]')].map(button => ({
    button, longitude: Number(button.dataset.longitude), latitude: Number(button.dataset.latitude)
  }));
  let countryRings = [];
  let longitude = Number(canvas.dataset.centerLongitude ?? 23);
  let latitude = Number(canvas.dataset.centerLatitude ?? -15);
  let zoom = 1;
  let currentProject = null;
  let pointer;
  let size = 0;
  let pendingFrame;
  const radians = Math.PI / 180;

  function drawMap() {
    const radius = size * .475 * zoom;
    const center = size / 2;
    const tilt = latitude * radians;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);

    function project(lon, lat) {
      const phi = lat * radians;
      const lambda = (lon - longitude) * radians;
      const east = Math.cos(phi) * Math.sin(lambda);
      const north = cosTilt * Math.sin(phi) - sinTilt * Math.cos(phi) * Math.cos(lambda);
      const facing = sinTilt * Math.sin(phi) + cosTilt * Math.cos(phi) * Math.cos(lambda);
      const length = facing < 0 ? Math.hypot(east, north) || 1 : 1;
      return { x: center + radius * east / length, y: center - radius * north / length, facing };
    }
    context.clearRect(0, 0, size, size);
    context.save();
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
    context.clip();
    const fill = context.createRadialGradient(center * .66, center * .58, 0, center, center, radius);
    fill.addColorStop(0, '#f2faec');
    fill.addColorStop(1, '#e4f2d9');
    context.fillStyle = fill;
    context.fillRect(0, 0, size, size);
    for (const ring of countryRings) {
      const points = ring.map(([lon, lat]) => project(lon, lat));
      if (points.every(point => point.facing <= 0)) continue;
      context.beginPath();
      points.forEach(({ x, y }, index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
      context.closePath();
      context.fillStyle = '#2a9724';
      context.fill();
      context.strokeStyle = '#87bb5e';
      context.lineWidth = .6;
      context.stroke();
    }
    for (const projectItem of projects) {
      const { x, y, facing } = project(projectItem.longitude, projectItem.latitude);
      if (facing < 0 || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      const active = projectItem === currentProject;
      if (limePins) {
        const pin = active ? 10 : 7;
        context.beginPath();
        context.arc(x, y, pin, 0, Math.PI * 2);
        context.fillStyle = active ? '#08362b' : '#b2f779';
        context.fill();
        context.beginPath();
        context.moveTo(x + 1, y - 4);
        context.lineTo(x - 3, y);
        context.lineTo(x, y);
        context.lineTo(x - 1, y + 4);
        context.lineTo(x + 3, y - 1);
        context.lineTo(x, y - 1);
        context.closePath();
        context.fillStyle = active ? '#b2f779' : '#08362b';
        context.fill();
        continue;
      }
      const pin = active ? 6.5 : 4;
      context.beginPath();
      context.moveTo(x, y + pin);
      context.lineTo(x - pin * .74, y + pin * .1);
      context.arc(x, y - pin * .4, pin, Math.PI * .83, Math.PI * .15);
      context.closePath();
      context.fillStyle = active ? '#01362e' : '#fff';
      context.fill();
      context.beginPath();
      context.arc(x, y - pin * .43, pin * .32, 0, 2 * Math.PI);
      context.fillStyle = active ? '#95e362' : '#228726';
      context.fill();
    }
    context.restore();
  }

  function refreshMap() {
    size = Math.round(canvas.clientWidth);
    if (!size || !context) return;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = size * scale;
    canvas.height = size * scale;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    drawMap();
  }
  function moveMap(lon, lat) {
    cancelAnimationFrame(pendingFrame);
    const startLongitude = longitude;
    const startLatitude = latitude;
    const start = performance.now();
    function frame(now) {
      const fraction = reducedMotion ? 1 : Math.min(1, (now - start) / 520);
      const eased = 1 - (1 - fraction) ** 3;
      longitude = startLongitude + (lon - startLongitude) * eased;
      latitude = startLatitude + (lat - startLatitude) * eased;
      drawMap();
      if (fraction < 1) pendingFrame = requestAnimationFrame(frame);
    }
    pendingFrame = requestAnimationFrame(frame);
  }

  let rotationEnabled = canvas.hasAttribute('data-auto-rotate') && !reducedMotion;
  if (context) {
    if (rotationEnabled) {
      let timer;
      new IntersectionObserver(([entry]) => {
        clearInterval(timer);
        if (entry.isIntersecting) timer = setInterval(() => {
          if (!rotationEnabled) return;
          longitude += .42;
          drawMap();
        }, 60);
      }).observe(canvas);
    }
    new ResizeObserver(refreshMap).observe(canvas);
    fetch('/assets/globe-land.json').then(response => response.json()).then(rings => {
      countryRings = rings;
      refreshMap();
    }).catch(() => { if (mapSelection) mapSelection.textContent = 'Map geography is temporarily unavailable.'; });
    for (const item of projects.filter(item => item.button.tagName === 'BUTTON')) {
      item.button.addEventListener('click', () => {
        currentProject?.button.setAttribute('aria-pressed', 'false');
        currentProject = item;
        item.button.setAttribute('aria-pressed', 'true');
        if (mapSelection) mapSelection.textContent = item.button.dataset.projectName || item.button.querySelector('strong')?.textContent || '';
        moveMap(item.longitude, item.latitude);
      });
    }
    scope.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
      zoom = Math.min(2.2, Math.max(.8, zoom + Number(button.dataset.zoom) * .2));
      drawMap();
    }));
    canvas.addEventListener('pointerdown', event => {
      cancelAnimationFrame(pendingFrame);
      pointer = { x: event.clientX, y: event.clientY };
      rotationEnabled = false;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!pointer) return;
      longitude -= (event.clientX - pointer.x) * .42;
      latitude = Math.min(75, Math.max(-75, latitude + (event.clientY - pointer.y) * .42));
      pointer = { x: event.clientX, y: event.clientY };
      drawMap();
    });
    const release = () => { pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }
}

document.querySelectorAll('canvas[data-project-globe]').forEach(mountGlobe);
