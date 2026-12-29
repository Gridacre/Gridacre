const form = document.querySelector('[data-solar-form]');
if (form) {
  const status = document.querySelector('[data-solar-status]');
  const photo = form.querySelector('[data-solar-photo]');
  const cover = document.querySelector('[data-solar-preview-photo]');
  const originalPhoto = cover.src;
  const sizeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  let photoPreview;
  let uploaded;
  const fields = {
    name: ['name', 'Project name'],
    country: ['country', 'Location'],
    status: ['status', ''],
    summary: ['summary', '']
  };
  function updatePreview() {
    for (const [name, [slot, fallback]] of Object.entries(fields)) {
      document.querySelector('[data-solar-preview-' + slot + ']').textContent = form.elements[name].value.trim() || fallback;
    }
    const mw = Number(form.elements.size.value);
    document.querySelector('[data-solar-preview-size]').textContent =
      mw <= 0 ? 'Capacity undisclosed' : sizeNumber.format(mw < 1 ? mw * 1000 : mw) + (mw < 1 ? ' kW' : ' MW');
  }

  form.addEventListener('input', updatePreview);
  photo.addEventListener('change', () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    photoPreview = photo.files[0] ? URL.createObjectURL(photo.files[0]) : null;
    cover.src = photoPreview || originalPhoto;
    uploaded = undefined;
  });

  async function uploadRequest(path, body) {
    const prefix = new URL(form.getAttribute('action'), location.href).pathname.split('/admin/')[0];
    const response = await fetch(prefix + '/api/theme/upload' + path, {
      method: 'POST', headers: { 'content-type':'application/json' }, body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The photo could not be uploaded.');
    return result;
  }

  form.addEventListener('submit', async event => {
    const file = photo.files[0];
    if (!file || uploaded === file) return;
    event.preventDefault();
    const buttons = [...form.querySelectorAll('button[type=submit]')];
    buttons.forEach(button => { button.disabled = true; });
    const submitter = event.submitter;
    status.textContent = 'Uploading project photo…';
    try {
      const { id, uploadUrl } = await uploadRequest('', { name: file.name, type: file.type, size: file.size });
      const put = await fetch(uploadUrl, { method:'PUT', headers:{ 'content-type':file.type, 'x-upsert':'false' }, body:file });
      if (!put.ok) throw new Error('The photo upload failed. Try again.');
      const { url } = await uploadRequest('/finish', { id });
      form.elements.image.value = url;
      uploaded = file;
      status.textContent = 'Saving project…';
    } catch (error) {
      status.textContent = error.message || 'The photo upload failed.';
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
    if (uploaded === file) form.requestSubmit(submitter || undefined);
  });
}
