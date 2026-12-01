const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollBehavior = reducedMotion ? 'auto' : 'smooth';

const rail = document.querySelector('[data-gallery]');
const galleryCards = [...rail.querySelectorAll('button')];
const photoDialog = document.querySelector('#photo-dialog');
const photo = photoDialog.querySelector('img');
const caption = photoDialog.querySelector('p');
let activePhoto = 0;

function showPhoto(index) {
  activePhoto = (index + galleryCards.length) % galleryCards.length;
  const card = galleryCards[activePhoto];
  photo.src = card.querySelector('img').src;
  caption.textContent = card.textContent.trim();
  if (!photoDialog.open) photoDialog.showModal();
}
galleryCards.forEach((card, index) => card.addEventListener('click', () => showPhoto(index)));
document.querySelectorAll('[data-gallery-move]').forEach(button => button.addEventListener('click', () => {
  rail.scrollBy({ left: Number(button.dataset.galleryMove) * (galleryCards[0].offsetWidth + 9), behavior: scrollBehavior });
}));
photoDialog.querySelectorAll('[data-photo-move]').forEach(button => button.addEventListener('click', () => showPhoto(activePhoto + Number(button.dataset.photoMove))));
photoDialog.querySelector('.close').addEventListener('click', () => photoDialog.close());
photoDialog.addEventListener('click', event => { if (event.target === photoDialog) photoDialog.close(); });
photoDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(activePhoto - 1);
  if (event.key === 'ArrowRight') showPhoto(activePhoto + 1);
});

const timelineMore = document.querySelector('.timeline-more');
const extraTimeline = [...document.querySelectorAll('.timeline li[hidden]')];
timelineMore.addEventListener('click', () => {
  const expanded = timelineMore.getAttribute('aria-expanded') === 'true';
  extraTimeline.forEach(item => {
    item.hidden = expanded;
    if (!expanded) item.classList.add('shown');
  });
  timelineMore.setAttribute('aria-expanded', String(!expanded));
  timelineMore.textContent = expanded ? 'See More' : 'See Less';
});
