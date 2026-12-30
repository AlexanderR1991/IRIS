/** Public clients. No credentials. Only the explicit Photon search submits a query. */
export async function fetchJSON(url, signal, limit=15000) {
  const timeout=AbortSignal.timeout(limit);
  const response=await fetch(url,{
    signal: signal ? AbortSignal.any([signal,timeout]) : timeout,
    credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'
  });
  if(!response.ok)throw new Error('HTTP '+response.status);
  return response.json();
}

export async function fetchXML(url){
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(13000)});
  if(!r.ok||Number(r.headers.get('content-length'))>1800000)throw Error('feed unavailable');
  return r.text();
}
