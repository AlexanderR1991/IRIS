// Registry used by controls, markers, search, details and the source directory.
export const layers = {
  cams: {de:'Webcams', en:'Webcams', color:'#58e5d7', icon:'cams'},
  observatories: {de:'Sternwarten',en:'Observatories',color:'#b0a1ff',icon:'observatories'},
  sites: {de:'Welterbe',en:'World heritage',color:'#ffc36c',icon:'sites'},
  quakes: {de:'Erdbeben',en:'Earthquakes',color:'#ff827b',icon:'quakes',remote:true}
};

export const names = (p,lang) => p.id==='site-giza' && lang==='de' ? 'Gizeh' : p.title;
export const simplify = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export function searchPoints(points,query,lang) {
  const tokens=simplify(query).split(/\s+/);
  return points.filter(p=>{
    const row=simplify([p.title,names(p,lang),p.source,p.id,p.note?.[lang],
      layers[p.layer].de,layers[p.layer].en].join(' '));
    return tokens.every(token=>row.includes(token));
  });
}
export function formatPosition({lat,lon},lang) {
  return Math.abs(lat).toFixed(2)+'° '+(lat<0?'S':'N')+'   '+Math.abs(lon).toFixed(2)+'° '+(lon<0?'W':lang==='de'?'O':'E');
}
