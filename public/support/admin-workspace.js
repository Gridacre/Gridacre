(() => {
  const findDialog = () => document.querySelector('[data-admin-dialog]');
  const area = document.querySelector('.operations');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let pending;
  let opener;

  let entrance;
  function enter(dialog) {
    entrance?.cancel();
    if (reducedMotion.matches) return;
    entrance = dialog.animate([
      { transform: 'translateY(18px) scale(.86)', opacity: .55 },
      { transform: 'translateY(0) scale(1)', opacity: 1 }
    ], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' });
    entrance.id = 'admin-popup-enter';
  }

  function show(dialog) {
    if (!dialog?.showModal) return;
    dialog.removeAttribute('open');
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dialog.querySelector('[data-admin-close]').click();
    });
    dialog.showModal();
    enter(dialog);
  }

  let tabMotion;
  function changeProfileTab(profile, replacement) {
    const nav = profile.querySelector('.crm-segmented');
    const nextNav = replacement.querySelector('.crm-segmented');
    const track = profile.querySelector('.crm-tab-track');
    const incoming = replacement.querySelector('.crm-tab-page');
    const outgoing = track.firstElementChild;
    const marker = nav.querySelector('.crm-tab-highlight');
    const links = [...nav.querySelectorAll('a')];
    const oldIndex = links.findIndex(link => link.hasAttribute('aria-current'));
    const newIndex = [...nextNav.querySelectorAll('a')].findIndex(link => link.hasAttribute('aria-current'));
    const moving = outgoing && oldIndex !== newIndex && !reducedMotion.matches;

    nav.dataset.selectedTab = nextNav.dataset.selectedTab;
    links[oldIndex]?.removeAttribute('aria-current');
    links[newIndex]?.setAttribute('aria-current', 'page');
    if (!moving) {
      track.replaceChildren(incoming);
      return;
    }

    const direction = newIndex > oldIndex ? 1 : -1;
    // Smoothstep matches the approved clip, with both layers halfway over at 185 ms.
    const timing = { duration: 370, easing: 'cubic-bezier(.333333,0,.666667,1)', fill: 'both' };
    const translate = percent => ({ transform: `translateX(${percent}%)` });
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.inert = true;
    incoming.dataset.entering = direction > 0 ? 'right' : 'left';
    track.append(incoming);
    const slide = track.animate([translate(0), translate(direction * -100)], timing);
    const highlight = marker.animate([translate(oldIndex * 100), translate(newIndex * 100)], timing);
    const start = document.timeline.currentTime;
    if (start != null) slide.startTime = highlight.startTime = start;
    tabMotion = {
      done: slide.finished.catch(() => {}).then(() => {
        outgoing.remove();
        delete incoming.dataset.entering;
        slide.cancel();
        highlight.cancel();
      }),
      cancel() { slide.cancel(); highlight.cancel(); }
    };
  }

  function renderDialog(replacement, trigger) {
    const dialog = findDialog();
    if (dialog && replacement) {
      const profile = dialog.querySelector('[data-investor-profile]');
      const nextProfile = replacement.querySelector('[data-investor-profile]');
      if (profile && nextProfile && profile.dataset.investorProfile === nextProfile.dataset.investorProfile) {
        changeProfileTab(profile, nextProfile);
      } else {
        dialog.replaceChildren(...replacement.childNodes);
        dialog.scrollTop = 0;
        dialog.querySelector('h2')?.focus({ preventScroll: true });
        if (!trigger?.hasAttribute('data-admin-close')) enter(dialog);
      }
      return;
    }
    if (dialog) {
      tabMotion?.cancel();
      dialog.close();
      dialog.remove();
      opener?.focus({ preventScroll: true });
      opener = undefined;
    } else if (replacement && area) {
      area.append(replacement);
      show(replacement);
    }
  }

  function reportError() {
    const surface = findDialog()?.querySelector('.admin-dialog-content') || area;
    if (!surface) return;
    let message = surface.querySelector('[data-admin-load-error]');
    if (!message) {
      message = document.createElement('p');
      message.className = 'operations-alert';
      message.setAttribute('role', 'alert');
      message.setAttribute('data-admin-load-error', '');
      surface.prepend(message);
    }
    message.textContent = 'This record could not load. Try opening it again.';
  }

  function pagePath(url) {
    return url.pathname.replace(/(?:\/index)?\.html$/, '').replace(/\/$/, '') || '/';
  }

  async function loadDialog(url, trigger) {
    pending?.abort();
    const request = new AbortController();
    pending = request;
    trigger?.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(url, { signal: request.signal, headers: { accept: 'text/html' } });
      const destination = new URL(response.url || url, location.href);
      // Static hosts can redirect .html URLs to the same page without the extension.
      if (response.redirected && (destination.origin !== url.origin || pagePath(destination) !== pagePath(url) ||
          destination.search !== url.search)) {
        location.assign(destination);
        return;
      }
      if (!response.ok) throw new Error('Unable to load admin details');
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      await tabMotion?.done;
      if (request.signal.aborted) return;
      const replacement = doc.querySelector('[data-admin-dialog]');
      if (!replacement && trigger?.hasAttribute('data-admin-open')) throw new Error('Missing admin details');
      if (trigger) {
        const method = !findDialog() && replacement ? 'pushState' : 'replaceState';
        history[method](null, '', destination);
      }
      renderDialog(replacement, trigger);
    } catch (error) {
      if (!request.signal.aborted) reportError();
    } finally {
      trigger?.removeAttribute('aria-busy');
      if (pending === request) pending = undefined;
    }
  }

  show(findDialog());
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-admin-open],[data-admin-close]');
    if (!link?.href || event.defaultPrevented || event.button || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || !window.HTMLDialogElement?.prototype.showModal) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    event.preventDefault();
    if (!findDialog() && link.hasAttribute('data-admin-open')) opener = link;
    void loadDialog(url, link);
  }, true);

  window.addEventListener('popstate', () => void loadDialog(location.href));
})();
