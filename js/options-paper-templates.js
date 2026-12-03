(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./strategy-engine.js'),require('./options-paper-execution.js'));else root.IWSMPaperTemplates=factory(root.IWSMStrategy,root.IWSMPaperExecution);})(typeof globalThis!=='undefined'?globalThis:this,function(E,P){
'use strict';
function apply(d,s,{index,expiry,lots=1,atm}){
  const t=E.templates[index];
  if(!t)throw Error('Choose a strategy template.');
  const rows=d.byFrame.get(s.symbol+'|'+s.cursor)||[];
  const strikes=[...new Set(rows.filter(r=>r.expiry===expiry&&r.type!=='FUT').map(r=>r.strike))].sort((a,b)=>a-b);
  const spot=Number.isFinite(atm)?atm:d.spots.get(s.symbol+'|'+s.cursor);
  if(!strikes.length||!Number.isFinite(spot))throw Error('This template requires a matching underlying quote and listed strikes.');
  const atmIdx=strikes.reduce((best,k,idx)=>Math.abs(k-spot)<Math.abs(strikes[best]-spot)?idx:best,0);
  const base=strikes[atmIdx];
  const localDiffs=[];
  if(atmIdx>0)localDiffs.push(strikes[atmIdx]-strikes[atmIdx-1]);
  if(atmIdx+1<strikes.length)localDiffs.push(strikes[atmIdx+1]-strikes[atmIdx]);
  const fallbackStep=localDiffs.length?Math.min(...localDiffs):(strikes.length>1?Math.min(...strikes.slice(1).map((x,i)=>x-strikes[i])):NaN);
  const later=[...new Set(rows.filter(r=>r.type!=='FUT').map(r=>r.expiry))].sort().find(e=>e>expiry);
  const futExpiries=[...new Set(rows.filter(r=>r.type==='FUT'&&r.close>0).map(r=>r.expiry))].sort();
  const resolveFutExpiry=targetExp=>{
    if(futExpiries.includes(targetExp))return targetExp;
    return futExpiries.find(e=>e>=targetExp)||futExpiries[0]||targetExp;
  };
  let next=s;
  for(const [side,type,offset,multiple=1,extra=0] of t.legs){
    let ex=extra?later:expiry;
    if(!ex)throw Error('This calendar requires a later listed expiry at the same close.');
    if(type==='FUT')ex=resolveFutExpiry(ex);
    let targetStrike=0;
    if(type!=='FUT'){
      if(offset===0){
        targetStrike=base;
      } else {
        const idxTarget=atmIdx+offset;
        if(idxTarget>=0&&idxTarget<strikes.length){
          targetStrike=strikes[idxTarget];
        } else {
          if(!Number.isFinite(fallbackStep))throw Error('More listed strikes are required.');
          targetStrike=base+offset*fallbackStep;
        }
      }
    }
    next=P.order(d,next,{type,expiry:ex,strike:targetStrike,side,lots:lots*multiple,orderType:'market',note:t.name});
    const last=P.valuation(d,next).orders.at(-1);
    if(last.status!=='completed')throw Error(t.name+': '+(last.reason||'Exact quote unavailable')+'. No legs added.');
  }
  return next;
}
return {apply};
});
