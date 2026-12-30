// Static layers stay local. Several layers can share the same source.
export const layers = {
  weather:{de:'Wetter',en:'Weather',color:'#82e9fc',icon:'weather',remote:'weather',hint:'40'},
  water:{de:'Pegel',en:'Water levels',color:'#69aeff',icon:'water',remote:'water',hint:'DE'},
  quakes:{de:'Erdbeben',en:'Earthquakes',color:'#ff827b',icon:'quakes',remote:'quakes',hint:'24 h'},
  fires:{de:'Feuer',en:'Fires',color:'#ff9950',icon:'fires',remote:'events',hint:'14 d'},
  storms:{de:'Stürme',en:'Storms',color:'#eaa3ff',icon:'storms',remote:'events',hint:'14 d'},
  volcanoes:{de:'Vulkane',en:'Volcanoes',color:'#ff668d',icon:'volcanoes',remote:'events',hint:'42 d'},
  icebergs:{de:'Eisberge',en:'Icebergs',color:'#d2efff',icon:'icebergs',remote:'events',hint:'21 d'},
  iss:{de:'Raumstation',en:'Space station',color:'#ffe888',icon:'iss',remote:'iss',hint:'ISS'},
  aurora:{de:'Polarlicht',en:'Aurora',color:'#7df6ac',icon:'aurora',remote:'aurora',hint:'NOAA'},
  cams:{de:'Webcams', en:'Webcams', color:'#58e5d7', icon:'cams'},
  observatories:{de:'Sternwarten',en:'Observatories',color:'#b0a1ff',icon:'observatories'},
  sites:{de:'Welterbe',en:'World heritage',color:'#ffc36c',icon:'sites'}
};

export const names = (p,lang) => p.title==='Giza' && lang==='de' ? 'Gizeh' : p.title;
export const simplify = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ß','ss').trim();
export function searchPoints(points,query,lang) {
  // The layer shortcut enters its exact name. Keep a webcam mentioning
  // weather out of the list of station comparisons.
  const key=Object.keys(layers).find(k=>simplify(layers[k][lang])===simplify(query));
  if(key)return points.filter(p=>p.layer===key);
  const tokens=simplify(query).split(/\s+/);
  if(!tokens[0])return points;
  return points.filter(p=>{
    const row=simplify([p.title,names(p,lang),p.source,p.id,p.note?.[lang],p.river,p.value,
      layers[p.layer].de,layers[p.layer].en].join(' '));
    return tokens.every(token=>row.includes(token));
  });
}
export function formatPosition({lat,lon},lang) {
  return Math.abs(lat).toFixed(2)+'° '+(lat<0?'S':'N')+'   '+Math.abs(lon).toFixed(2)+'° '+(lon<0?'W':lang==='de'?'O':'E');
}
