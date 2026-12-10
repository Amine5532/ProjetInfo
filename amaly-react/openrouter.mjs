import fs from 'node:fs';
export const template = `# OpenRouter - choisir les deux modeles (identifiant fournisseur/modele)
# Cle commune facultative ; les cles specifiques sont prioritaires.
OPENROUTER_API_KEY=
ASSISTANT_API_KEY=
ASSISTANT_MODEL=
QUIZ_API_KEY=
QUIZ_MODEL=
`;
export function settingsFor(text,quiz){
 const entries=text.split(/\r?\n/).map(line=>line.trim()).filter(line=>line&&!line.startsWith('#')&&line.includes('='));
 const settings=Object.fromEntries(entries.map(line=>{const i=line.indexOf('=');return [line.slice(0,i).trim(),line.slice(i+1).trim().replace(/^(["'])(.*)\1$/,'$2')];}));
 const prefix=quiz?'QUIZ':'ASSISTANT';
 const key=settings[prefix+'_API_KEY']||settings.OPENROUTER_API_KEY;
 const model=settings[prefix+'_MODEL'];
 if(!key)throw Error(`Renseigne ${prefix}_API_KEY ou OPENROUTER_API_KEY dans cles-api.txt.`);
 if(!model||!model.includes('/'))throw Error(`Renseigne ${prefix}_MODEL avec l’identifiant OpenRouter fournisseur/modele dans cles-api.txt.`);
 return {key,model};
}
export async function askOpenRouter(config,quiz,messages,fetcher=fetch){
 const {key,model}=settingsFor(fs.readFileSync(config,'utf8'),quiz);
 const response=await fetcher('https://openrouter.ai/api/v1/chat/completions',{method:'POST',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','X-Title':'AMALY'},body:JSON.stringify({model,messages})});
 if(!response.ok){
 let details={};try{details=await response.json();}catch{}
 throw Error(openRouterError(response.status,details,response.headers?.get('retry-after')));
}
 const result=await response.json();const answer=result.choices?.[0]?.message?.content;
 if(result.error||typeof answer!=='string'||!answer.trim())throw Error('OpenRouter n’a pas renvoyé de réponse textuelle. Réessaie ou choisis un autre modèle.');
 return answer;
}

export function openRouterError(status,details={},retryAfter=null){
 if(status===429){
  const source=String(details.error?.metadata?.limit_source||'');
  const text=String(details.error?.message||'')+' '+String(details.error?.metadata?.raw||'');
  if(/per_day|per.day|per-day|daily|day limit/i.test(source+' '+text))return 'Le quota quotidien OpenRouter du modèle gratuit est atteint. Attends son renouvellement ; renvoyer la question maintenant ne débloquera pas le quota.';
  if(/upstream|shared_pool|provider/i.test(source+' '+text))return 'Le fournisseur du modèle est temporairement saturé. Réessaie plus tard. Ce blocage peut arriver même avec très peu de questions.';
  const seconds=Number(retryAfter);
  const wait=Number.isFinite(seconds)&&seconds>0?Math.ceil(seconds):null;
  if(/per_minute|per.min|per-min/i.test(source+' '+text))return 'La limite de demandes par minute OpenRouter est atteinte. '+(wait?'Réessaie dans '+wait+' secondes.':'Attends une minute avant de réessayer.');
  return 'OpenRouter limite actuellement les demandes : quota gratuit ou fournisseur saturé. '+(wait?'Réessaie dans '+wait+' secondes.':'Vérifie ton utilisation sur OpenRouter ou réessaie plus tard.');
 }
 return ({401:'Clé OpenRouter invalide.',402:'Crédit OpenRouter insuffisant ou plafond de la clé atteint.',404:'Ce modèle OpenRouter est indisponible. Vérifie son identifiant.'})[status]||'OpenRouter a refusé la demande. Vérifie le modèle et sa disponibilité.';
}
