const paths = {
  search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  layers:'<path d="M2 7 12 2l10 5-10 5-10-5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
  github:'<path d="M9 22v-3.1c-4.1 1.15-4.1-1.9-5.8-2.4m12 5.5v-4c0-1-.25-1.5-.8-2 2.9-.3 5.9-1.45 5.9-6.45A5 5 0 0 0 19 6a5.3 5.3 0 0 0-.1-3.8S17.8 1.8 15 3.6a13.6 13.6 0 0 0-6 0C6.2 1.8 5.1 2.2 5.1 2.2A5.3 5.3 0 0 0 5 6a5 5 0 0 0-1.3 3.55c0 5 3 6.15 5.9 6.45-.5.45-.75 1.05-.75 2v3.8"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.15"/>',
  cams:'<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-3v10l-6-3"/>',
  observatories:'<path d="m3 11 13-7 3 6-14 5-2-4Zm13-8 4 8M7 9l2 4m3 0-4 8m5-8 4 8M2 12l1 3"/>',
  sites:'<path d="m2 9 10-6 10 6H2Zm3 3v6m4.6-6v6m4.8-6v6m4.6-6v6M2 21h20"/>',
  quakes:'<path d="M1 12h5l3-9 5 18 3-9h6"/>',
  globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>',
  grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
  moon:'<path d="M20.9 14.5A9.4 9.4 0 0 1 9.5 3.1a9.3 9.3 0 1 0 11.4 11.4Z"/>',
  rotate:'<path d="M17 8c3 .8 5 2.2 5 4 0 2.8-4.5 5-10 5S2 14.8 2 12c0-2.5 4-4.7 11-5M10 4l3 3-3 3"/>',
  reload:'<path d="M20 6v5h-5m5-.5a8.3 8.3 0 1 0-1 6"/>',
  cross:'<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="1"/>',
  center:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="3"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',up:'<path d="m6 15 6-6 6 6"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
  right:'<path d="m9 6 6 6-6 6"/>',external:'<path d="M6 18 18 6M6 6h12v12"/>'
};
export function icon(name) {
  const box = document.createElement('span');
  box.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
  return box.firstChild;
}
