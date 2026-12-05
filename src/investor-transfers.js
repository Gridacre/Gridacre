const transfer = document.querySelector('[data-wallet-transfer]');

if (transfer) {
  const banks = document.getElementById('transfer-bank-picker');
  const years = document.getElementById('transfer-year-picker');
  const completed = document.querySelector('[data-transfer-completed]');
  const title = transfer.querySelector('[data-transfer-title]');
  const amount = transfer.querySelector('[data-transfer-amount]');
  const balance = transfer.querySelector('[data-transfer-balance]');
  const bankCurrent = transfer.querySelector('[data-bank-current]');
  const yearPicker = transfer.querySelector('[data-choose-year]');
  const error = transfer.querySelector('[data-transfer-error]');
  const reviewError = transfer.querySelector('[data-review-error]');
  const moneyAmount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const amountFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 });
  const isDemo = transfer.dataset.preview === 'true';
  let withdrawal = true;
  let bank = banks.querySelector('[data-bank-option]');
  let contributionYear;
  let cents;

  function money(value) {
    return moneyAmount.format(value / 100);
  }
  function step(current) {
    for (const panel of transfer.querySelectorAll('[data-transfer-step]')) panel.hidden = panel.dataset.transferStep !== current;
    transfer.scrollTop = 0;
  }
  function amountCents() {
    const input = amount.value.trim().replace(/,/g, '');
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(input)) return null;
    const [whole, fractional = ''] = input.split('.');
    return Number(whole) * 100 + Number(fractional.padEnd(2, '0'));
  }
  function start(kind) {
    withdrawal = kind === 'withdraw';
    transfer.dataset.kind = kind;
    title.textContent = withdrawal ? 'Withdraw money to your bank' : 'Select a contribution year, amount, and funding source';
    balance.hidden = !withdrawal;
    yearPicker.hidden = withdrawal;
    yearPicker.textContent = 'Choose contribution year +';
    contributionYear = null;
    amount.value = isDemo ? (withdrawal ? '10,000.00' : '1,000.00') : '';
    error.textContent = '';
    reviewError.textContent = '';
    step('amount');
    transfer.showModal();
  }
  for (const trigger of document.querySelectorAll('[data-start-transfer]')) {
    trigger.addEventListener('click', () => start(trigger.dataset.startTransfer));
  }
  transfer.querySelector('[data-choose-bank]').addEventListener('click', () => {
    for (const option of banks.querySelectorAll('[data-bank-option]')) option.setAttribute('aria-pressed', String(option === bank));
    banks.showModal();
  });
  for (const option of banks.querySelectorAll('[data-bank-option]')) {
    option.addEventListener('click', () => {
      bank = option;
      bankCurrent.replaceChildren(...[...option.firstElementChild.children].map(child => child.cloneNode(true)));
      banks.close();
    });
  }
  yearPicker.addEventListener('click', () => {
    for (const [index, option] of [...years.querySelectorAll('[data-year-option]')].entries()) {
      option.setAttribute('aria-pressed', String(contributionYear ? option.dataset.yearOption === contributionYear : index === 0));
    }
    years.showModal();
  });
  for (const option of years.querySelectorAll('[data-year-option]')) {
    option.addEventListener('click', () => {
      for (const button of years.querySelectorAll('[data-year-option]')) button.setAttribute('aria-pressed', String(button === option));
    });
  }
  years.querySelector('[data-year-confirm]').addEventListener('click', () => {
    contributionYear = years.querySelector('[data-year-option][aria-pressed="true"]').dataset.yearOption;
    yearPicker.textContent = 'Contribution year ' + contributionYear + ' ⌄';
    years.close();
  });
  amount.addEventListener('input', () => error.textContent = '');
  amount.addEventListener('blur', () => {
    const parsed = amountCents();
    if (parsed !== null) amount.value = amountFormat.format(parsed / 100);
  });

  transfer.querySelector('[data-transfer-review]').addEventListener('click', () => {
    cents = amountCents();
    if (!cents) {
      error.textContent = 'Enter an amount greater than $0.00.';
      amount.focus();
      return;
    }
    if (withdrawal && transfer.dataset.balance && cents > Number(transfer.dataset.balance)) {
      error.textContent = 'The amount exceeds your cash balance.';
      return;
    }
    if (!withdrawal && !contributionYear) {
      error.textContent = 'Choose a contribution year.';
      return;
    }
    if (!bank) {
      error.textContent = 'A payment provider must be connected before you can choose a bank.';
      return;
    }
    error.textContent = '';
    reviewError.textContent = '';
    transfer.querySelector('[data-review-amount]').textContent = money(cents);
    transfer.querySelector('[data-review-bank]').textContent = bank.dataset.bankName;
    transfer.querySelector('[data-review-year-row]').hidden = withdrawal;
    transfer.querySelector('[data-review-year]').textContent = contributionYear ?? '';
    step('review');
    transfer.querySelector('[data-transfer-back]').focus();
  });
  transfer.querySelector('[data-transfer-back]').addEventListener('click', () => {
    step('amount');
    amount.focus();
  });
  transfer.querySelector('[data-transfer-confirm]').addEventListener('click', () => {
    if (!isDemo || !completed || !cents) {
      reviewError.textContent = 'A connected payment provider is required to submit this transfer.';
      return;
    }
    transfer.close();
    completed.querySelector('[data-completed-amount]').textContent = money(cents);
    completed.showModal();
  });

  if (new URLSearchParams(location.search).get('transfer') === 'withdraw') start('withdraw');
}
