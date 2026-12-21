export const longPageStyle = `
  @page {
    size: A4 portrait;
    margin: 12mm 12mm 28mm 12mm !important;
  }

  html,
  body {
    background: #ffffff !important;
  }

  .pdf-document--long {
    padding: 0 !important;
  }

  .pdf-document--long .pdf-long-sheet {
    display: block !important;
    width: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: transparent !important;
  }

  .pdf-document--long .pdf-long-sheet::before {
    display: none !important;
  }

  .pdf-document--long .pdf-section,
  .pdf-document--long .pdf-long-section {
    display: block !important;
    border: 0 !important;
    background: transparent !important;
    padding: 0 !important;
    margin: 0 0 4mm !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }

  .pdf-document--long .pdf-experience-list,
  .pdf-document--long .pdf-skill-list,
  .pdf-document--long .pdf-education-list {
    display: block !important;
    break-inside: auto !important;
    page-break-inside: auto !important;
  }

  .pdf-document--long .pdf-section__header {
    display: block !important;
    break-after: avoid !important;
    page-break-after: avoid !important;
  }

  .pdf-document--long .pdf-long-entry,
  .pdf-document--long .pdf-experience-card,
  .pdf-document--long .pdf-skill-card,
  .pdf-document--long .pdf-education-card {
    display: block !important;
    width: auto !important;
    height: auto !important;
    min-height: 0 !important;
    margin: 0 0 3.6mm !important;
    border: 0 !important;
    background: transparent !important;
    padding: 0 0 3mm !important;
    border-bottom: 1px solid rgba(22, 32, 51, 0.12) !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
`;
