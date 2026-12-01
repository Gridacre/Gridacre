const investorMenu = document.querySelector('#investor-menu');
const investorPanel = document.querySelector('#investor-panel');
const panelBody = investorPanel?.querySelector('[data-investor-panel-body]');
let returnToMenu;

if (investorMenu && investorPanel && panelBody) {
  document.addEventListener('click', event => {
    const open = event.target.closest('[data-investor-menu]');
    const panel = event.target.closest('[data-investor-panel]');
    const close = event.target.closest('[data-investor-close]');
    if (open && !investorMenu.open) {
      investorMenu.showModal();
    } else if (panel) {
      const template = [...document.querySelectorAll('[data-investor-content]')]
        .find(item => item.dataset.investorContent === panel.dataset.investorPanel);
      if (!template) return;
      returnToMenu = investorMenu.open ? panel : null;
      if (investorMenu.open) investorMenu.close();
      investorPanel.dataset.panel = panel.dataset.investorPanel;
      panelBody.replaceChildren(template.content.cloneNode(true));
      const portfolio = panel.dataset.portfolio;
      if (portfolio) {
        const title = panelBody.querySelector('h2');
        title.textContent += ' · ' + portfolio;
      }
      investorPanel.showModal();
    } else if (close) {
      close.closest('dialog').close();
    } else if (event.target.closest('#investor-panel a')) {
      returnToMenu = null;
      investorPanel.close();
    } else if (event.target.closest('#investor-menu a')) {
      investorMenu.close();
    } else if (event.target === investorPanel || event.target === investorMenu) {
      const bounds = event.target.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) event.target.close();
    }
  });
  investorPanel.addEventListener('close', () => {
    if (!returnToMenu) return;
    investorMenu.showModal();
    returnToMenu.focus();
    returnToMenu = null;
  });
}
