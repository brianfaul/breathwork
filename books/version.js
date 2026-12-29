// Change this date whenever a PDF in /pdf/ is replaced, so every phone fetches the new copy.
// Keep the PDF file names the same: the page links never change.
window.BOOKS_VERSION = '2026-12-29b';
window.BOOK_FILES = {
  1: { title: "Service User's Manual to Sobriety", file: 'pdf/Service-Users-Manual-to-Sobriety.pdf' },
  2: { title: 'A Family Guide to Recovery', file: 'pdf/A-Family-Guide-to-Recovery.pdf' },
  3: { title: 'A Light for Each Day', file: 'pdf/A-Light-for-Each-Day.pdf' },
  // Book 1 with the space for the foreword. Not linked from the page: read.html?book=foreword&page=5
  foreword: { title: "Service User's Manual to Sobriety", file: 'pdf/Service-Users-Manual-to-Sobriety-foreword-copy.pdf' },
  // Has its own pages in /science-of-recovery-book/. Its printed page numbers count the cover.
  recovery: { title: 'The Science of Recovery', file: '../science-of-recovery-book/The-Science-of-Recovery.pdf', behind: 0 },
  // Has its own pages in /science-of-addiction-book/. Page 1 is the 15th page of the file; the pages before it are numbered i, ii, iii, starting at the 3rd.
  addiction: { title: 'The Science of Addiction, Trauma and Recovery', file: '../science-of-addiction-book/The-Science-of-Addiction-Trauma-and-Recovery.pdf', behind: 14, romanBehind: 2 },
  // Has its own pages in /training-manual/. Numbered like the addiction book. Made from the print file v106, trimmed to A5, with the table on page 96 repaired.
  manual: { title: 'Integrated Behavioural Change Training Manual', file: '../training-manual/Integrated-Behavioural-Change-Training-Manual.pdf', behind: 14, romanBehind: 2 },
  // Has its own pages in /the-map-i-never-had/. The public edition: its page 2 differs from the private one, and the pictures on pages 252 and 254 are sharp. Its page numbers count the cover.
  map: { title: 'The Map I Never Had', file: '../the-map-i-never-had/The-Map-I-Never-Had.pdf', behind: 0 }
};
