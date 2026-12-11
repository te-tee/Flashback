// Unambiguous dates for a global audience: "2 Dec 2026", never "02/12/2026".
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** "/at/2026-11-20" → ISO noon that day (inside the day in every timezone); anything else → null. */
export const atFromPath = (pathname) => {
  const m = String(pathname ?? '').match(/\/at\/(\d{4}-\d{2}-\d{2})\/?$/);
  return m && !Number.isNaN(Date.parse(m[1])) ? `${m[1]}T12:00:00.000Z` : null;
};
