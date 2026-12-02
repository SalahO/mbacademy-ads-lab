/* MBAcademy Ads Lab — simulateur de rentabilité publicitaire */
(() => {
const KEY = 'calibre-ads-v1';
const PALETTE = ['var(--accent)','var(--v2)','var(--v3)','var(--v4)'];
const uid = () => Math.random().toString(36).slice(2,8);
const num = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : 0; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function defaults(){
  const ex = {
    'cA|a1|kA':[182,20100,322,7],'cA|a1|kB':[176,19400,233,5],
    'cA|a2|kA':[190,21800,340,7],'cA|a2|kB':[171,18900,215,4],
    'cB|a1|kA':[185,20500,330,12],'cB|a1|kB':[179,19800,241,9],
    'cB|a2|kA':[188,21000,345,13],'cB|a2|kB':[174,19200,226,8]
  };
  const data = {};
  for (const k in ex){ const [spend,imp,clicks,conv] = ex[k]; data[k] = {spend,imp,clicks,conv,rev:''}; }
  return {
    cfg:{devise:'€',aov:59,marge:65,fraisCmd:6,paiement:2.5,retours:5,profitCible:10,
         cpm:9,ctr:1.4,cvr:2.5,budgetJour:120,scaleDeg:15,
         confiance:95,puissance:80,mde:30,minConv:5,killMult:2},
    campagnes:[{id:'cA',nom:'Campagne A',lp:'LP A'},{id:'cB',nom:'Campagne B',lp:'LP B'}],
    audiences:[{id:'a1',nom:'Audience 1'},{id:'a2',nom:'Audience 2'}],
    creas:[{id:'kA',nom:'Créa A'},{id:'kB',nom:'Créa B'}],
    data, exemple:true,
    ui:{tab:'dashboard',dash:{liftLP:30,liftCrea:20},metrics:{campagne:'cvr',crea:'ctr',audience:'cpi'},sim:{cell:'reco',budget:150,jours:30}}
  };
}
const KEY2 = 'mba-adslab-v3';
function fixUi(p){ p.ui=Object.assign(defaults().ui,p.ui||{}); p.ui.dash=Object.assign({liftLP:30,liftCrea:20},p.ui.dash||{}); p.cfg=Object.assign(defaults().cfg,p.cfg||{}); }
function loadStore(){
  try { const st=JSON.parse(localStorage.getItem(KEY2)); if(st&&Array.isArray(st.projects)&&st.projects.length) return st; } catch(e){}
  let old=null; try { old=JSON.parse(localStorage.getItem(KEY)); } catch(e){}
  const p=(old&&old.cfg&&old.campagnes)?old:defaults();
  p.id='p'+uid(); p.nom=p.nom||'Projet exemple'; p.produit=p.produit||'Produit e-commerce'; p.notes=p.notes||''; p.updated=Date.now();
  return {current:p.id,tab:'dashboard',projects:[p]};
}
let STORE=loadStore(); STORE.projects.forEach(fixUi);
let S=STORE.projects.find(p=>p.id===STORE.current)||STORE.projects[0];

/* ---------- synchronisation avec le serveur (compte connecté) ---------- */
const CSRF=document.querySelector('meta[name="csrf-token"]')?.content||'';
const SERVER=!!CSRF;
let syncTimer=null, syncing=false, pending=false;
function setSaveState(cls,txt){ const el=document.getElementById('save-state'); if(el){ el.className='save-state '+cls; el.textContent=txt; } }
function cacheLocal(){ try { localStorage.setItem(KEY2, JSON.stringify(STORE)); } catch(e){} }
function save(touch=true){
  if(touch) S.updated=Date.now(); STORE.current=S.id; cacheLocal();
  if(SERVER){ setSaveState('wait','Enregistrement…'); clearTimeout(syncTimer); syncTimer=setTimeout(pushStore,700); }
}
async function pushStore(){
  if(syncing){ pending=true; return; }
  syncing=true;
  try{
    const r=await fetch('api.php',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':CSRF},body:JSON.stringify(STORE)});
    if(r.status===401){ setSaveState('err','Session expirée'); location.href='login.php'; return; }
    if(!r.ok) throw new Error('HTTP '+r.status);
    setSaveState('ok','Enregistré');
  }catch(e){
    setSaveState('err','Non enregistré, nouvel essai…'); clearTimeout(syncTimer); syncTimer=setTimeout(pushStore,5000);
  }finally{
    syncing=false; if(pending){ pending=false; pushStore(); }
  }
}
async function pullStore(){
  try{
    const r=await fetch('api.php',{credentials:'same-origin',cache:'no-store'});
    if(r.status===401){ location.href='login.php'; return; }
    const j=await r.json();
    if(j.store && Array.isArray(j.store.projects) && j.store.projects.length){
      STORE=j.store; STORE.projects.forEach(fixUi);
      S=STORE.projects.find(p=>p.id===STORE.current)||STORE.projects[0];
      cacheLocal(); setSaveState('ok','Synchronisé');
    } else {
      await pushStore(); // premier lancement : les projets du navigateur partent sur le serveur
    }
  }catch(e){ setSaveState('err','Hors ligne : copie locale'); }
}
window.addEventListener('beforeunload',e=>{ if(SERVER&&(syncTimer||syncing)&&document.getElementById('save-state')?.classList.contains('wait')){ e.preventDefault(); e.returnValue=''; } });
document.addEventListener('submit',e=>{ if(e.target.id==='logout-form'){ try { localStorage.removeItem(KEY2); } catch(err){} } });

/* ---------- format ---------- */
const nf = (d=0) => new Intl.NumberFormat('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
const CURRENCIES = [['€','Euro'],['$','Dollar'],['£','Livre']];
const PREFIX_CUR = ['$','£'];
const money = (v,d) => {
  if(v==null||!isFinite(v)) return '—';
  const cur=S.cfg.devise||'€', txt=nf(d ?? (Math.abs(v)>=1000?0:2)).format(Math.abs(v));
  return PREFIX_CUR.includes(cur) ? (v<0?'-':'')+cur+txt : (v<0?'-':'')+txt+'\u202f'+cur;
};
const curPicker = () => `<div class="cur-pick" role="group" aria-label="Devise">${CURRENCIES.map(([c,l])=>`<button type="button" data-cur="${c}" aria-pressed="${S.cfg.devise===c}" title="${l}">${c}</button>`).join('')}</div>`;
const pct = (v,d=2) => v==null||!isFinite(v) ? '—' : nf(d).format(v*100)+' %';
const int = v => v==null||!isFinite(v) ? '—' : nf(0).format(v);
const x2 = v => v==null||!isFinite(v) ? '—' : nf(2).format(v)+'×';
const signMoney = v => v==null||!isFinite(v) ? '—' : `<span class="${v>=0?'pos':'neg'}">${v>0?'+':''}${money(v)}</span>`;

/* ---------- stats ---------- */
function erf(x){const t=1/(1+0.3275911*Math.abs(x));const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);return x>=0?y:-y;}
const Phi = z => 0.5*(1+erf(z/Math.SQRT2));
function probit(p){let lo=-10,hi=10;for(let i=0;i<70;i++){const m=(lo+hi)/2;if(Phi(m)<p)lo=m;else hi=m;}return (lo+hi)/2;}
function ztest(x1,n1,x2,n2){
  if(!n1||!n2) return null;
  const p1=x1/n1,p2=x2/n2,p=(x1+x2)/(n1+n2),se=Math.sqrt(p*(1-p)*(1/n1+1/n2));
  if(!se) return {p1,p2,conf:0};
  const z=(p1-p2)/se; return {p1,p2,conf:1-2*(1-Phi(Math.abs(z)))};
}
function sampleSize(p1,p2){
  const c=S.cfg; if(!(p1>0&&p2>0&&p1<1&&p2<1)||p1===p2) return Infinity;
  const za=probit(1-(1-c.confiance/100)/2), zb=probit(c.puissance/100), pb=(p1+p2)/2;
  return Math.ceil((za*Math.sqrt(2*pb*(1-pb))+zb*Math.sqrt(p1*(1-p1)+p2*(1-p2)))**2/(p2-p1)**2);
}

/* ---------- économie ---------- */
function eco(){
  const c=S.cfg;
  const netFactor=(1-c.retours/100)*c.marge/100-c.paiement/100;
  const cpaBE=c.aov*netFactor-c.fraisCmd;
  const cpaCible=cpaBE-c.aov*c.profitCible/100;
  return {netFactor,cpaBE,cpaCible,roasBE:cpaBE>0?c.aov/cpaBE:Infinity,roasCible:cpaCible>0?c.aov/cpaCible:Infinity,margeUnit:c.aov*netFactor-c.fraisCmd};
}
const blank = () => ({spend:'',imp:'',clicks:'',conv:'',rev:''});
function base(r){ const conv=num(r.conv); return {spend:num(r.spend),imp:num(r.imp),clicks:num(r.clicks),conv,rev:(r.rev===''||r.rev==null)?conv*S.cfg.aov:num(r.rev)}; }
function derive(m){
  const c=S.cfg,d={...m};
  d.ctr=m.imp?m.clicks/m.imp:null; d.cpc=m.clicks?m.spend/m.clicks:null; d.cpm=m.imp?m.spend/m.imp*1000:null;
  d.cvr=m.clicks?m.conv/m.clicks:null; d.cpa=m.conv?m.spend/m.conv:null; d.roas=m.spend?m.rev/m.spend:null;
  d.profit=m.rev*((1-c.retours/100)*c.marge/100-c.paiement/100)-m.conv*c.fraisCmd-m.spend;
  return d;
}
const isOn = x => x.statut!=='pause';
const CA = () => S.campagnes.filter(isOn), AU = () => S.audiences.filter(isOn), CR = () => S.creas.filter(isOn);
function cells(){
  const out=[];
  for(const c of CA()) for(const a of AU()) for(const k of CR()){
    const key=`${c.id}|${a.id}|${k.id}`; out.push({key,campagne:c,audience:a,crea:k,raw:S.data[key]||blank()});
  }
  return out;
}
function agg(list){ const t={spend:0,imp:0,clicks:0,conv:0,rev:0}; for(const x of list){const m=base(x.raw); for(const f in t) t[f]+=m[f];} return derive(t); }
function status(d){
  const c=S.cfg,e=eco();
  if(!d.spend) return {cls:'mute',txt:'Pas de données'};
  if(d.conv<c.minConv){
    if(d.conv===0 && d.spend>=c.killMult*e.cpaCible) return {cls:'bad',txt:'Couper'};
    if(d.cpa!=null && d.cpa>e.cpaBE*1.5 && d.spend>=c.killMult*e.cpaCible) return {cls:'bad',txt:'Couper'};
    return {cls:'mute',txt:'En test'};
  }
  if(d.cpa<=e.cpaCible) return {cls:'good',txt:'Scaler'};
  if(d.cpa<=e.cpaBE) return {cls:'warn',txt:'Optimiser'};
  return {cls:'bad',txt:'Couper'};
}
const pill = s => `<span class="pill p-${s.cls}">${s.txt}</span>`;
const colorOf = (list,id) => PALETTE[Math.max(0,list.findIndex(x=>x.id===id))%PALETTE.length];

/* ---------- tabs ---------- */
const view = document.getElementById('view');
function setTab(t){
  STORE.tab=t; save(false);
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t?'true':'false'));
  ({projets:renderProjets,dashboard:renderDash,calibrage:renderCalib,structure:renderStructure,budget:renderBudget,resultats:renderResults,analyse:renderAnalyse}[t]||renderDash)();
}
document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]'); if(b) setTab(b.dataset.tab);});
const exempleBanner = () => S.exemple ? `<div class="banner"><b>Données d'exemple.</b> Les résultats affichés sont fictifs. Saisissez vos chiffres dans l'onglet Résultats ou videz-les depuis le Calibrage.</div>` : '';

/* ================= CALIBRAGE ================= */
const GROUPS = [
  {t:'Économie du produit',n:'Ce que rapporte une vente, une fois tout payé.',f:[
    ['aov','Panier moyen (AOV)','cur'],['marge','Marge brute','%'],['fraisCmd','Frais par commande (livraison, préparation)','cur'],
    ['paiement','Frais de paiement','%'],['retours','Retours et remboursements','%'],['profitCible','Profit net visé sur le CA','%']]},
  {t:'Hypothèses média',n:'Vos repères avant le test. Mettez vos chiffres historiques si vous en avez.',f:[
    ['cpm','CPM estimé','cur'],['ctr','CTR estimé','%'],['cvr','Conversion LP estimée','%'],
    ['budgetJour','Budget quotidien total','cur'],['scaleDeg','Hausse du CPA quand on scale','%']]},
  {t:'Règles du test A/B',n:'Exigence statistique et règles de décision par cellule (campagne × audience × créa).',f:[
    ['confiance','Niveau de confiance','%'],['puissance','Puissance statistique','%'],['mde','Écart minimum à détecter (relatif)','%'],
    ['minConv','Ventes minimum avant de juger','vente(s)'],['killMult','Coupe si dépense > N × CPA cible sans vente','×']]}
];
function field([k,l,u]){
  return `<div class="field"><label for="cfg-${k}">${l}</label><div class="inp"><input id="cfg-${k}" type="number" step="any" inputmode="decimal" data-cfg="${k}" value="${esc(S.cfg[k])}"><span>${u==='cur'?esc(S.cfg.devise):u}</span></div></div>`;
}
function seuilsHTML(){
  const e=eco(),c=S.cfg;
  const warn = e.cpaBE<=0 ? `<div class="banner" style="background:var(--bad-soft)"><b style="color:var(--bad)">Produit non rentable en publicité.</b> Avec ces paramètres, une vente ne couvre pas ses coûts même à CPA nul.</div>` : '';
  return `${warn}
  <div class="seuil"><div class="lbl">Marge par vente<small>avant publicité</small></div><b>${money(e.margeUnit)}</b></div>
  <div class="seuil"><div class="lbl">CPA break-even<small>au-delà, chaque vente perd de l'argent</small></div><b>${money(e.cpaBE)}</b></div>
  <div class="seuil"><div class="lbl">ROAS break-even<small>CA / dépense minimum</small></div><b>${x2(e.roasBE)}</b></div>
  <div class="seuil"><div class="lbl">CPA cible<small>pour ${nf(1).format(c.profitCible)} % de profit net</small></div><b class="pos">${money(e.cpaCible)}</b></div>
  <div class="seuil"><div class="lbl">ROAS cible</div><b class="pos">${x2(e.roasCible)}</b></div>`;
}
function renderCalib(){
  view.innerHTML = `
  <div class="intro"><div><h2>Calibrage</h2><p class="muted">Réglez l'économie du produit, vos hypothèses média et la structure du test. Tous les calculs des autres onglets en dépendent.</p></div>
    <div class="field"><span class="small muted" style="font-weight:500">Devise</span>${curPicker()}</div></div>
  <div class="grid2">
    <div class="stack">
      ${GROUPS.map(g=>`<section class="panel"><div class="panel-h"><h3>${g.t}</h3><p class="note">${g.n}</p></div><div class="fields">${g.f.map(field).join('')}</div></section>`).join('')}
      <section class="panel"><div class="panel-h"><h3>Structure du test</h3><button class="btn" data-tab-go="structure">Gérer campagnes, audiences et créas</button></div>
        <p class="note">${CA().length} campagne(s) × ${AU().length} audience(s) × ${CR().length} créa(s) actives = ${CA().length*AU().length*CR().length} cellules testées.</p></section>
      <section class="panel"><div class="panel-h"><h3>Données</h3><p class="note">Les données restent dans ce navigateur. Copiez l'export pour les garder ou les transférer.</p></div>
        <div class="row"><button class="btn" id="btn-export">Copier l'export JSON</button><button class="btn" id="btn-import">Importer un JSON</button>
          <button class="btn danger" data-confirm="clear">Vider les résultats</button><button class="btn danger" data-confirm="reset">Revenir à l'exemple</button></div>
        <div id="io" hidden><textarea class="txt" id="io-text" spellcheck="false"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="io-go" hidden>Importer</button><span class="small muted" id="io-msg"></span></div></div>
      </section>
    </div>
    <aside class="panel seuils"><h3>Vos seuils de rentabilité</h3><div id="seuils">${seuilsHTML()}</div></aside>
  </div>`;
}

/* ================= BUDGET ================= */
function plan(mdeOverride){
  const c=S.cfg,e=eco(),mde=(mdeOverride??c.mde)/100;
  const ctr=c.ctr/100,cvr=c.cvr/100,cpc=ctr?c.cpm/(1000*ctr):Infinity,cpa=cvr?cpc/cvr:Infinity;
  const nCamp=CA().length,nCrea=CR().length,nCells=nCamp*AU().length*nCrea;
  const nLP=sampleSize(cvr,cvr*(1+mde)), budgetLP=nLP*nCamp*cpc;
  const nCr=sampleSize(ctr,ctr*(1+mde)), budgetCr=nCr*nCrea*c.cpm/1000;
  const budgetTerrain=nCells*c.killMult*Math.max(e.cpaCible,0);
  const reco=Math.max(budgetLP,budgetCr,budgetTerrain);
  return {cpc,cpa,nLP,budgetLP,nCr,budgetCr,budgetTerrain,reco,nCells,jours:c.budgetJour?reco/c.budgetJour:Infinity};
}
function outcome(budget,cpa){
  const c=S.cfg; const conv=cpa?budget/cpa:0; const rev=conv*c.aov;
  return derive({spend:budget,imp:budget/c.cpm*1000,clicks:0,conv,rev});
}
function renderBudget(){
  const c=S.cfg,e=eco(),p=plan();
  const rentable = p.cpa<=e.cpaCible?{cls:'good',txt:'Rentable avec marge'}:p.cpa<=e.cpaBE?{cls:'warn',txt:'Juste rentable'}:{cls:'bad',txt:'Non rentable'};
  const scen=[['Pessimiste',0.6],['Réaliste',1],['Optimiste',1.4]].map(([n,f])=>{const o=outcome(p.reco,p.cpa/f);return `<tr><td>${n}</td><td class="n">${pct(c.cvr/100*f)}</td><td class="n">${money(p.cpa/f)}</td><td class="n">${nf(1).format(o.conv)}</td><td class="n">${money(o.rev)}</td><td class="n">${x2(o.roas)}</td><td class="n">${signMoney(o.profit)}</td></tr>`}).join('');
  const sens=[15,20,30,40,50].map(m=>{const q=plan(m);return `<tr${m===c.mde?' class="total"':''}><td>${m} %</td><td class="n">${int(q.nLP)}</td><td class="n">${money(q.budgetLP,0)}</td><td class="n">${money(q.reco,0)}</td><td class="n">${isFinite(q.jours)?nf(0).format(Math.ceil(q.jours))+' j':'—'}</td></tr>`}).join('');
  const perCellDay=c.budgetJour/p.nCells;
  const tree=CA().map((cp,i)=>`<div class="tree-c" style="--c:${PALETTE[i%PALETTE.length]}"><div class="tree-row"><b>${esc(cp.nom)} <span class="muted small">→ ${esc(cp.lp)}</span></b><span class="num">${money(perCellDay*AU().length*CR().length)}/j</span></div>
    ${AU().map(a=>`<div class="tree-a"><div class="tree-row"><span>${esc(a.nom)}</span><span class="num muted">${money(perCellDay*CR().length)}/j</span></div>
      ${CR().map(k=>`<div class="tree-row small muted" style="padding-left:12px"><span>${esc(k.nom)}</span><span class="num">${money(perCellDay)}/j · ${money(p.reco/p.nCells,0)} au total</span></div>`).join('')}</div>`).join('')}</div>`).join('');
  view.innerHTML=`
  <div class="intro"><div><h2>Plan de budget</h2><p class="muted">Combien dépenser pour que le test LP et le test créa donnent une réponse fiable, et ce que ça rapporte selon le scénario. Basé sur le Calibrage.</p></div></div>
  <div class="kpis">
    <div class="kpi"><span>CPC estimé</span><b>${money(p.cpc)}</b><small>CPM ${money(c.cpm)} · CTR ${pct(c.ctr/100)}</small></div>
    <div class="kpi"><span>CPA estimé</span><b>${money(p.cpa)}</b><small>${pill(rentable)}</small></div>
    <div class="kpi"><span>CPA break-even</span><b>${money(e.cpaBE)}</b><small>cible ${money(e.cpaCible)}</small></div>
    <div class="kpi"><span>ROAS estimé</span><b>${x2(c.aov/p.cpa)}</b><small>break-even ${x2(e.roasBE)}</small></div>
  </div>
  <div class="grid2">
    <div class="stack">
      <section class="panel"><div class="panel-h"><h3>Budget nécessaire pour un test fiable</h3><span class="small muted">${nf(0).format(c.confiance)} % de confiance · puissance ${nf(0).format(c.puissance)} % · écart ≥ ${nf(0).format(c.mde)} %</span></div>
        <div class="tbl-wrap"><table><thead><tr><th>Test</th><th class="n">Volume par variante</th><th class="n">Budget</th></tr></thead><tbody>
          <tr><td>Landing pages (${CA().length}) · conversion</td><td class="n">${int(p.nLP)} clics</td><td class="n">${money(p.budgetLP,0)}</td></tr>
          <tr><td>Créas (${CR().length}) · CTR</td><td class="n">${int(p.nCr)} impressions</td><td class="n">${money(p.budgetCr,0)}</td></tr>
          <tr><td>Règle terrain · ${nf(1).format(c.killMult)} × CPA cible par cellule</td><td class="n">${p.nCells} cellules</td><td class="n">${money(p.budgetTerrain,0)}</td></tr>
          <tr class="total"><td>Budget de test recommandé</td><td class="n">${isFinite(p.jours)?nf(0).format(Math.ceil(p.jours))+' jours à '+money(c.budgetJour,0)+'/j':'—'}</td><td class="n">${money(p.reco,0)}</td></tr>
        </tbody></table></div>
        <p class="note">Le même trafic sert les deux tests : chaque LP reçoit toutes les créas et chaque créa passe sur toutes les LP. Le budget est donc le plus grand des trois, pas leur somme. Le test LP coûte presque toujours le plus cher, car il se mesure sur les clics, bien plus rares que les impressions.</p>
      </section>
      <section class="panel"><div class="panel-h"><h3>Sensibilité à l'écart à détecter</h3><span class="small muted">Plus l'écart cherché est petit, plus le test coûte cher</span></div>
        <div class="tbl-wrap"><table><thead><tr><th>Écart LP détecté</th><th class="n">Clics / LP</th><th class="n">Budget test LP</th><th class="n">Budget total</th><th class="n">Durée</th></tr></thead><tbody>${sens}</tbody></table></div>
      </section>
      <section class="panel"><div class="panel-h"><h3>Résultat attendu sur le budget de test</h3><span class="small muted">${money(p.reco,0)} dépensés</span></div>
        <div class="tbl-wrap"><table><thead><tr><th>Scénario</th><th class="n">Conv. LP</th><th class="n">CPA</th><th class="n">Ventes</th><th class="n">CA</th><th class="n">ROAS</th><th class="n">Profit net</th></tr></thead><tbody>${scen}</tbody></table></div>
        <p class="note">Un profit négatif pendant le test est normal : c'est le prix de l'information. L'argent se gagne ensuite, en scalant la combinaison gagnante.</p>
      </section>
    </div>
    <aside class="panel"><div class="panel-h"><h3>Répartition par cellule</h3><span class="small muted">${money(c.budgetJour,0)}/j réparti à parts égales</span></div><div class="tree">${tree}</div>
      <p class="note">Gardez une répartition égale pendant le test. Si la plateforme optimise le budget toute seule (CBO / Advantage+), elle favorise une créa trop tôt et fausse la comparaison.</p></aside>
  </div>`;
}

/* ================= RÉSULTATS ================= */
const INPUT_COLS=[['spend','Dépense'],['imp','Impr.'],['clicks','Clics'],['conv','Ventes'],['rev','CA']];
const sid = k => k.replace(/\|/g,'-');
function derivedTds(d){
  return `<td class="n">${pct(d.ctr)}</td><td class="n">${money(d.cpc)}</td><td class="n">${pct(d.cvr)}</td><td class="n">${money(d.cpa)}</td><td class="n">${x2(d.roas)}</td><td class="n">${d.spend?signMoney(d.profit):'—'}</td><td>${pill(status(d))}</td>`;
}
const HEAD=`<tr><th>Audience</th><th>Créa</th>${INPUT_COLS.map(([,l])=>`<th class="n input-col">${l}</th>`).join('')}<th class="n">CTR</th><th class="n">CPC</th><th class="n">Conv.</th><th class="n">CPA</th><th class="n">ROAS</th><th class="n">Profit</th><th>Statut</th></tr>`;
function renderResults(){
  const all=cells();
  const sections=CA().map((cp,i)=>{
    const rows=AU().map(a=>CR().map((k,j)=>{
      const key=`${cp.id}|${a.id}|${k.id}`, r=S.data[key]||blank(), d=derive(base(r));
      return `<tr>${j===0?`<td class="aud" rowspan="${CR().length}">${esc(a.nom)}</td>`:''}<td><span class="dot" style="--c:${PALETTE[j%PALETTE.length]};margin-right:6px"></span>${esc(k.nom)}</td>
        ${INPUT_COLS.map(([f])=>`<td class="n"><input class="cell-in" type="number" step="any" min="0" inputmode="decimal" id="d-${sid(key)}-${f}" data-cell="${key}" data-f="${f}" value="${esc(r[f])}" ${f==='rev'?`placeholder="${esc(nf(0).format(num(r.conv)*S.cfg.aov))}"`:''} aria-label="${f}"></td>`).join('')}
        ${derivedTds(d).replace('<td class="n">',`<td class="n" data-dv="${key}">`)}</tr>`;
    }).join('')).join('');
    return `<section class="panel"><div class="panel-h"><div class="camp-h"><span class="dot" style="--c:${PALETTE[i%PALETTE.length]}"></span><h3>${esc(cp.nom)}</h3><span class="lp">${esc(cp.lp)}</span></div><span class="small muted" id="tot-h-${cp.id}"></span></div>
      <div class="tbl-wrap"><table><thead>${HEAD}</thead><tbody>${rows}<tr class="total" id="tot-${cp.id}"></tr></tbody></table></div></section>`;
  }).join('');
  view.innerHTML=`${exempleBanner()}
  <div class="intro"><div><h2>Résultats</h2><p class="muted">Recopiez les chiffres du gestionnaire de publicités pour chaque cellule. Le CA est optionnel : laissé vide, il vaut ventes × panier moyen.</p></div></div>
  ${sections}
  <section class="panel"><div class="tbl-wrap"><table><tbody><tr class="total" id="tot-all"></tr></tbody></table></div></section>`;
  refreshResults();
}
function rowDerivedUpdate(key){
  const d=derive(base(S.data[key]||blank()));
  const first=view.querySelector(`[data-dv="${CSS.escape(key)}"]`); if(!first) return;
  const tmp=document.createElement('tbody'); tmp.innerHTML=`<tr>${derivedTds(d)}</tr>`;
  let td=first; for(const n of [...tmp.firstElementChild.children]){ td.innerHTML=n.innerHTML; td=td.nextElementSibling; }
}
function totalRow(label,d){
  return `<td colspan="2">${label}</td><td class="n">${money(d.spend)}</td><td class="n">${int(d.imp)}</td><td class="n">${int(d.clicks)}</td><td class="n">${int(d.conv)}</td><td class="n">${money(d.rev)}</td>${derivedTds(d)}`;
}
function refreshResults(){
  const all=cells();
  for(const cp of CA()){
    const el=document.getElementById('tot-'+cp.id); if(el) el.innerHTML=totalRow('Total '+esc(cp.nom),agg(all.filter(x=>x.campagne.id===cp.id)));
  }
  const t=document.getElementById('tot-all'); if(t) t.innerHTML=totalRow('Total général',agg(all)).replace('<td colspan="2">','<td colspan="2" style="min-width:180px">');
}

/* ================= ANALYSE ================= */
const METRICS={
  cvr:{label:'Conversion LP (ventes / clics)',num:'conv',den:'clicks',unit:'clics',fmt:v=>pct(v)},
  ctr:{label:'CTR (clics / impressions)',num:'clicks',den:'imp',unit:'impressions',fmt:v=>pct(v)},
  cpi:{label:'Ventes pour 1 000 impressions',num:'conv',den:'imp',unit:'impressions',fmt:v=>v==null?'—':nf(2).format(v*1000)}
};
const DIMS={
  campagne:{title:'Landing pages',list:()=>CA(),name:e=>`${e.lp}`,sub:e=>e.nom},
  crea:{title:'Créas',list:()=>CR(),name:e=>e.nom},
  audience:{title:'Audiences',list:()=>AU(),name:e=>e.nom}
};
function compare(dim,subset){
  const D=DIMS[dim],M=METRICS[S.ui.metrics[dim]],all=subset||cells();
  const groups=D.list().map((e,i)=>{const d=agg(all.filter(x=>x[dim].id===e.id));return {e,i,d,rate:d[M.den]?d[M.num]/d[M.den]:null};});
  const ranked=[...groups].filter(g=>g.rate!=null).sort((a,b)=>b.rate-a.rate);
  let test=null,need=null;
  if(ranked.length>=2){
    const [a,b]=ranked; test=ztest(a.d[M.num],a.d[M.den],b.d[M.num],b.d[M.den]);
    const n=sampleSize(b.rate,a.rate); need=isFinite(n)?Math.max(0,n-Math.min(a.d[M.den],b.d[M.den])):null;
  }
  const seuil=S.cfg.confiance/100, conf=test?test.conf:0;
  const state=!test?'none':conf>=seuil?'win':conf>=0.8?'trend':'none';
  const lift=test&&ranked[1].rate>0?ranked[0].rate/ranked[1].rate-1:null;
  return {D,M,groups,ranked,test,conf,need,state,lift,leader:ranked[0]};
}
function verdictText(r){
  if(!r.leader) return {who:'Pas de données',cls:'mute',txt:'Saisissez des résultats.'};
  const n=esc(r.D.name(r.leader.e));
  if(r.state==='win') return {who:n,cls:'good',txt:`Gagnant à ${pct(r.conf,1)} de confiance · ${r.lift!=null?'+'+pct(r.lift,0):''} sur ${r.M.label.split(' (')[0]}`};
  if(r.state==='trend') return {who:n,cls:'warn',txt:`Tendance (${pct(r.conf,0)}), pas encore prouvé. Continuez le test.`};
  return {who:'Pas encore de gagnant',cls:'mute',txt:`Écart non significatif (${pct(r.conf,0)}). ${n} mène pour l'instant.`};
}
function compareBlock(dim){
  const r=compare(dim),maxRate=Math.max(...r.groups.map(g=>g.rate||0),1e-9),v=verdictText(r),seuil=S.cfg.confiance;
  const cc=r.state==='win'?'var(--good)':r.state==='trend'?'var(--warn)':'var(--muted)';
  const rows=r.groups.map(g=>`<div class="variant" style="--c:${PALETTE[g.i%PALETTE.length]}">
      <div class="name"><span class="dot"></span><span title="${esc(r.D.name(g.e))}">${esc(r.D.name(g.e))}${r.D.sub?` <small class="muted">${esc(r.D.sub(g.e))}</small>`:''}</span></div>
      <div class="bar"><i style="width:${((g.rate||0)/maxRate*100).toFixed(1)}%"></i></div>
      <div class="rate">${r.M.fmt(g.rate)}</div></div>`).join('');
  const table=`<div class="tbl-wrap"><table><thead><tr><th></th><th class="n">${r.M.unit}</th><th class="n">Dépense</th><th class="n">Ventes</th><th class="n">CPA</th><th class="n">ROAS</th><th class="n">Profit</th></tr></thead><tbody>
    ${r.groups.map(g=>`<tr><td>${esc(r.D.name(g.e))}</td><td class="n">${int(g.d[r.M.den])}</td><td class="n">${money(g.d.spend)}</td><td class="n">${int(g.d.conv)}</td><td class="n">${money(g.d.cpa)}</td><td class="n">${x2(g.d.roas)}</td><td class="n">${g.d.spend?signMoney(g.d.profit):'—'}</td></tr>`).join('')}</tbody></table></div>`;
  let nested='';
  if(dim==='crea'){
    nested=`<div class="subrows"><span class="small muted">Créa gagnante dans chaque campagne</span>${CA().map(cp=>{const s=compare('crea',cells().filter(x=>x.campagne.id===cp.id));const vt=verdictText(s);return `<div class="subrow"><span>${esc(cp.nom)} <span class="muted small">(${esc(cp.lp)})</span></span><span><span class="pill p-${vt.cls}">${vt.cls==='mute'?'Indécis':esc(s.D.name(s.leader.e))}</span> <span class="small muted num">${pct(s.conf,0)}</span></span></div>`}).join('')}</div>`;
  }
  return `<section class="panel"><div class="panel-h"><h3>${r.D.title}</h3>
      <select class="txt" style="width:auto" id="metric-${dim}" data-metric="${dim}" aria-label="Indicateur comparé">${Object.entries(METRICS).map(([k,m])=>`<option value="${k}" ${S.ui.metrics[dim]===k?'selected':''}>${m.label}</option>`).join('')}</select></div>
    <div class="variants">${rows}</div>
    <div class="conf"><div class="conf-track" style="--cc:${cc}"><i style="width:${(r.conf*100).toFixed(1)}%"></i><em style="left:${seuil}%"></em></div>
      <div class="conf-legend"><span>Confiance : <b class="num">${pct(r.conf,1)}</b> · seuil ${seuil} %</span><span>${r.state==='win'?pill({cls:'good',txt:'Significatif'}):r.need!=null?`Encore ≈ ${int(r.need)} ${r.M.unit} par variante`:''}</span></div></div>
    <p class="small">${pill({cls:v.cls,txt:v.who})} <span class="muted">${v.txt}</span></p>
    ${table}${nested}</section>`;
}
function bestCombo(){
  const lp=compare('campagne').leader,cr=compare('crea').leader,au=compare('audience').leader;
  if(!lp||!cr||!au) return null;
  const all=cells(),lpD=agg(all.filter(x=>x.campagne.id===lp.e.id)),crD=agg(all.filter(x=>x.crea.id===cr.e.id)),tot=agg(all);
  const ctr=crD.ctr,cvr=lpD.cvr,cpm=tot.cpm;
  return {label:`${CA().find(c=>c.id===lp.e.id).lp} × ${au.e.nom} × ${cr.e.nom}`,cpa:ctr&&cvr?cpm/(1000*ctr*cvr):null};
}
function simHTML(){
  const c=S.cfg,sim=S.ui.sim; let cpa=null,label='';
  if(sim.cell==='reco'){const b=bestCombo(); if(b){cpa=b.cpa;label=b.label;}}
  else { const x=cells().find(x=>x.key===sim.cell); if(x){const d=derive(base(x.raw));cpa=d.cpa;label=`${x.campagne.nom} · ${x.audience.nom} · ${x.crea.nom}`;} }
  if(cpa==null) return `<p class="muted">Pas assez de ventes sur cette sélection pour projeter un CPA.</p>`;
  const cpaS=cpa*(1+c.scaleDeg/100),budget=num(sim.budget)*num(sim.jours),o=outcome(budget,cpaS),e=eco();
  const st=cpaS<=e.cpaCible?{cls:'good',txt:'Rentable au scale'}:cpaS<=e.cpaBE?{cls:'warn',txt:'Marge faible'}:{cls:'bad',txt:'Perd de l\'argent au scale'};
  return `<p class="small muted">${esc(label)} · CPA observé ${money(cpa)} → ${money(cpaS)} au scale (+${nf(0).format(c.scaleDeg)} %)</p>
    <div class="kpis"><div class="kpi"><span>Dépense</span><b>${money(budget,0)}</b></div><div class="kpi"><span>Ventes</span><b>${nf(0).format(o.conv)}</b></div>
    <div class="kpi"><span>CA</span><b>${money(o.rev,0)}</b></div><div class="kpi"><span>Profit net</span><b>${signMoney(o.profit)}</b><small>${pill(st)}</small></div></div>`;
}
function renderAnalyse(){
  const all=cells(),t=agg(all),e=eco();
  const vs=['campagne','crea','audience'].map(d=>{const r=compare(d),v=verdictText(r);return `<div class="verdict" style="--vc:${v.cls==='good'?'var(--good)':v.cls==='warn'?'var(--warn)':'var(--line)'}"><span class="what">${r.D.title}</span><span class="who">${v.who}</span><span class="small muted">${v.txt}</span></div>`}).join('');
  const matrix=`<div class="tbl-wrap"><table class="matrix"><thead><tr><th style="text-align:left">Campagne · Audience</th>${CR().map(k=>`<th>${esc(k.nom)}</th>`).join('')}</tr></thead><tbody>
    ${CA().map((cp,i)=>AU().map(a=>`<tr><td style="text-align:left"><span class="dot" style="--c:${PALETTE[i%PALETTE.length]};margin-right:6px"></span>${esc(cp.nom)} · ${esc(a.nom)}</td>
      ${CR().map(k=>{const d=derive(base(S.data[`${cp.id}|${a.id}|${k.id}`]||blank())),s=status(d);return `<td class="mx"><div class="mx-cell mx-${s.cls}"><b>${money(d.cpa)}</b><span class="small muted">ROAS ${x2(d.roas)} · ${int(d.conv)} v.</span>${pill(s)}</div></td>`}).join('')}</tr>`).join('')).join('')}
  </tbody></table></div>`;
  const opts=[`<option value="reco" ${S.ui.sim.cell==='reco'?'selected':''}>Combinaison recommandée (meilleure LP × audience × créa)</option>`,...all.map(x=>`<option value="${x.key}" ${S.ui.sim.cell===x.key?'selected':''}>${esc(x.campagne.nom)} · ${esc(x.audience.nom)} · ${esc(x.crea.nom)}</option>`)].join('');
  view.innerHTML=`${exempleBanner()}
  <div class="intro"><div><h2>Analyse A/B</h2><p class="muted">Quelle landing page, quelle créa et quelle audience gagnent, avec quel niveau de certitude, et combien la combinaison gagnante peut rapporter.</p></div></div>
  <div class="kpis">
    <div class="kpi"><span>Dépense</span><b>${money(t.spend,0)}</b><small>${int(t.imp)} impressions</small></div>
    <div class="kpi"><span>Ventes</span><b>${int(t.conv)}</b><small>CA ${money(t.rev,0)}</small></div>
    <div class="kpi"><span>CPA moyen</span><b>${money(t.cpa)}</b><small>cible ${money(e.cpaCible)} · BE ${money(e.cpaBE)}</small></div>
    <div class="kpi"><span>ROAS</span><b>${x2(t.roas)}</b><small>break-even ${x2(e.roasBE)}</small></div>
    <div class="kpi"><span>Profit net</span><b>${signMoney(t.profit)}</b><small>après produit, frais et pub</small></div>
  </div>
  <div class="verdicts">${vs}</div>
  ${compareBlock('campagne')}
  <div class="halves">${compareBlock('crea')}${compareBlock('audience')}</div>
  <section class="panel"><div class="panel-h"><h3>Carte des cellules</h3><span class="small muted">CPA par combinaison · statut selon vos règles de calibrage</span></div>${matrix}</section>
  <section class="panel"><div class="panel-h"><h3>Simulateur de scale</h3><span class="small muted">Projection linéaire, CPA dégradé selon le calibrage</span></div>
    <div class="fields"><div class="field" style="min-width:0;grid-column:1/-1"><label for="sim-cell">Combinaison</label><select class="txt" id="sim-cell" data-sim="cell">${opts}</select></div>
      <div class="field"><label for="sim-budget">Budget par jour</label><div class="inp"><input id="sim-budget" type="number" step="any" data-sim="budget" value="${esc(S.ui.sim.budget)}"><span>${esc(S.cfg.devise)}</span></div></div>
      <div class="field"><label for="sim-jours">Durée</label><div class="inp"><input id="sim-jours" type="number" step="1" data-sim="jours" value="${esc(S.ui.sim.jours)}"><span>jours</span></div></div></div>
    <div id="sim-out">${simHTML()}</div></section>`;
}

/* ================= DASHBOARD ================= */
const SL=[
  {g:'Économie du produit',items:[['aov','Panier moyen',10,300,1,'cur'],['marge','Marge brute',10,90,1,'%'],['fraisCmd','Frais par commande',0,30,0.5,'cur'],['retours','Retours',0,30,0.5,'%']]},
  {g:'Performance média',items:[['cpm','CPM',2,40,0.5,'cur'],['ctr','CTR',0.3,5,0.05,'%'],['cvr','Conversion LP',0.3,10,0.05,'%']]},
  {g:'Budget',items:[['budgetJour','Budget par jour',10,2000,10,'cur'],['scaleDeg','Hausse du CPA si budget ×2',0,50,1,'%']]},
  {g:'Hypothèses A/B',items:[['liftLP','LP B vs LP A (conversion)',-50,150,1,'%','dash'],['liftCrea','Créa B vs Créa A (CTR)',-50,150,1,'%','dash']]}
];
const SLI={}; SL.forEach(g=>g.items.forEach(it=>SLI[it[0]]=it));
const slVal=it=>it[6]==='dash'?S.ui.dash[it[0]]:S.cfg[it[0]];
function slFmt(it,v){
  const [,, , ,step,u,src]=it;
  if(src==='dash') return (v>0?'+':'')+nf(0).format(v)+' %';
  if(u==='cur') return money(v,Number.isInteger(v)?0:2);
  return nf(step<0.1?2:step<1?1:0).format(v)+' %';
}
const slP=(it,v)=>Math.max(0,Math.min(100,(v-it[2])/(it[3]-it[2])*100)).toFixed(2)+'%';
function slHTML(it){
  const [k,l,min,max,step]=it,v=slVal(it);
  return `<div class="sl"><div class="sl-h"><label for="sl-${k}">${l}</label><output id="o-${k}" for="sl-${k}">${slFmt(it,v)}</output></div>
  <input type="range" id="sl-${k}" min="${min}" max="${max}" step="${step}" value="${v}" data-sl="${k}" style="--p:${slP(it,v)}"></div>`;
}
function onSlider(t){
  const it=SLI[t.dataset.sl],v=+t.value;
  if(it[6]==='dash') S.ui.dash[it[0]]=v; else S.cfg[it[0]]=v;
  t.style.setProperty('--p',slP(it,v)); document.getElementById('o-'+it[0]).textContent=slFmt(it,v);
  save(); updateDash();
}
function model(o={}){
  const c={...S.cfg,...o};
  const mu=c.aov*((1-c.retours/100)*c.marge/100-c.paiement/100)-c.fraisCmd;
  const cpc=c.cpm/(10*c.ctr), cpa0=cpc/(c.cvr/100), ex=Math.log2(1+c.scaleDeg/100);
  const cpaAt=b=>cpa0*Math.pow(Math.max(b,1)/c.budgetJour,ex);
  const month=b=>{const cpa=cpaAt(b),conv=30*b/cpa;return {b,cpa,conv,rev:conv*c.aov,profit:conv*mu-30*b,roas:c.aov/cpa};};
  const cur=month(c.budgetJour); let max=Math.max(c.budgetJour*2.5,300);
  let best=cur; for(let i=1;i<=240;i++){const m=month(max*i/240); if(m.profit>best.profit) best=m;}
  if(best.b<max*0.99) max=Math.max(c.budgetJour*1.6,best.b*2.6,150);
  return {c,mu,cpc,cpa0,month,cur,best,max,cpaBE:mu,cpaCible:mu-c.aov*c.profitCible/100,roasBE:mu>0?c.aov/mu:Infinity};
}
const REDUCE=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function tween(id,to,fmt){
  const el=document.getElementById(id); if(!el) return;
  const from=el._v; el._v=to; cancelAnimationFrame(el._r);
  if(REDUCE||from==null||!isFinite(from)||!isFinite(to)){el.innerHTML=fmt(to);return;}
  const t0=performance.now(),step=now=>{const k=Math.min(1,(now-t0)/280),e=1-Math.pow(1-k,3);el.innerHTML=fmt(from+(to-from)*e);if(k<1)el._r=requestAnimationFrame(step);};
  el._r=requestAnimationFrame(step);
}
function chip(id,cls,txt){const el=document.getElementById(id); if(el){el.className='chip '+cls; el.innerHTML=txt;}}
const arrow=cls=>cls==='good'?'↗':cls==='bad'?'↘':'→';
const GLEN=Math.PI*80;
function renderDash(){
  view.innerHTML=`
  <section class="hero"><span class="eyebrow">Tableau de bord · ${esc(S.nom)}${S.produit?` · ${esc(S.produit)}`:''}</span>
    <h1>Pilotez la <span class="hl">rentabilité</span> de vos publicités</h1>
    <p>Arrêtez de deviner. Bougez les curseurs, le profit se recalcule en temps réel.</p></section>
  <div class="dash">
    <aside class="card ctrl" aria-label="Réglages"><div class="ctrl-h"><h3>Réglages</h3><div class="row">${curPicker()}<button class="btn ghost" id="dash-reset">Réinitialiser</button></div></div>
      ${SL.map(g=>`<div class="sl-g"><span class="sl-gt">${g.g}</span>${g.items.map(slHTML).join('')}</div>`).join('')}
      <p class="note">Ces curseurs modifient aussi le Calibrage. Les autres réglages (frais de paiement, profit visé, confiance) sont dans l'onglet Calibrage.</p></aside>
    <div class="stack">
      <div class="card kpi-p">
        <div><span class="lb">CPA</span><span class="vl" id="k-cpa"></span><span class="chip" id="c-cpa"></span></div>
        <div><span class="lb">ROAS</span><span class="vl" id="k-roas"></span><span class="chip" id="c-roas"></span></div>
        <div><span class="lb">Ventes / mois</span><span class="vl" id="k-conv"></span><span class="chip" id="c-conv"></span></div>
        <div><span class="lb">CA / mois</span><span class="vl" id="k-rev"></span><span class="chip" id="c-rev"></span></div>
        <div><span class="lb">Profit net / mois</span><span class="vl" id="k-profit"></span><span class="chip" id="c-profit"></span></div>
      </div>
      <div class="duo">
        <div class="card"><div class="card-h"><h3>Score de rentabilité</h3></div>
          <div class="gauge-wrap"><svg viewBox="0 0 200 122" role="img" aria-label="Score de rentabilité">
            <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#ff4d1f"/><stop offset="1" stop-color="#ff8a00"/></linearGradient></defs>
            <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--line)" stroke-width="14" stroke-linecap="round"/>
            <path id="g-arc" d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#gg)" stroke-width="14" stroke-linecap="round" stroke-dasharray="0 ${GLEN}"/>
            <line x1="100" y1="12" x2="100" y2="28" stroke="var(--ink)" stroke-width="2" opacity=".45"/>
            <text x="100" y="86" text-anchor="middle" style="font:800 34px var(--f-display);fill:var(--ink)" id="g-val">0</text>
            <text x="100" y="108" text-anchor="middle" style="font:600 12px var(--f-body);fill:var(--muted)" id="g-lbl"></text>
          </svg></div>
          <div class="gauge-legend">ROAS <b id="g-roas"></b> · break-even <b id="g-be"></b><br><span class="small">50 = point mort · 100 = ROAS double du point mort</span></div></div>
        <div class="card summary"><div class="card-h"><h3><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" fill="var(--accent)"/></svg>Synthèse</h3><button class="btn ghost" id="copy-sum">Copier</button></div>
          <div id="summary"></div><div class="levers" id="levers"></div></div>
      </div>
      <div class="card"><div class="card-h"><h3>Profit mensuel selon le budget quotidien</h3>
        <div class="legend"><span><i style="background:var(--accent)"></i>Votre budget</span><span><i style="background:var(--good)"></i>Budget optimal</span></div></div>
        <div class="chart"><svg id="chart" viewBox="0 0 680 270" role="img" aria-label="Courbe du profit mensuel selon le budget"></svg></div>
        <p class="note">Plus le budget monte, plus le CPA augmente (audiences moins qualifiées). La courbe montre où le profit plafonne puis redescend.</p></div>
      <div class="duo even">
        <div class="card"><div class="card-h"><h3>Entonnoir d'une journée</h3></div><div class="funnel" id="funnel"></div></div>
        <div class="card"><div class="card-h"><h3>Test A/B</h3><span class="small muted" id="ab-sub"></span></div><div class="ab" id="ab"></div></div>
      </div>
      <div class="card"><div class="card-h"><h3>Prochaines actions</h3></div><ul class="actions" id="actions"></ul></div>
    </div>
  </div>`;
  updateDash();
}
function drawChart(M){
  const W=680,H=270,L=62,R=14,T=14,B=30,N=120,pts=[];
  for(let i=1;i<=N;i++) pts.push(M.month(M.max*i/N));
  let lo=Math.min(0,...pts.map(p=>p.profit)),hi=Math.max(0,...pts.map(p=>p.profit)); const pad=(hi-lo)*.1||100; lo-=pad; hi+=pad;
  const X=b=>L+(b/M.max)*(W-L-R), Y=v=>T+(hi-v)/(hi-lo)*(H-T-B);
  const line=pts.map((p,i)=>`${i?'L':'M'}${X(p.b).toFixed(1)},${Y(p.profit).toFixed(1)}`).join('');
  const area=`${line}L${X(pts[N-1].b).toFixed(1)},${Y(0)}L${X(pts[0].b).toFixed(1)},${Y(0)}Z`;
  let g='';
  const raw=(hi-lo)/4,mag=Math.pow(10,Math.floor(Math.log10(raw))),stp=[1,2,2.5,5,10].map(m=>m*mag).find(x=>x>=raw);
  for(let v=Math.ceil(lo/stp)*stp;v<=hi;v+=stp){g+=`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${money(v,0)}</text>`;}
  for(let i=0;i<=4;i++){const b=M.max*i/4; g+=`<text x="${X(b)}" y="${H-8}" text-anchor="${i===0?'start':i===4?'end':'middle'}">${money(b,0)}/j</text>`;}
  const cx=X(M.cur.b),cy=Y(M.cur.profit),bx=X(M.best.b),by=Y(M.best.profit);
  document.getElementById('chart').innerHTML=`<defs><linearGradient id="ca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a00" stop-opacity=".28"/><stop offset="1" stop-color="#ff4d1f" stop-opacity=".02"/></linearGradient></defs>
    ${g}<line x1="${L}" x2="${W-R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink)" stroke-opacity=".35" stroke-dasharray="4 4"/>
    <path d="${area}" fill="url(#ca)"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
    <line x1="${bx}" x2="${bx}" y1="${by}" y2="${Y(0)}" stroke="var(--good)" stroke-dasharray="3 3"/>
    <circle cx="${bx}" cy="${by}" r="6" fill="var(--good)" stroke="#fff" stroke-width="2"/>
    <line x1="${cx}" x2="${cx}" y1="${T}" y2="${H-B}" stroke="var(--accent)" stroke-opacity=".35"/>
    <circle cx="${cx}" cy="${cy}" r="7" fill="var(--accent)" stroke="#fff" stroke-width="3"/>
    <text x="${Math.min(Math.max(cx,L+60),W-R-60)}" y="${Math.max(cy-14,T+10)}" text-anchor="middle" style="fill:var(--ink);font-weight:700">${money(M.cur.profit,0)}</text>`;
}
function updateDash(){
  if(!document.getElementById('k-cpa')) return;
  const M=model(),c=M.c,cur=M.cur;
  const cpaCls=M.mu<=0||cur.cpa>M.cpaBE?'bad':cur.cpa>M.cpaCible?'warn':'good';
  tween('k-cpa',cur.cpa,v=>money(v)); chip('c-cpa',cpaCls,`${arrow(cpaCls)} break-even ${money(M.cpaBE)}`);
  tween('k-roas',cur.roas,v=>x2(v)); chip('c-roas',cpaCls,`${arrow(cpaCls)} min. ${x2(M.roasBE)}`);
  tween('k-conv',cur.conv,v=>nf(0).format(v)); chip('c-conv','good',`${nf(1).format(cur.conv/30)} / jour`);
  tween('k-rev',cur.rev,v=>money(v,0)); chip('c-rev','good',`pub ${money(30*c.budgetJour,0)}`);
  tween('k-profit',cur.profit,v=>`<span class="${v>=0?'pos':'neg'}">${v>0?'+':''}${money(v,0)}</span>`);
  const pm=cur.rev?cur.profit/cur.rev:0; chip('c-profit',cur.profit>=0?'good':'bad',`${arrow(cur.profit>=0?'good':'bad')} ${pct(pm,1)} du CA`);

  const score=M.mu<=0?0:Math.max(0,Math.min(100,Math.round(50*cur.roas/M.roasBE)));
  document.getElementById('g-arc').setAttribute('stroke-dasharray',`${(GLEN*score/100).toFixed(1)} ${GLEN}`);
  tween('g-val',score,v=>nf(0).format(v));
  document.getElementById('g-lbl').textContent=score>=70?'Excellent':score>=55?'Bon':score>=50?'Juste rentable':'Déficitaire';
  document.getElementById('g-roas').textContent=x2(cur.roas); document.getElementById('g-be').textContent=x2(M.roasBE);

  const perSale=M.mu-cur.cpa, gain=perSale>=0;
  const edge=M.best.b>=M.max*0.99;
  document.getElementById('summary').innerHTML=`
    <p>À <b>${money(c.budgetJour,0)}/jour</b>, une vente coûte <b>${money(cur.cpa)}</b> de pub et laisse <b>${money(M.mu)}</b> de marge. Vous ${gain?'gagnez':'perdez'} <b class="${gain?'pos':'neg'}">${money(Math.abs(perSale))}</b> par vente, soit <b class="${gain?'pos':'neg'}">${money(cur.profit,0)}</b> par mois.</p>
    <p>${M.best.profit<=0?`Aucun budget n'est rentable avec ces chiffres : il faut d'abord baisser le CPA sous <b>${money(M.cpaBE)}</b>.`:edge?`Le profit augmente encore à <b>${money(M.max,0)}/jour</b> : la limite viendra de la taille de l'audience.`:`Le profit est maximal vers <b>${money(M.best.b,0)}/jour</b> (<b>${money(M.best.profit,0)}</b>/mois). Au-delà, le CPA grimpe plus vite que les ventes.`}</p>`;
  const base=cur.profit, lv=[['Panier moyen +10 %',{aov:c.aov*1.1}],['CPM −10 %',{cpm:c.cpm*0.9}],['Conversion LP +10 %',{cvr:c.cvr*1.1}],['CTR +10 %',{ctr:c.ctr*1.1}],['Marge +5 pts',{marge:c.marge+5}]]
    .map(([l,o])=>({l,d:model(o).cur.profit-base})).sort((a,b)=>b.d-a.d);
  const mx=Math.max(...lv.map(x=>Math.abs(x.d)),1);
  document.getElementById('levers').innerHTML=`<span class="small muted">Quel levier rapporte le plus par mois ?</span>`+lv.map(x=>`<div class="lever"><span>${x.l}</span><span class="tr"><i style="width:${(Math.abs(x.d)/mx*100).toFixed(1)}%"></i></span><b class="${x.d>=0?'pos':'neg'}">${x.d>0?'+':''}${money(x.d,0)}</b></div>`).join('');

  drawChart(M);

  const imp=c.budgetJour/c.cpm*1000, clk=imp*c.ctr/100, sales=clk*c.cvr/100, lg=v=>Math.log10(v+1)/Math.log10(imp+1)*100;
  document.getElementById('funnel').innerHTML=[['Budget',money(c.budgetJour,0),100,1,`CPM ${money(c.cpm)}`],['Impressions',int(imp),100,.9,`CTR ${pct(c.ctr/100)} · CPC ${money(M.cpc)}`],['Clics',int(clk),lg(clk),.75,`Conversion ${pct(c.cvr/100)}`],['Ventes',nf(1).format(sales),Math.max(lg(sales),6),.6,`CPA ${money(cur.cpa)}`]]
    .map(([l,v,w,o,r])=>`<div class="f-row"><div class="f-top"><span>${l}</span><b>${v}</b></div><div class="f-bar" style="width:${w.toFixed(1)}%;--o:${o}"></div><span class="f-rate">${r}</span></div>`).join('');

  const d=S.ui.dash,nC=CA().length,nK=CR().length;
  const cvrB=c.cvr*(1+d.liftLP/100),ctrB=c.ctr*(1+d.liftCrea/100);
  const nLP=sampleSize(c.cvr/100,cvrB/100),dLP=nLP/(clk/nC);
  const nCr=sampleSize(c.ctr/100,ctrB/100),dCr=nCr/(imp/nK);
  const days=v=>!isFinite(v)?'impossible à trancher':v<1?'< 1 jour':`${nf(0).format(Math.ceil(v))} jours`;
  const dCls=v=>!isFinite(v)||v>30?'bad':v>14?'warn':'good';
  const bars=(la,va,lb,vb)=>{const m=Math.max(va,vb);return `<div class="ab-bars"><span>${la}</span><span class="tr"><i style="width:${(va/m*100).toFixed(1)}%;background:var(--accent)"></i></span><b>${pct(va/100)}</b><span>${lb}</span><span class="tr"><i style="width:${(vb/m*100).toFixed(1)}%;background:var(--v2)"></i></span><b>${pct(vb/100)}</b></div>`;};
  const win=model({cvr:Math.max(c.cvr,cvrB),ctr:Math.max(c.ctr,ctrB)}).cur;
  document.getElementById('ab-sub').textContent=`${nf(0).format(S.cfg.confiance)} % de confiance`;
  document.getElementById('ab').innerHTML=`
    <div class="ab-row"><div class="ab-top"><span>Landing pages</span><span class="chip ${dCls(dLP)}">Verdict : ${days(dLP)}</span></div>${bars(esc(CA()[0]?.lp||'LP A'),c.cvr,esc(CA()[1]?.lp||'LP B'),cvrB)}</div>
    <div class="ab-row"><div class="ab-top"><span>Créas</span><span class="chip ${dCls(dCr)}">Verdict : ${days(dCr)}</span></div>${bars(esc(CR()[0]?.nom||'Créa A'),c.ctr,esc(CR()[1]?.nom||'Créa B'),ctrB)}</div>
    <div class="ab-win">Si les gagnants se confirment, le CPA passe de <b>${money(cur.cpa)}</b> à <b>${money(win.cpa)}</b> et le profit de <b>${money(cur.profit,0)}</b> à <b class="${win.profit>=0?'pos':'neg'}">${money(win.profit,0)}</b> par mois.</div>`;

  const acts=[];
  if(M.mu<=0) acts.push(['bad','Revoir le prix ou la marge',`Une vente rapporte ${money(M.mu)} avant pub : aucune campagne ne peut être rentable.`]);
  else if(cur.cpa>M.cpaBE) acts.push(['bad','Ne pas scaler',`Le CPA (${money(cur.cpa)}) dépasse le break-even (${money(M.cpaBE)}). Il faut le baisser de ${pct(1-M.cpaBE/cur.cpa,0)} via la créa, la LP ou le ciblage.`]);
  else if(cur.cpa>M.cpaCible) acts.push(['warn','Rentable, mais sous votre objectif',`Il manque ${money(cur.cpa-M.cpaCible)} de CPA pour atteindre ${nf(0).format(c.profitCible)} % de profit net.`]);
  else acts.push(['good','Rentable : vous pouvez scaler',`CPA ${money(cur.cpa)} sous la cible de ${money(M.cpaCible)}.`]);
  if(M.best.profit>0&&!edge&&M.best.b>c.budgetJour*1.15) acts.push(['good',`Monter vers ${money(M.best.b,0)}/jour`,`Par paliers de +20 % tous les 3 jours. Gain estimé : +${money(M.best.profit-cur.profit,0)}/mois.`]);
  else if(M.best.profit>0&&M.best.b<c.budgetJour*0.85) acts.push(['warn',`Redescendre vers ${money(M.best.b,0)}/jour`,`Votre budget dépasse l'optimum. Profit estimé : +${money(M.best.profit-cur.profit,0)}/mois.`]);
  const dMax=Math.max(dLP,dCr);
  acts.push(dCls(dMax)==='good'?['good','Laisser tourner le test',`Verdict attendu en ${days(dMax)}. Ne modifiez ni budgets ni créas d'ici là.`]
    :['warn','Le test sera trop long',`${days(dMax)} pour trancher. Testez des variantes plus différentes ou augmentez le budget.`]);
  acts.push(['good',`Priorité : ${lv[0].l.replace(/ [+−].*/,'').toLowerCase()}`,`C'est le levier qui rapporte le plus : ${lv[0].l} = +${money(lv[0].d,0)}/mois.`]);
  document.getElementById('actions').innerHTML=acts.map(([k,t,x])=>`<li><span class="ic ${k}">${k==='good'?'✓':'!'}</span><div><b>${t}</b><span class="muted">${x}</span></div></li>`).join('');
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.cur){ S.cfg.devise=b.dataset.cur; save(); setTab(STORE.tab); return; }
  if(b.id==='dash-reset'){const D=defaults(); SL.forEach(g=>g.items.forEach(it=>{if(it[6]==='dash')S.ui.dash[it[0]]=D.ui.dash[it[0]]; else S.cfg[it[0]]=D.cfg[it[0]];})); save(); renderDash();}
  if(b.id==='copy-sum'){const txt=document.getElementById('summary').innerText; const ok=()=>{b.textContent='Copié';setTimeout(()=>b.textContent='Copier',1500)};
    try{navigator.clipboard.writeText(txt).then(ok,()=>{b.textContent='Copie bloquée'});}catch(err){b.textContent='Copie bloquée';}}
});

/* ================= PROJETS ================= */
function withProject(p,fn){const old=S;S=p;try{return fn();}finally{S=old;}}
function projKpi(p){return withProject(p,()=>{const M=model(),t=agg(cells());
  const score=M.mu<=0?0:Math.max(0,Math.min(100,Math.round(50*M.cur.roas/M.roasBE)));
  return {M,t,score,edge:M.best.b>=M.max*0.99};});}
function renderProjSel(){
  const sel=document.getElementById('proj-sel'); if(!sel) return;
  sel.innerHTML=STORE.projects.map(p=>`<option value="${p.id}" ${p.id===S.id?'selected':''}>${esc(p.nom||'Sans nom')}</option>`).join('')+`<option value="__new">+ Nouveau projet…</option>`;
}
function switchProject(id){
  const p=STORE.projects.find(x=>x.id===id); if(!p) return;
  S=p; STORE.current=id; save(false); renderProjSel();
}
function newProject(kind,nom,produit){
  let p;
  if(kind==='copy') p=JSON.parse(JSON.stringify(S));
  else { p=defaults(); if(kind==='blank'){p.data={};p.exemple=false;} }
  p.id='p'+uid(); p.nom=nom||(kind==='copy'?S.nom+' (copie)':'Nouveau projet'); p.produit=produit??(kind==='copy'?S.produit:''); p.notes=kind==='copy'?(S.notes||''):'';
  fixUi(p); p.updated=Date.now(); STORE.projects.push(p); return p;
}
function copyText(txt,msgEl,okMsg){
  const ta=document.getElementById('pi-text');
  const fail=()=>{ if(ta){ta.value=txt;ta.focus();ta.select();} if(msgEl) msgEl.textContent='Copie bloquée : le JSON est sélectionné dans le cadre ci-dessous, copiez-le avec Ctrl/Cmd + C.'; };
  try{ navigator.clipboard.writeText(txt).then(()=>{if(msgEl) msgEl.textContent=okMsg;},fail); }catch(e){ fail(); }
}
function renderProjets(){
  const rows=STORE.projects.map(p=>({p,k:projKpi(p)}));
  const card=({p,k})=>{
    const on=p.id===S.id, M=k.M, t=k.t;
    return `<article class="card proj${on?' on':''}">
      <div class="card-h"><input class="txt pn" id="pf-nom-${p.id}" data-pf="nom" data-pid="${p.id}" value="${esc(p.nom)}" aria-label="Nom du projet">${on?'<span class="chip good">Ouvert</span>':''}</div>
      <input class="txt" id="pf-prod-${p.id}" data-pf="produit" data-pid="${p.id}" value="${esc(p.produit||'')}" placeholder="Produit vendu (ex. sérum anti-âge 30 ml)" aria-label="Produit">
      <div class="pk">
        <div><span>CPA simulé</span><b>${money(M.cur.cpa)}</b></div>
        <div><span>Break-even</span><b>${money(M.cpaBE)}</b></div>
        <div><span>Profit / mois</span><b class="${M.cur.profit>=0?'pos':'neg'}">${money(M.cur.profit,0)}</b></div>
        <div><span>Score</span><b>${k.score}<small class="muted">/100</small></b></div>
      </div>
      <p class="small muted">${t.spend?`Résultats saisis : ${money(t.spend,0)} dépensés · ${int(t.conv)} ventes · profit réel ${signMoney(t.profit)}${p.exemple?' (exemple)':''}`:'Aucun résultat saisi pour l\'instant.'}</p>
      <textarea class="txt notes" id="pf-notes-${p.id}" data-pf="notes" data-pid="${p.id}" placeholder="Notes : hypothèses, consignes pour l'élève, décisions prises…" aria-label="Notes">${esc(p.notes||'')}</textarea>
      <div class="row">${on?`<button class="btn primary" data-tab-go="dashboard">Voir le dashboard</button>`:`<button class="btn primary" data-open="${p.id}">Ouvrir</button>`}
        <button class="btn" data-dup="${p.id}">Dupliquer</button><button class="btn" data-exp="${p.id}">Exporter</button>
        <button class="btn danger" data-delp="${p.id}" ${STORE.projects.length<=1?'disabled':''}>Supprimer</button></div>
      <span class="small muted">Modifié le ${new Date(p.updated||Date.now()).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})}</span>
    </article>`;
  };
  const cmp=rows.map(({p,k})=>`<tr${p.id===S.id?' class="total"':''}><td>${esc(p.nom)}</td><td class="n">${money(p.cfg.aov)}</td><td class="n">${nf(0).format(p.cfg.marge)} %</td><td class="n">${money(k.M.cpaBE)}</td><td class="n">${money(k.M.cur.cpa)}</td><td class="n">${x2(k.M.cur.roas)}</td><td class="n">${money(p.cfg.budgetJour,0)}</td><td class="n">${signMoney(k.M.cur.profit)}</td><td class="n">${k.M.best.profit>0?(k.edge?'> ':'')+money(k.M.best.b,0)+'/j':'—'}</td><td class="n">${k.score}</td></tr>`).join('');
  view.innerHTML=`
  <div class="intro"><div><h2>Mes projets</h2><p class="muted">Un projet = un produit avec ses réglages, sa structure de test et ses résultats. Changez de projet avec le sélecteur en haut : tous les onglets suivent.</p></div></div>
  <section class="card"><h3>Nouveau projet</h3>
    <div class="np">
      <div class="field"><label for="np-nom">Nom du projet</label><input class="txt" id="np-nom" placeholder="Ex. Boutique bijoux, lancement été"></div>
      <div class="field"><label for="np-prod">Produit</label><input class="txt" id="np-prod" placeholder="Ex. Bracelet acier, 39 €"></div>
      <div class="field"><label for="np-tpl">Point de départ</label><select class="txt" id="np-tpl"><option value="blank">Vierge (réglages par défaut, sans résultats)</option><option value="example">Exemple complet avec résultats fictifs</option><option value="copy">Copie du projet ouvert</option></select></div>
      <button class="btn primary" id="np-go">Créer le projet</button>
    </div></section>
  <div class="proj-grid">${rows.map(card).join('')}</div>
  <section class="card"><div class="card-h"><h3>Comparer les projets</h3><span class="small muted">Simulation au budget quotidien de chaque projet</span></div>
    <div class="tbl-wrap"><table><thead><tr><th>Projet</th><th class="n">Panier</th><th class="n">Marge</th><th class="n">CPA break-even</th><th class="n">CPA simulé</th><th class="n">ROAS</th><th class="n">Budget/j</th><th class="n">Profit/mois</th><th class="n">Budget optimal</th><th class="n">Score</th></tr></thead><tbody>${cmp}</tbody></table></div></section>
  <section class="card"><div class="card-h"><h3>Partager un projet avec vos élèves</h3></div>
    <p class="note">1. Cliquez « Exporter » sur la carte d'un projet : son contenu est copié. 2. Envoyez-le à vos élèves (email, Slack, plateforme de cours). 3. Ils le collent ici : chacun obtient sa propre copie, modifiable sans toucher à la vôtre.</p>
    <textarea class="txt" id="pi-text" spellcheck="false" placeholder="Collez ici l'export d'un projet MBAcademy Ads Lab"></textarea>
    <div class="row"><button class="btn primary" id="pi-go">Importer comme nouveau projet</button><span class="small muted" id="pi-msg"></span></div></section>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.tabGo){ setTab(b.dataset.tabGo); return; }
  if(b.dataset.open){ switchProject(b.dataset.open); setTab('dashboard'); return; }
  if(b.id==='np-go'){
    const p=newProject(document.getElementById('np-tpl').value,document.getElementById('np-nom').value.trim()||'Nouveau projet',document.getElementById('np-prod').value.trim());
    switchProject(p.id); save(); setTab('calibrage'); return;
  }
  if(b.dataset.dup){ const keep=S; S=STORE.projects.find(x=>x.id===b.dataset.dup); const p=newProject('copy'); S=keep; save(false); renderProjets(); return; }
  if(b.dataset.exp){ const p=STORE.projects.find(x=>x.id===b.dataset.exp); copyText(JSON.stringify({mbaAdsLab:1,project:p}),document.getElementById('pi-msg'),`« ${p.nom} » copié. Collez-le dans un message à vos élèves.`); return; }
  if(b.dataset.delp){
    if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='Confirmer ?'; setTimeout(()=>{if(b.isConnected){b.dataset.armed='';b.textContent='Supprimer';}},3000); return; }
    STORE.projects=STORE.projects.filter(x=>x.id!==b.dataset.delp);
    if(S.id===b.dataset.delp) switchProject(STORE.projects[0].id);
    save(false); renderProjSel(); renderProjets(); return;
  }
  if(b.id==='pi-go'){
    const msg=document.getElementById('pi-msg');
    try{ let j=JSON.parse(document.getElementById('pi-text').value); if(j.project) j=j.project; if(j.projects) throw 0;
      if(!j.cfg||!j.campagnes||!j.audiences||!j.creas) throw 0;
      j.id='p'+uid(); j.nom=j.nom||'Projet importé'; fixUi(j); j.updated=Date.now(); STORE.projects.push(j);
      switchProject(j.id); save(); renderProjets(); document.getElementById('pi-msg').textContent=`« ${j.nom} » importé et ouvert.`; }
    catch(err){ msg.textContent='Ce texte n\'est pas un export de projet valide. Collez le texte complet copié avec « Exporter ».'; }
  }
});
document.addEventListener('change',e=>{
  if(e.target.id!=='proj-sel') return;
  if(e.target.value==='__new'){ renderProjSel(); setTab('projets'); setTimeout(()=>document.getElementById('np-nom')?.focus(),0); return; }
  switchProject(e.target.value); setTab(STORE.tab);
});

/* ================= STRUCTURE (CRUD campagnes / audiences / créas) ================= */
const MAX_ITEMS = 6;
const KINDS = {
  campagnes:{title:'Campagnes & landing pages',one:'campagne',add:'Ajouter une campagne',
    hint:'Une campagne = une landing page testée. Toutes les audiences et créas actives tournent sur chaque campagne.',
    fields:[['nom','Nom de la campagne','text',true],['lp','Nom de la landing page','text',true],['url','URL de la landing page','url'],
      ['plateforme','Plateforme','select',false,['Meta','Google','TikTok','Snapchat','Pinterest','Autre']],['notes','Notes','textarea']],
    sub:it=>[it.lp&&`LP : ${it.lp}`,it.plateforme]},
  audiences:{title:'Audiences',one:'audience',add:'Ajouter une audience',
    hint:'Chaque audience reçoit toutes les créas actives, dans chaque campagne.',
    fields:[['nom','Nom de l\'audience','text',true],['type','Type','select',false,['Broad','Intérêts','Lookalike','Retargeting','Clients existants','Autre']],
      ['taille','Taille estimée','text'],['ciblage','Ciblage (âge, pays, intérêts…)','textarea']],
    sub:it=>[it.type,it.taille&&`${it.taille} personnes`,it.ciblage]},
  creas:{title:'Créas',one:'créa',add:'Ajouter une créa',
    hint:'Les créas sont comparées entre elles sur toutes les campagnes et audiences.',
    fields:[['nom','Nom de la créa','text',true],['format','Format','select',false,['Image','Vidéo','Carrousel','UGC','Autre']],
      ['hook','Accroche','text'],['angle','Angle marketing','text'],['url','Lien vers le visuel','url']],
    sub:it=>[it.format,it.hook&&`« ${it.hook} »`,it.angle]}
};
let EDIT = null; // {kind, id} ; id === 'new' pour une création
const safeUrl = u => /^https?:\/\/[^\s"'<>]+$/i.test(String(u||'').trim()) ? String(u).trim() : '';
function itemStats(id){
  const list=[]; for(const k in S.data) if(k.split('|').includes(id)) list.push({raw:S.data[k]});
  const t=agg(list); return t.spend||t.conv ? t : null;
}
function itemForm(kind,it){
  const K=KINDS[kind], v=f=>esc(it?.[f]??'');
  const fields=K.fields.map(([f,l,type,req,opts])=>{
    const id=`sf-${f}`;
    const input = type==='select' ? `<select class="txt" id="${id}" name="${f}"><option value="">—</option>${opts.map(o=>`<option ${it?.[f]===o?'selected':''}>${o}</option>`).join('')}</select>`
      : type==='textarea' ? `<textarea class="txt" id="${id}" name="${f}" rows="2">${v(f)}</textarea>`
      : `<input class="txt" id="${id}" name="${f}" type="${type==='url'?'url':'text'}" value="${v(f)}" ${req?'required':''} maxlength="${type==='url'?400:120}" ${type==='url'?'placeholder="https://"':''}>`;
    return `<div class="field ${type==='textarea'?'wide':''}"><label for="${id}">${l}${req?' *':''}</label>${input}</div>`;
  }).join('');
  return `<form class="st-form" data-kind="${kind}" data-id="${it?it.id:'new'}" novalidate>
    <h4>${it?`Modifier « ${esc(it.nom)} »`:K.add}</h4>
    <div class="st-fields">${fields}</div>
    <p class="auth-err st-err" hidden></p>
    <div class="row"><button class="btn primary" type="submit">${it?'Enregistrer':'Créer'}</button><button class="btn" type="button" data-st-cancel="1">Annuler</button></div>
  </form>`;
}
function itemRow(kind,it,i,list){
  if(EDIT&&EDIT.kind===kind&&EDIT.id===it.id) return `<li>${itemForm(kind,it)}</li>`;
  const K=KINDS[kind], paused=it.statut==='pause', st=itemStats(it.id), url=safeUrl(it.url);
  const activeCount=list.filter(isOn).length;
  const sub=K.sub(it).filter(Boolean).map(esc).join(' · ');
  return `<li class="st-item${paused?' paused':''}">
    <span class="dot" style="--c:${PALETTE[i%PALETTE.length]}"></span>
    <div class="st-main"><div class="st-title"><b>${esc(it.nom)}</b>${paused?'<span class="pill p-mute">En pause</span>':'<span class="pill p-good">Active</span>'}</div>
      ${sub?`<div class="small muted st-sub">${sub}</div>`:''}
      ${url?`<a class="small st-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url.replace(/^https?:\/\//,'').slice(0,60))} ↗</a>`:''}
      ${kind==='campagnes'&&it.notes?`<div class="small muted st-sub">${esc(it.notes)}</div>`:''}
      <div class="small muted">${st?`Résultats : ${money(st.spend,0)} dépensés · ${int(st.conv)} ventes · CPA ${money(st.cpa)}`:'Aucun résultat saisi'}</div></div>
    <div class="st-actions">
      <button class="btn icon" data-st-move="-1" data-kind="${kind}" data-id="${it.id}" ${i===0?'disabled':''} aria-label="Monter">↑</button>
      <button class="btn icon" data-st-move="1" data-kind="${kind}" data-id="${it.id}" ${i===list.length-1?'disabled':''} aria-label="Descendre">↓</button>
      <button class="btn" data-st-edit="1" data-kind="${kind}" data-id="${it.id}">Modifier</button>
      <button class="btn" data-st-dup="1" data-kind="${kind}" data-id="${it.id}" ${list.length>=MAX_ITEMS?'disabled':''}>Dupliquer</button>
      <button class="btn" data-st-toggle="1" data-kind="${kind}" data-id="${it.id}" ${!paused&&activeCount<=1?'disabled title="Il faut au moins un élément actif"':''}>${paused?'Activer':'Mettre en pause'}</button>
      <button class="btn danger" data-st-del="1" data-kind="${kind}" data-id="${it.id}" ${list.length<=1?'disabled':''}>Supprimer</button>
    </div></li>`;
}
function renderStructure(){
  const nC=CA().length,nA=AU().length,nK=CR().length;
  const block=kind=>{
    const K=KINDS[kind], list=S[kind];
    return `<section class="panel"><div class="panel-h"><div><h3>${K.title} <span class="muted small">${list.length}/${MAX_ITEMS}</span></h3><p class="note">${K.hint}</p></div>
      ${EDIT&&EDIT.kind===kind&&EDIT.id==='new'?'':`<button class="btn primary" data-st-new="${kind}" ${list.length>=MAX_ITEMS?'disabled':''}>+ ${K.add}</button>`}</div>
      ${EDIT&&EDIT.kind===kind&&EDIT.id==='new'?itemForm(kind,null):''}
      <ul class="st-list">${list.map((it,i)=>itemRow(kind,it,i,list)).join('')}</ul></section>`;
  };
  view.innerHTML=`
  <div class="intro"><div><h2>Structure du test</h2><p class="muted">Créez, modifiez, mettez en pause ou supprimez vos campagnes, audiences et créas. Un élément en pause garde ses résultats mais sort des calculs.</p></div></div>
  <div class="kpis">
    <div class="kpi"><span>Campagnes actives</span><b>${nC}</b></div><div class="kpi"><span>Audiences actives</span><b>${nA}</b></div>
    <div class="kpi"><span>Créas actives</span><b>${nK}</b></div><div class="kpi"><span>Cellules testées</span><b>${nC*nA*nK}</b><small>${nC} × ${nA} × ${nK}</small></div>
  </div>
  ${['campagnes','audiences','creas'].map(block).join('')}`;
  const first=view.querySelector('.st-form input, .st-form select'); if(first) first.focus();
}
function stFind(kind,id){ return S[kind].find(x=>x.id===id); }
document.addEventListener('submit',e=>{
  const f=e.target.closest('.st-form'); if(!f) return;
  e.preventDefault();
  const kind=f.dataset.kind, K=KINDS[kind], fd=new FormData(f), err=f.querySelector('.st-err'), vals={};
  for(const [k] of K.fields) vals[k]=String(fd.get(k)??'').trim();
  const missing=K.fields.filter(([k,,,req])=>req&&!vals[k]).map(([,l])=>l);
  let msg='';
  if(missing.length) msg=`Champ obligatoire : ${missing.join(', ')}.`;
  else if(K.fields.some(([k,,t])=>t==='url'&&vals[k]&&!safeUrl(vals[k]))) msg='Le lien doit commencer par http:// ou https://.';
  else if(S[kind].some(x=>x.id!==f.dataset.id&&x.nom.toLowerCase()===vals.nom.toLowerCase())) msg=`Une ${K.one} porte déjà ce nom.`;
  if(msg){ err.textContent=msg; err.hidden=false; return; }
  if(f.dataset.id==='new') S[kind].push({id:uid(),statut:'active',...vals});
  else Object.assign(stFind(kind,f.dataset.id),vals);
  EDIT=null; save(); renderStructure(); renderProjSel();
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b) return;
  const kind=b.dataset.kind, id=b.dataset.id;
  if(b.dataset.stNew){ EDIT={kind:b.dataset.stNew,id:'new'}; renderStructure(); return; }
  if(b.dataset.stCancel){ EDIT=null; renderStructure(); return; }
  if(b.dataset.stEdit){ EDIT={kind,id}; renderStructure(); return; }
  if(b.dataset.stMove){
    const list=S[kind],i=list.findIndex(x=>x.id===id),j=i+Number(b.dataset.stMove);
    if(i<0||j<0||j>=list.length) return; [list[i],list[j]]=[list[j],list[i]]; save(); renderStructure(); return;
  }
  if(b.dataset.stDup){
    const list=S[kind]; if(list.length>=MAX_ITEMS) return; const src=stFind(kind,id);
    let nom=src.nom+' (copie)'; while(list.some(x=>x.nom===nom)) nom+=' bis';
    list.splice(list.indexOf(src)+1,0,{...src,id:uid(),nom,statut:'active'}); save(); renderStructure(); return;
  }
  if(b.dataset.stToggle){
    const it=stFind(kind,id); if(it.statut!=='pause'&&S[kind].filter(isOn).length<=1) return;
    it.statut=it.statut==='pause'?'active':'pause'; save(); renderStructure(); return;
  }
  if(b.dataset.stDel){
    const list=S[kind]; if(list.length<=1) return;
    const keys=Object.keys(S.data).filter(k=>k.split('|').includes(id));
    if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent=keys.length?`Confirmer (${keys.length} résultat${keys.length>1?'s':''} supprimé${keys.length>1?'s':''})`:'Confirmer ?';
      setTimeout(()=>{ if(b.isConnected){ b.dataset.armed=''; b.textContent='Supprimer'; } },4000); return; }
    S[kind]=list.filter(x=>x.id!==id); keys.forEach(k=>delete S.data[k]);
    if(!S[kind].some(isOn)) S[kind][0].statut='active';
    if(EDIT&&EDIT.id===id) EDIT=null;
    save(); renderStructure(); return;
  }
});

/* ---------- events ---------- */
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.pf){ const p=STORE.projects.find(x=>x.id===t.dataset.pid); if(p){ p[t.dataset.pf]=t.value; p.updated=Date.now(); save(false); if(t.dataset.pf==='nom') renderProjSel(); } return; }
  if(t.dataset.sl){ onSlider(t); return; }
  if(t.dataset.cfg){ S.cfg[t.dataset.cfg]=num(t.value); save(); const s=document.getElementById('seuils'); if(s) s.innerHTML=seuilsHTML(); return; }
  if(t.dataset.cell){
    const k=t.dataset.cell; S.data[k]=S.data[k]||blank(); S.data[k][t.dataset.f]=t.value;
    if(S.exemple){S.exemple=false;}
    save(); rowDerivedUpdate(k); refreshResults();
    if(t.dataset.f==='conv'){const r=document.getElementById(`d-${sid(k)}-rev`); if(r) r.placeholder=nf(0).format(num(t.value)*S.cfg.aov);}
    return;
  }
  if(t.dataset.sim && t.tagName==='INPUT'){ S.ui.sim[t.dataset.sim]=t.value; save(); document.getElementById('sim-out').innerHTML=simHTML(); }
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.metric){ S.ui.metrics[t.dataset.metric]=t.value; save(); renderAnalyse(); return; }
  if(t.dataset.sim && t.tagName==='SELECT'){ S.ui.sim.cell=t.value; save(); document.getElementById('sim-out').innerHTML=simHTML(); }
});
document.addEventListener('click',e=>{
  const t=e.target.closest('button'); if(!t) return;
  if(t.dataset.confirm){
    if(t.dataset.armed!=='1'){ t.dataset.armed='1'; t.dataset.label=t.textContent; t.textContent='Confirmer ?'; setTimeout(()=>{if(t.isConnected){t.dataset.armed='';t.textContent=t.dataset.label;}},3000); return; }
    if(t.dataset.confirm==='clear'){ S.data={}; S.exemple=false; }
    else { const keep={id:S.id,nom:S.nom,produit:S.produit,notes:S.notes,ui:S.ui}; Object.keys(S).forEach(k=>delete S[k]); Object.assign(S,defaults(),keep); S.ui.sim.cell='reco'; }
    save(); renderCalib(); return;
  }
  if(t.id==='btn-export'){
    const io=document.getElementById('io'),ta=document.getElementById('io-text'),msg=document.getElementById('io-msg');
    io.hidden=false; document.getElementById('io-go').hidden=true; ta.value=JSON.stringify(S,null,1);
    const done=()=>{msg.textContent='Export copié dans le presse-papiers.';};
    const fail=()=>{ta.focus();ta.select();msg.textContent='Copie bloquée : le texte est sélectionné, copiez-le avec Ctrl/Cmd + C.';};
    try{ navigator.clipboard.writeText(ta.value).then(done,fail); }catch(err){ fail(); }
    return;
  }
  if(t.id==='btn-import'){
    const io=document.getElementById('io'),ta=document.getElementById('io-text');
    io.hidden=false; document.getElementById('io-go').hidden=false; ta.value=''; ta.placeholder='Collez ici un export : il remplacera les réglages et résultats de ce projet'; document.getElementById('io-msg').textContent=''; ta.focus(); return;
  }
  if(t.id==='io-go'){
    const msg=document.getElementById('io-msg');
    try{ const s=JSON.parse(document.getElementById('io-text').value); if(!s.cfg||!s.campagnes||!s.audiences||!s.creas) throw 0;
      if(s.project) Object.assign(s,s.project); const keep={id:S.id,nom:S.nom}; Object.keys(S).forEach(k=>delete S[k]); Object.assign(S,s,keep); fixUi(S); save(); renderCalib(); }
    catch(err){ msg.textContent='Ce texte n\'est pas un export Calibre Ads valide. Collez le JSON complet copié depuis « Copier l\'export ».'; }
  }
});

const boot=()=>{ renderProjSel(); setTab(STORE.tab||'dashboard'); };
if(SERVER) pullStore().then(boot); else boot();
})();
