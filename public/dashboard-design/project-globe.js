const radians = Math.PI / 180;
const turn = 2 * Math.PI;
const size = 512;
const radius = size * .485;
const center = size / 2;
const rotationSpeed = 10 * radians / 1000;
const normalize = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createProjectGlobe(stage, onProject) {
  const canvas = stage.querySelector('canvas');
  const markers = stage.querySelector('.globe-markers');
  const context = canvas.getContext('2d');
  if (!context) return { setProjects() {}, focus() {} };

  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const frame = context.createImageData(size, size);
  const surfacePixels = new Uint32Array(size * size);
  const normals = new Float32Array(size * size * 3);
  const light = new Float32Array(size * size);
  const rim = new Float32Array(size * size);
  const rows = new Uint32Array(size * size);
  const columns = new Float32Array(size * size);
  let pixelCount = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const east = (x + .5 - center) / radius;
      const north = (center - y - .5) / radius;
      const distanceSquared = east * east + north * north;
      if (distanceSquared >= 1) continue;
      const front = Math.sqrt(1 - distanceSquared);
      const output = (y * size + x) * 4;
      frame.data[output + 3] = Math.min(255, Math.round(radius * (1 - Math.sqrt(distanceSquared)) * 255));
      const index = pixelCount++;
      surfacePixels[index] = output;
      const normal = index * 3;
      normals[normal] = east;
      normals[normal + 1] = north;
      normals[normal + 2] = front;
      light[index] = Math.max(0, -.45 * east + .38 * north + .8 * front);
      rim[index] = (1 - front) ** 4 * .27;
    }
  }

  let texture;
  let longitude = -96 * radians;
  let latitude = 26 * radians;
  let projectedLatitude;
  let target;
  let activeProject;
  let pins = [];
  let visible = false;
  let rotating = !preference.matches;
  let drag;
  let frameId = 0;
  let lastTime = 0;

  function syncRotation() {
    canvas.setAttribute('aria-pressed', String(rotating));
  }

  function toggleRotation() {
    rotating = !rotating;
    syncRotation();
    schedule();
  }

  function schedule() {
    if (texture && !frameId) frameId = requestAnimationFrame(animate);
  }

  function projectCoordinates() {
    const sin = Math.sin(latitude);
    const cos = Math.cos(latitude);
    for (let index = 0, normal = 0; index < pixelCount; index++, normal += 3) {
      const east = normals[normal];
      const north = normals[normal + 1];
      const front = normals[normal + 2];
      const up = Math.max(-1, Math.min(1, north * cos + front * sin));
      rows[index] = Math.min(texture.height - 1, Math.max(0, Math.floor(
        (.5 - Math.asin(up) / Math.PI) * texture.height
      ))) * texture.width;
      columns[index] = (.5 + Math.atan2(east, front * cos - north * sin) / turn) * texture.width;
    }
    projectedLatitude = latitude;
  }

  function drawPins() {
    const sin = Math.sin(latitude);
    const cos = Math.cos(latitude);
    const occupied = [];
    const ordered = [...pins].sort((a, b) => Number(b.project === activeProject) - Number(a.project === activeProject));
    for (const { project, button } of ordered) {
      const projectLatitude = project.latitude * radians;
      const delta = project.longitude * radians - longitude;
      const east = Math.cos(projectLatitude) * Math.sin(delta);
      const depth = Math.cos(projectLatitude) * Math.cos(delta);
      const north = cos * Math.sin(projectLatitude) - sin * depth;
      const front = sin * Math.sin(projectLatitude) + cos * depth;
      const x = center + east * radius;
      const y = center - north * radius;
      const hidden = front < .16 || occupied.some(([px, py]) => Math.hypot(px - x, py - y) < size * .057);
      button.hidden = hidden;
      if (!hidden) {
        button.style.left = `${x / size * 100}%`;
        button.style.top = `${y / size * 100}%`;
        occupied.push([x, y]);
      }
    }
  }

  function draw() {
    if (projectedLatitude !== latitude) projectCoordinates();
    const shift = (longitude / turn + (longitude < 0 ? 1 : 0)) * texture.width;
    const { data } = frame;
    for (let index = 0; index < pixelCount; index++) {
      let x = Math.floor(columns[index] + shift);
      if (x >= texture.width) x -= texture.width;
      const source = (rows[index] + x) * 4;
      const land = texture.data[source + 3] / 255;
      const terrain = texture.data[source] / 255;
      const lighting = light[index];
      const atmosphere = rim[index];
      const output = surfacePixels[index];
      // Satellite brightness adds detail. The globe's colors come only from this green palette.
      const greenLand = 87 + 55 * terrain + 35 * lighting;
      const greenOcean = 208 + 35 * lighting;
      const red = 94 + 45 * lighting;
      const blue = 49 + 32 * lighting;
      data[output] = red + land * (13 + 37 * terrain + 19 * lighting - red) + 60 * atmosphere;
      data[output + 1] = greenOcean + land * (greenLand - greenOcean) + 16 * atmosphere;
      data[output + 2] = blue + land * (22 + 33 * terrain + 16 * lighting - blue) + 76 * atmosphere;
    }
    context.putImageData(frame, 0, 0);
    drawPins();
  }

  function animate(time) {
    frameId = 0;
    const elapsed = lastTime ? time - lastTime : 16;
    const spinning = visible && rotating && !drag;
    if (lastTime && elapsed < 27 && (target || spinning)) {
      schedule();
      return;
    }
    const step = Math.min(elapsed, 45);
    lastTime = time;
    if (target) {
      const difference = normalize(target.longitude - longitude);
      if (Math.abs(difference) + Math.abs(target.latitude - latitude) < .012 || preference.matches) {
        ({ longitude, latitude } = target);
        target = undefined;
      } else {
        const interpolation = 1 - Math.exp(-step / 112);
        longitude = normalize(longitude + difference * interpolation);
        latitude += (target.latitude - latitude) * interpolation;
      }
    } else if (spinning) {
      longitude = normalize(longitude + step * rotationSpeed);
    }
    draw();
    if (target || spinning) schedule();
    else lastTime = 0;
  }

  function focus(project) {
    if (!project || !Number.isFinite(project.latitude) || !Number.isFinite(project.longitude)) return;
    activeProject = project;
    target = { longitude: project.longitude * radians, latitude: project.latitude * radians };
    for (const pin of pins) pin.button.setAttribute('aria-pressed', String(pin.project === project));
    schedule();
  }

  function setProjects(projects) {
    pins = projects.filter(project => Number.isFinite(project.latitude) && Number.isFinite(project.longitude)).map(project => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pin';
      button.hidden = true;
      button.setAttribute('aria-label', project.name);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => onProject(project));
      return { project, button };
    });
    markers.replaceChildren(...pins.map(pin => pin.button));
    schedule();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!texture || !event.isPrimary || event.button !== 0) return;
    target = undefined;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.moved = true;
    longitude = normalize(longitude - (event.clientX - drag.x) * .7 * radians);
    latitude = Math.max(-1.12, Math.min(1.12, latitude + (event.clientY - drag.y) * .45 * radians));
    Object.assign(drag, { x: event.clientX, y: event.clientY });
    schedule();
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId && !drag.moved) toggleRotation();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; schedule(); });
  canvas.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) toggleRotation();
      return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    target = undefined;
    longitude = normalize(longitude + (event.key === 'ArrowRight' ? 12 : -12) * radians);
    schedule();
  });
  preference.addEventListener('change', event => {
    if (!event.matches) return;
    rotating = false;
    syncRotation();
    schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }, { threshold: .15 }).observe(stage);
  } else {
    visible = true;
  }
  syncRotation();

  const image = new Image();
  image.addEventListener('load', () => {
    const surface = document.createElement('canvas');
    surface.width = image.width;
    surface.height = image.height;
    const source = surface.getContext('2d', { willReadFrequently: true });
    source.drawImage(image, 0, 0);
    texture = source.getImageData(0, 0, image.width, image.height);
    stage.dataset.globeReady = '';
    schedule();
  });
  image.src = new URL('terrain-mask.webp', import.meta.url).href;

  return { setProjects, focus };
}
