/** Shared, public JSON clients only. No user coordinates or credentials. */
export async function fetchJSON(url, signal, limit=15000) {
  const timeout=AbortSignal.timeout(limit);
  const response=await fetch(url,{
    signal: signal ? AbortSignal.any([signal,timeout]) : timeout,
    credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store'
  });
  if(!response.ok)throw new Error('HTTP '+response.status);
  return response.json();
}
