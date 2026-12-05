const referenceQuestions = {
  'Investing with Gridacre': [
    ['What am I actually buying when I invest?', 'You purchase shares in a renewable energy portfolio. The portfolio owns or finances energy infrastructure projects and distributes cash generated after operating expenses.'],
    ['What is the investment minimum?', 'The public website lists a $100 minimum for eligible investments.'],
    ['How do I earn a return on my investment?', 'Operating projects generate revenue by selling electricity. Net cash is distributed to shareholders according to their ownership, and share prices can change over time.'],
    ['Can I buy Gridacre stock?', 'Gridacre offers investments in individual infrastructure portfolios. Its public offerings give eligible investors shares in those portfolios.'],
    ['Who can invest with Gridacre?', 'Eligibility depends on the offering, residency, and account type. The individual offering documents provide the applicable requirements.'],
    ['How often does Gridacre pay dividends?', 'Gridacre describes distributions as monthly for its operating portfolios.'],
    ['How are my returns calculated?', 'Internal rate of return accounts for the timing of investments and distributions, as well as changes in share value.'],
    ['How do you determine a share price?', 'Gridacre publishes a valuation methodology that factors in cash flows, project estimates, and prior investments.'],
    ['What is an accredited investor?', 'Accredited status is defined by SEC criteria, including certain income, asset, and professional qualification thresholds.'],
    ['Are Gridacre investments registered with the SEC?', 'Offering structure varies by portfolio. Eligible offering documents and public filings appear on the corresponding investment page.']
  ],
  'Accounts and liquidity': [
    ['Can I invest through an IRA?', 'View the Gridacre IRA page for its retirement investing options and account details.'],
    ['When can I sell shares?', 'Portfolio offering terms govern holding periods, early exits, and the availability of buyers. Check the Liquidity page for the process.'],
    ['How can I learn more about portfolio performance?', 'The Performance page shows Gridacre’s published historical return information. Each portfolio page provides more detail about that offering.']
  ]
};

function renderFaq() {
  const sections = Object.entries(referenceQuestions).map(([group, questions]) =>
    '<section class="faq-group reveal"><h2>' + escapeReference(group) + '</h2><div class="faq-questions">' +
    questions.map(([question, answer]) => '<details class="reference-accordion"><summary>' +
      escapeReference(question) + '</summary><div><p>' + escapeReference(answer) + '</p></div></details>').join('') + '</div></section>');
  return '<section class="reference-catalog faq-page"><h1 class="reveal">Frequently Asked Questions</h1>' +
    sections.join('') + '<p class="intro-text"><a class="text-link" href="/liquidity">Read about liquidity</a> · <a class="text-link" href="/performance">See performance</a></p></section>';
}
