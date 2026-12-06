dash.draw('drill',(el)=>{
  const g=dash.data('dd'),v=dash.data('drv'),hh=dash.data('drvhourly');
  if(g.status==='error'||v.status==='error'){el.replaceChildren(mk('div','jt-err','The store detail did not load.'));return}
  if(g.status!=='ok'||v.status!=='ok'||!sui.store){el.replaceChildren();return}
  resolvePending(v.data);
  const s=v.data.find((x)=>x.store===sui.store);
  if(!s){el.replaceChildren(mk('p','jt-how','This store has no data in the selected dates. Widen the dates at the top, or pick another store.'));return}
  const C=dash.colors;const col=(i)=>C[i%C.length];
  const R=rng();const dates=rangeDates().filter((d)=>d>=s.launch_date);
  const idx={};g.data.filter((r)=>r.store===s.store).forEach((r)=>{idx[r.date]=r});
  const rows=dates.map((d)=>idx[d]||{date:d});const xs=dates.map((d)=>dFmt(new Date(d+'T00:00:00Z')));
  const avgOf=(f)=>{const a=rows.map((r)=>r[f]).filter((x)=>x!=null);return a.length?Math.round(10*a.reduce((x,y)=>x+y,0)/a.length)/10:null};
  const hok=hh.status==='ok';
  const ALL=hok?hh.data.filter((r)=>r.date>=R.from&&r.date<=R.to):[];
  const HH=ALL.filter((r)=>r.store===s.store);
  const netA=sumH(ALL),stA=sumH(HH);
  el.replaceChildren();
  el.appendChild(mk('h2','jt-store-h',s.store));

  const diag=mk('div','jt-diag '+(s.status==='Stable'?'ok':s.status==='Watch'?'warn':s.status==='Unstable'?'bad':''));
  diag.appendChild(mk('div','jt-diag-h',s.status+' · live '+s.days_live+' days, since '+fmtDate(s.launch_date)+' · '+fmtDate(R.from)+' to '+fmtDate(R.to)));
  const ok=s.status==='Stable',neu=s.status==='Too new';
  diag.appendChild(mk('p',null,neu?'Only '+s.days+' day(s) of data, too early to judge. Serviceability so far: '+s.ser+'%.'
    :'Over these '+s.days+' days customers could place an order '+s.ser+'% of the time (target 85%), with a worst day of '+(s.ser_min==null?'n/a':s.ser_min+'%')+'. Latest day against the day before: '+(s.dod==null?'n/a':(s.dod>0?'+':'')+s.dod+' points')+'.'));
  if(!ok&&!neu){diag.appendChild(mk('p',null,'Most likely cause: '+s.primary+'.'));if(FIX[s.cat])diag.appendChild(mk('p',null,'What to do: '+FIX[s.cat]))}
  if(stA.delivered>0){
    let best=null,bx=0;STG.filter((x)=>x.add).forEach((x)=>{const a=stv(stA,x),n=stv(netA,x);if(a!=null&&n!=null&&stA[x.n]>=10&&a-n>bx){bx=a-n;best=x}});
    diag.appendChild(mk('p',null,'Deep pain: '+(Math.round(1000*stA.dp/stA.delivered)/10)+'% of '+stA.delivered+' orders (target under 10%). '+(best?'The order stage furthest above the network average is '+best.label.toLowerCase()+' ('+stv(stA,best)+' min against '+stv(netA,best)+' min, '+Math.round(bx*10)/10+' min slower).':'No order stage is slower than the network average.')));
  }
  el.appendChild(diag);
  const sub=sui.sub||'ov';const ROOT=el;
  const P={ov:mk('div','jt-sub-pane'),why:mk('div','jt-sub-pane'),st:mk('div','jt-sub-pane'),ppl:mk('div','jt-sub-pane'),dat:mk('div','jt-sub-pane')};
  const sbar=mk('div','jt-subtabs');
  [['ov','Overview'],['why','Why'],['st','Order stages'],['ppl','People'],['dat','Daily data']].forEach(([k,l])=>{const bt=mk('button',k===sub?'on':null,l);bt.type='button';bt.onclick=()=>{sui.sub=k;dash.draw('drill')};sbar.appendChild(bt)});
  ROOT.appendChild(sbar);ROOT.appendChild(P[sub]);
  el=P.ov;
  tileRow(el,[['Serviceability',s.ser==null?null:s.ser+'%','target 85%',s.ser==null?'':s.ser<65?'bad':s.ser<85?'warn':'ok'],['Worst day',s.ser_min==null?null:s.ser_min+'%','lowest in these dates'],['Deep pain',stA.delivered>0?(Math.round(1000*stA.dp/stA.delivered)/10)+'%':null,'target under 10%'],['Orders per day',s.orders,'delivered'],['Rider wait',s.disp==null?null:s.disp+' min','target under 30'],['People',s.people,'deployed here']]);

  const grid1=mk('div','jt-charts');el.appendChild(grid1);
  const rev=rows.slice().reverse();let b;
  b=chartBox(grid1,'Serviceability and D-pain','Serviceability should sit above the line (85%). D-pain, orders delivered very late, should stay under 10%.');
  const STB=chartBox(grid1,'Why customer sessions were lost','Sessions where the store could not take an order, by system reason. The tallest colour is the biggest cause.');
  lineChart(b,xs,[{name:'Serviceability %',vals:rows.map((r)=>r.ser==null?null:r.ser),color:col(0)},{name:'D-pain %',vals:rows.map((r)=>r.dpain==null?null:r.dpain),color:col(1)}],{min:0,max:100,ref:85,label:'Serviceability and D-pain by day'});

  el=P.why;
  el.appendChild(mk('p','jt-how','The roster asks for people, some are assigned, some turn up, enough of them must be on the books, riders must collect orders quickly, and pickers must keep pace. Averages over the selected dates.'));
  const cg=mk('div','jt-checks');el.appendChild(cg);
  const st=(v,bad,warn,hi)=>v==null?'na':hi?(v>=bad?'bad':v>=warn?'warn':'ok'):(v<bad?'bad':v<warn?'warn':'ok');
  const bud=avgOf('budget');
  checkCard(cg,'1. Was the roster filled?',s.rostfill==null?null:s.rostfill+'%',st(s.rostfill,85,95),'95% or more','The roster asks for '+s.roster+' people a day and '+s.assigned+' were assigned.');
  checkCard(cg,'2. Did assigned people turn up?',s.adherence==null?null:s.adherence+'%',st(s.adherence,90,95),'95% or more',s.present+' of '+s.assigned+' assigned people were present on CrewPulse.');
  checkCard(cg,'3. Are there enough people on the books?',s.hcb==null?null:s.hcb+'%',st(s.hcb,85,100),'100% of budget',(avgOf('actual')==null?'':avgOf('actual')+' active people (CSA and Store Manager) against a budget of '+(bud==null?'n/a':bud)+'.'));
  checkCard(cg,'4. Do riders collect orders quickly?',s.disp==null?null:s.disp+' min',st(s.disp,45,30,true),'under 30 min','Average wait from packed to rider pickup. About '+s.riders+' riders a day delivered ~'+s.orders+' orders a day.');
  const pl=Math.round((s.pick_sh||0)+(s.np_sh||0));
  checkCard(cg,'5. Is picking quick and covered?',pl+'%',pl>=25?'bad':pl>=15?'warn':'ok','under 15% of lost sessions','Of lost sessions, '+s.pick_sh+'% were picking too slow and '+s.np_sh+'% had no picker.');
  checkCard(cg,'6. Is the team settled?',s.new14_pct==null?null:s.new14_pct+'%',st(s.new14_pct,40,25,true),'under 25% joined in the last 14 days',s.people+' people are deployed here.');
  const grid2=mk('div','jt-charts');el.appendChild(grid2);
  const b2b=chartBox(grid2,'Roster, assigned and present','Roster above assigned is shifts nobody was put on. Assigned above present is no-shows.');
  b=STB;
  stackChart(b,xs,[{key:'hand',name:'Handover wait too long',color:col(0)},{key:'norider',name:'No rider',color:col(1)},{key:'nopick',name:'No picker',color:col(2)},{key:'pick',name:'Picking too slow',color:col(3)},{key:'trav',name:'Travel too long',color:col(4)},{key:'closed',name:'Store closed',color:'var(--cds-chart-muted)'},{key:'manual',name:'Switched off by hand',color:col(5)}],rows);
  b=b2b;
  lineChart(b,xs,[{name:'Budget',vals:rows.map((r)=>r.budget==null?null:r.budget),color:'var(--cds-chart-muted)',dash:true},{name:'Roster',vals:rows.map((r)=>r.roster==null?null:r.roster),color:col(0)},{name:'Assigned',vals:rows.map((r)=>r.assigned==null?null:r.assigned),color:col(1)},{name:'Present (CrewPulse)',vals:rows.map((r)=>r.present==null?null:r.present),color:col(2)}],{min:0,label:'Staffing against roster by day'});

  el=P.st;
  if(!hok){el.appendChild(mk('p','jt-err','The order stage data did not load.'))}
  else if(!HH.length){el.appendChild(mk('p','jt-how','No order stage data for this store in the selected dates.'))}
  else{
    el.appendChild(mk('p','jt-how','Each order passes through these stages, in this order. Minutes per delivered order, except pick time per SKU (seconds). Red is 50% or more above the network average for the same dates, amber 15% or more above (small gaps under a minute are ignored). Compare the store with the network column on the right.'));
    const dkeys=Array.from(new Set(HH.map((r)=>r.date))).sort();
    const bd=chartBox(el,'Stage by day','Which stage got slower on the days deep pain went up.');
    const byD={};HH.forEach((r)=>{(byD[r.date]=byD[r.date]||[]).push(r)});
    stageGrid(bd,dkeys.map((d)=>({label:dFmt(new Date(d+'T00:00:00Z')),rows:byD[d]})).concat([{label:'This store',rows:HH},{label:'Network',rows:ALL,plain:true}]),netA);
    const hours=d3.range(7,22);
    const bh=chartBox(el,'Stage by hour of day','All selected days together, by the hour the order was delivered (IST). Shows when in the day the problem sits.');
    const byH={};HH.forEach((r)=>{(byH[r.hour]=byH[r.hour]||[]).push(r)});
    stageGrid(bh,hours.map((h)=>({label:String(h),rows:byH[h]||[]})).concat([{label:'This store',rows:HH},{label:'Network',rows:ALL,plain:true}]),netA);
  }

  peopleTable(P.ppl,s);
  el=P.st;

  if(HH.length){
    const hd=Array.from(new Set(HH.map((r)=>r.date))).sort();const hours=d3.range(7,22);
    const hi={};HH.forEach((r)=>{hi[r.date+'|'+r.hour]=r});
    const fh=fold(el,'Hour by hour, day by day: any measure',true);
    const sel=document.createElement('select');sel.setAttribute('aria-label','Measure');
    HM.forEach((m)=>{const o=document.createElement('option');o.value=m.k;o.textContent=m.label;sel.appendChild(o)});
    sel.value=sui.hm||'ser';sel.onchange=()=>{sui.hm=sel.value;dash.draw('drill')};
    const lab=mk('label','jt-lbl','Show ');lab.appendChild(sel);fh.appendChild(lab);
    const m=HM.find((x)=>x.k===(sui.hm||'ser'))||HM[0];
    const hb=chartBox(fh,m.label,m.rel?'Each cell is the average for that hour (IST). Red is 50% or more above the network average, amber 15% or more.':'Each cell is that hour (IST). Red cells are the problem hours.');
    const bv=m.rel?stv(netA,m.rel):null;
    hourGrid(hb,hours,hd,(d,h)=>{const r=hi[d+'|'+h];if(!r)return null;const val=m.get(r);if(val==null)return null;const bnd=m.rel?relBand(val,bv,m.rel.unit):(m.band?m.band(val):null);return {text:String(val),bg:bnd?bandCss(bnd):''}});
  }

  el=P.dat;
  const fd=fold(el,'Every number by day, and more charts',true);
  const bt=chartBox(fd,'All daily numbers','Latest day first.');
  const t2=mk('table');const h2=mk('tr');['Date','Day','Serv. %','D-pain %','Orders','Riders','Roster','Assigned','Present','Roster filled %','Turned up %','Rider wait (min)','Order to delivery (min)'].forEach((x)=>h2.appendChild(mk('th',null,x)));t2.appendChild(h2);
  rev.forEach((r)=>{const tr=mk('tr');[dFmt(new Date(r.date+'T00:00:00Z')),r.day==null?'':'D'+r.day,r.ser,r.dpain,r.orders,r.riders,r.roster,r.assigned,r.present,r.rostfill,r.adh,r.disp,r.tot].forEach((c,k)=>{const td=mk('td',k>0?'jt-n':null,c==null?'':String(c));if(k===2&&c!=null)td.style.background=bandCss(METRICS.ser.band(c));if(k===9&&c!=null)td.style.background=bandCss(METRICS.rostfill.band(c));if(k===10&&c!=null)td.style.background=bandCss(METRICS.adh.band(c));if(k===11&&c!=null)td.style.background=bandCss(METRICS.disp.band(c));tr.appendChild(td)});t2.appendChild(tr)});
  const w2=mk('div','jt-wrap');w2.appendChild(t2);bt.appendChild(w2);
  const grid3=mk('div','jt-charts');fd.appendChild(grid3);
  const g3=[chartBox(grid3,'Riders and pickers who delivered','People with at least one delivered order that day.'),chartBox(grid3,'Delivery time','Rider wait is packing to pickup. Total is order to delivery. Minutes.'),chartBox(grid3,'Roster filled and turned up','Share of roster slots filled and share of assigned people present.'),chartBox(grid3,'Orders delivered per day','Demand the store served.')];
  lineChart(g3[0],xs,[{name:'Riders',vals:rows.map((r)=>r.riders==null?null:r.riders),color:col(0)},{name:'Pickers',vals:rows.map((r)=>r.pickers==null?null:r.pickers),color:col(1)}],{min:0,label:'Riders and pickers by day'});
  lineChart(g3[1],xs,[{name:'Rider wait',vals:rows.map((r)=>r.disp==null?null:r.disp),color:col(0)},{name:'Total time',vals:rows.map((r)=>r.tot==null?null:r.tot),color:col(1)}],{min:0,ref:30,label:'Delivery time by day'});
  lineChart(g3[2],xs,[{name:'Roster filled %',vals:rows.map((r)=>r.rostfill==null?null:r.rostfill),color:col(0)},{name:'Turned up %',vals:rows.map((r)=>r.adh==null?null:r.adh),color:col(1)}],{min:0,max:100,ref:90,label:'Roster fill and adherence by day'});
  lineChart(g3[3],xs,[{name:'Orders',vals:rows.map((r)=>r.orders==null?null:r.orders),color:col(0)}],{min:0,label:'Orders by day'});
});

dash.calc('mpstore',{
  inputs:['manpower','stores'],
  fn:(m0,storeList)=>{
    const G=geoMap(storeList);const m=m0.filter((x)=>x.role!=='Delivery CSA'&&geoOk(G,x.store));
    const by={};m.forEach((r)=>{const o=by[r.store]=by[r.store]||{store:r.store,total:0,male:0,female:0,not_recorded:0,on_roll:0,off_roll:0,csa:0,sm:0,part_time:0,delivery_csa:0};
      o.total++;if(r.gender==='Male')o.male++;else if(r.gender==='Female')o.female++;else o.not_recorded++;
      if(r.employment==='ON_ROLL')o.on_roll++;else o.off_roll++;
      if(r.role==='CSA')o.csa++;else if(r.role==='Store Manager')o.sm++;else if(r.role==='Part Time')o.part_time++;});
    return Object.keys(by).map((k)=>{const o=by[k];const known=o.male+o.female;o.female_pct=known>0?Math.round(1000*o.female/known)/10:null;return o}).sort((a,b)=>a.store<b.store?-1:1);
  }
});
dash.calc('pp',{
  inputs:['peopledaily','manpower'],
  fn:(d0,m0)=>{
    const R=rng();const dck=DCK(m0);
    const m=m0.filter((x)=>x.role!=='Delivery CSA'&&x.joined<=R.to);
    const d=d0.filter((r)=>r.date>=R.from&&r.date<=R.to&&!dck[r.store+'|'+r.person_id]);
    const by={};d.forEach((r)=>{const k=r.store+'|'+r.person_id;(by[k]=by[k]||[]).push(r)});
    const out={};
    m.forEach((x)=>{out[x.store+'|'+x.person_id]={store:x.store,person_id:x.person_id,name:x.name,gender:x.gender,role:x.role,employment:x.employment,joined:x.joined}});
    Object.keys(by).forEach((k)=>{if(!out[k]){const f=by[k][0];out[k]={store:f.store,person_id:f.person_id,name:f.name,gender:f.gender,role:'Not on roster',employment:'',joined:''}}});
    const sum=(a,f)=>a.reduce((x,y)=>x+(+y[f]||0),0);
    const r1=(v)=>v==null?null:Math.round(v*10)/10;
    return Object.keys(out).map((k)=>{
      const o=out[k];const v=by[k]||[];
      const picked=sum(v,'picked'),del=sum(v,'delivered'),trips=sum(v,'trips'),lh=sum(v,'login_hours'),br=sum(v,'eta_breaches');
      const psec=sum(v,'pick_sec'),psk=sum(v,'pick_skus');
      o.days=new Set(v.filter((x)=>x.login_hours>0||x.picked+x.delivered>0).map((x)=>x.date)).size;
      o.login_h=r1(lh);o.picked=picked;o.picked_per_h=lh>0&&picked>0?r1(picked/lh):null;o.pick_sku=psk>0?r1(psec/psk):null;o.pk_sec=psec;o.pk_skus=psk;
      o.delivered=del;o.trips=trips;o.opt=trips>0?r1(del/trips):null;o.delivered_per_h=lh>0&&del>0?r1(del/lh):null;
      o.eta_breaches=br;o.breach_pct=del>0?r1(100*br/del):null;o.canc=sum(v,'canc_picker')+sum(v,'canc_rider');
      return o;
    });
  }
});
dash.calc('gsplit',{
  inputs:['mpstore'],
  fn:(s)=>{const t=(f)=>s.reduce((a,x)=>a+x[f],0);const kn=t('male')+t('female');return [{total:t('total'),male:t('male'),female:t('female'),not_recorded:t('not_recorded'),female_pct:kn>0?Math.round(1000*t('female')/kn)/10:null,on_roll:t('on_roll'),off_roll:t('off_roll'),stores:s.length}]}
});
function gk(f){const g=dash.data('gsplit');return g.status==='ok'&&g.data[0]?g.data[0][f]:null}
dash.draw('p_t_total',(el)=>{const v=gk('total');el.textContent=v==null?'—':String(v)});

function peopleTable(el,s){
  const pg=dash.data('pp');
  if(pg.status==='error'){el.appendChild(mk('div','jt-err','The people data did not load.'));return}
  if(pg.status!=='ok')return;
  const R=rng();
  const P=pg.data.filter((r)=>r.store===s.store).sort((a,b)=>((b.picked+b.delivered)-(a.picked+a.delivered))||(a.name<b.name?-1:1));
  if(!P.length){el.appendChild(mk('p','jt-how','No people found for this store.'));return}
  const act=P.filter((r)=>r.picked+r.delivered>0);
  const tot=(f)=>P.reduce((a,r)=>a+(r[f]||0),0);
  tileRow(el,[['People',P.length,'active here, '+fmtDate(R.from)+' to '+fmtDate(R.to)],['With orders',act.length,(P.length-act.length)+' picked or delivered none'],['Orders picked',tot('picked'),'by '+P.filter((r)=>r.picked>0).length+' people'],['Orders delivered',tot('delivered'),'by '+P.filter((r)=>r.delivered>0).length+' people']]);
  el.appendChild(mk('p','jt-how','Everyone deployed here (HRMS), busiest first, plus anyone not on the current roster who still picked or delivered here in these dates (role shown as Not on roster: left, moved, or a delivery-only role). Staff are shown by code only in this public copy. Picking and delivery are counted on the order date. Red: pick time 50% or more above this store, or 40%+ of deliveries breaching ETA.'));
  const W=mk('div','jt-wrap tall');const t=mk('table');
  const g=mk('tr');[['',4],['Picking',3],['Delivery',5],['',1]].forEach(([l,n])=>{const th=mk('th',l?'jt-grp':null,l);th.colSpan=n;g.appendChild(th)});t.appendChild(g);
  const hr=mk('tr');['Person','Role','Days worked','Login hours','Orders picked','Per login hour','Pick time per SKU (sec)','Orders delivered','Trips','Orders per trip','Per login hour','ETA breach %','Cancelled'].forEach((h,i)=>hr.appendChild(mk('th',i<2?null:'jt-n',h)));t.appendChild(hr);
  const pkS=P.reduce((a,r)=>a+(r.pk_sec||0),0),pkK=P.reduce((a,r)=>a+(r.pk_skus||0),0);const pmB=pkK>0?pkS/pkK:null;
  P.forEach((r)=>{
    const tr=mk('tr',r.picked+r.delivered>0?null:'jt-dim');
    const cells=[r.name,r.role,r.days,r.login_h,r.picked||'',r.picked_per_h,r.pick_sku,r.delivered||'',r.trips||'',r.opt,r.delivered_per_h,r.breach_pct,r.canc||''];
    cells.forEach((c,i)=>{
      const td=mk('td',i<2?null:'jt-n',c==null?'':String(c));
      if(i===6&&c!=null){const b=relBand(c,pmB,'sec');if(b&&b[0]==='bad')td.className+=' s-bad'}
      if(i===11&&c!=null&&c>=40)td.className+=' s-bad';else if(i===11&&c!=null&&c>=20)td.className+=' s-warn';
      tr.appendChild(td);
    });
    t.appendChild(tr);
  });
  const tt=mk('tr','jt-total');
  const wmin=pmB==null?null:Math.round(10*pmB)/10;const dh=tot('login_h');
  ['Store total','','',Math.round(10*dh)/10,tot('picked'),dh>0?Math.round(10*tot('picked')/dh)/10:null,wmin,tot('delivered'),tot('trips'),tot('trips')>0?Math.round(10*tot('delivered')/tot('trips'))/10:null,dh>0?Math.round(10*tot('delivered')/dh)/10:null,tot('delivered')>0?Math.round(10*100*tot('eta_breaches')/tot('delivered'))/10:null,tot('canc')||''].forEach((c,i)=>tt.appendChild(mk('td',i<2?null:'jt-n',c==null?'':String(c))));
  t.appendChild(tt);
  W.appendChild(t);el.appendChild(W);
}
function sparkSvg(vals,color){
  const w=84,h=22;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',w);svg.setAttribute('height',h);svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('class','jt-spark');svg.setAttribute('aria-hidden','true');
  const n=vals.length;if(n<2)return svg;
  const x=(i)=>2+i*(w-4)/(n-1),y=(v)=>h-2-(h-4)*Math.max(0,Math.min(100,v))/100;
  const ln=d3.line().defined((d)=>d!=null).x((d,i)=>x(i)).y((d)=>y(d));
  svgEl(svg,'line',{x1:2,x2:w-2,y1:y(85),y2:y(85),style:'stroke:#d0d5dd;stroke-dasharray:2 2'});
  svgEl(svg,'path',{d:ln(vals)||'',style:'fill:none;stroke-width:1.6;stroke:'+color});
  for(let i=n-1;i>=0;i--){if(vals[i]!=null){svgEl(svg,'circle',{cx:x(i),cy:y(vals[i]),r:2.4,style:'fill:'+color});break}}
  return svg;
}
function sortBy(rows,key,dir){
  return rows.slice().sort((a,b)=>{const x=a[key],y=b[key];if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return (x<y?-1:x>y?1:0)*dir});
}
dash.draw('stores_tbl',(el)=>{
  const dv=dash.data('drv'),sg=dash.data('stg'),dd=dash.data('dd');
  if([dv,sg,dd].some((g)=>g.status==='error')){el.replaceChildren(mk('div','jt-err','This table did not load.'));return}
  if([dv,sg,dd].some((g)=>g.status!=='ok')){el.replaceChildren();return}
  const view=sui.sv||'health';
  const bar=mk('div','jt-seg');
  [['health','Health and causes'],['stages','Order stages'],['people','People']].forEach(([k,l])=>{const b=mk('button',k===view?'on':null,l);b.type='button';b.onclick=()=>{sui.sv=k;sui.sk=null;dash.setLink(k==='people'?'people':'stability');dash.draw('stores_tbl')};bar.appendChild(b)});
  document.querySelectorAll('#p-view').forEach((p)=>{p.hidden=view!=='people'});
  if(view==='people'){
    el.replaceChildren(bar);
    dash.draw('stores_note');
    PPL_DRAWS.forEach((n)=>{try{dash.draw(n)}catch(e){}});
    return;
  }
  const sgm={};sg.data.forEach((r)=>{sgm[r.store]=r});
  const net=sg.data.find((r)=>r.isnet);
  const dates=rangeDates();const by={};dd.data.forEach((r)=>{(by[r.store]=by[r.store]||{})[r.date]=r.ser});
  const W=mk('div','jt-wrap tall');const t=mk('table');const hr=mk('tr');
  const key=sui.sk||(view==='health'?'ser':'dpain');const dir=sui.sk?(sui.sd||1):(view==='health'?1:-1);
  const head=(k,label,num)=>{const th=mk('th','jt-sortable'+(num?' jt-n':''),label+(k===key?(dir>0?' ▲':' ▼'):''));th.onclick=()=>{if(sui.sk===k)sui.sd=-(sui.sd||1);else{sui.sk=k;sui.sd=(k==='store'||k==='primary'||k==='status')?1:(k==='ser'||k==='rostfill'||k==='adherence')?1:-1}dash.draw('stores_tbl')};hr.appendChild(th)};
  const open=(td,store)=>{td.tabIndex=0;td.setAttribute('role','link');td.className='jt-link';td.onclick=()=>openStore(store);td.onkeydown=(e)=>{if(e.key==='Enter')openStore(store)}};
  if(view==='health'){
    [['store','Store'],['status','Status'],['ser','Serviceability %',1],['trend','Trend',0,1],['dod','vs yesterday',1],['rostfill','Roster filled %',1],['adherence','Turned up %',1],['disp','Rider wait (min)',1],['dpain','Deep pain %',1],['people','People',1],['primary','Main reason']].forEach(([k,l,n,ns])=>{if(ns)hr.appendChild(mk('th',null,l));else head(k,l,n)});
    t.appendChild(hr);
    const rows=dv.data.map((r)=>Object.assign({},r,{dpain:sgm[r.store]?sgm[r.store].dpain:null}));
    sortBy(rows,key,dir).forEach((r)=>{
      const tr=mk('tr');
      const c0=mk('td',null,r.store);open(c0,r.store);tr.appendChild(c0);
      const stc=mk('td');stc.appendChild(mk('span','jt-badge '+({'Stable':'ok','Watch':'warn','Unstable':'bad'}[r.status]||''),r.status));tr.appendChild(stc);
      const sc=mk('td','jt-n '+(r.ser==null?'':r.ser<65?'s-bad':r.ser<85?'s-warn':'s-ok'));
      if(r.ser!=null){const w=mk('div','jt-sercell');const m=mk('span','jt-meter');const i=mk('i');i.style.width=Math.min(100,r.ser)+'%';i.style.background=r.ser<65?'var(--color-bad)':r.ser<85?'#d97706':'var(--color-ok)';m.appendChild(i);w.appendChild(m);w.appendChild(document.createTextNode(String(r.ser)));sc.appendChild(w)}
      tr.appendChild(sc);
      const st=mk('td');const vals=dates.map((d)=>(by[r.store]||{})[d]);st.appendChild(sparkSvg(vals,r.status==='Unstable'?'#c0261d':r.status==='Watch'?'#d97706':'#15803d'));tr.appendChild(st);
      const num=(v,cls)=>mk('td','jt-n '+(cls||''),v==null?'':String(v));
      tr.appendChild(num(r.dod==null?null:(r.dod>0?'+'+r.dod:r.dod),r.dod==null?'':r.dod<=-10?'s-bad':r.dod<=-5?'s-warn':r.dod>=5?'s-ok':''));
      tr.appendChild(num(r.rostfill,r.rostfill==null?'':r.rostfill<85?'s-bad':r.rostfill<95?'s-warn':''));
      tr.appendChild(num(r.adherence,r.adherence==null?'':r.adherence<90?'s-bad':r.adherence<95?'s-warn':''));
      tr.appendChild(num(r.disp,r.disp==null?'':r.disp>=45?'s-bad':r.disp>=30?'s-warn':''));
      const dpt=num(r.dpain,'jt-cell');if(r.dpain!=null)dpt.style.background=bandCss(METRICS.dpain.band(r.dpain));tr.appendChild(dpt);
      tr.appendChild(num(r.people));
      tr.appendChild(mk('td','jt-sm',r.primary||''));
      t.appendChild(tr);
    });
  }else{
    head('store','Store');head('orders','Orders',1);head('dpain','Deep pain %',1);
    STG.forEach((st)=>head(st.k,st.label+' ('+st.unit+')',1));
    hr.appendChild(mk('th',null,'Furthest above network'));t.appendChild(hr);
    const addRow=(r)=>{
      const tr=mk('tr');const c0=mk('td',null,r.store);if(r.isnet)c0.style.fontWeight='600';else open(c0,r.store);tr.appendChild(c0);
      tr.appendChild(mk('td','jt-n',r.orders==null?'':String(r.orders)));
      const dp=mk('td','jt-n jt-cell',r.dpain==null?'':String(r.dpain));if(r.dpain!=null&&!r.isnet)dp.style.background=bandCss(METRICS.dpain.band(r.dpain));tr.appendChild(dp);
      STG.forEach((st)=>{const v=r[st.k];const td=mk('td','jt-n jt-cell',v==null?'':String(v));if(!r.isnet&&v!=null&&r.orders>=10){const b=relBand(v,net?net[st.k]:null,st.unit);if(b)td.style.background=bandCss(b)}tr.appendChild(td)});
      tr.appendChild(mk('td','jt-sm',r.big||''));t.appendChild(tr);
    };
    if(net){net.store=net.store||'Network';addRow(net)}
    sortBy(sg.data.filter((r)=>!r.isnet),key,dir).forEach(addRow);
  }
  W.appendChild(t);
  el.replaceChildren(bar,W);
  dash.draw('stores_note');
});
dash.draw('stores_note',(el)=>{
  const dv=dash.data('drv');const view=sui.sv||'health';
  if(view==='people'){el.textContent='Picking and delivery by person · pick a store below, dates at the top';return}
  if(dv.status!=='ok'){el.textContent='';return}
  el.textContent=dv.data.length+' stores · click a column to sort · click a store to open it'+(view==='stages'?' · minutes per delivered order, red 50%+ above network, amber 15%+':'');
});

dash.draw('stg_hour',(el)=>{
  const g=dash.data('drvhourly');
  if(g.status==='error'){el.replaceChildren(mk('div','jt-err','The hourly data did not load.'));return}
  if(g.status!=='ok'){el.replaceChildren();return}
  const R=rng();const G=geoNow();const rows=g.data.filter((r)=>r.date>=R.from&&r.date<=R.to&&geoOk(G,r.store));
  const hours=d3.range(7,22);const base=sumH(rows);
  const by={};rows.forEach((r)=>{(by[r.hour]=by[r.hour]||[]).push(r)});
  const sums=hours.map((h)=>sumH(by[h]||[]));
  const w=mk('div','jt-wrap');const t=mk('table','jt-heat');const hr=mk('tr');hr.appendChild(mk('th',null,'Stage'));hours.forEach((h)=>hr.appendChild(mk('th','jt-n',String(h))));hr.appendChild(mk('th','jt-n','All day'));t.appendChild(hr);
  const line=(label,fn,bandFn)=>{const tr=mk('tr');tr.appendChild(mk('td',null,label));sums.forEach((a)=>{const v=fn(a);const td=mk('td','jt-n jt-cell',v==null?'':String(v));if(v!=null&&a.delivered>=5){const b=bandFn(v);if(b)td.style.background=bandCss(b)}tr.appendChild(td)});const av=fn(base);tr.appendChild(mk('td','jt-n jt-cell',av==null?'':String(av)));t.appendChild(tr)};
  line('Serviceability %',(a)=>a.sessions>0?Math.round(1000*(1-a.unserviceable/a.sessions))/10:null,(v)=>METRICS.ser.band(v));
  line('Deep pain %',(a)=>a.delivered>0?Math.round(1000*a.dp/a.delivered)/10:null,(v)=>METRICS.dpain.band(v));
  line('Orders delivered',(a)=>a.delivered>0?a.delivered:null,()=>null);
  const cg=dash.data('crewhourly');const crew={};let crewAll=0;
  if(cg.status==='ok'){cg.data.forEach((r)=>{if(r.date>=R.from&&r.date<=R.to&&geoOk(G,r.store)){const v=+r.crew_hours||0;crew[r.hour]=(crew[r.hour]||0)+v;crewAll+=v}})}
  const lineV=(label,fn,all)=>{const tr=mk('tr');tr.appendChild(mk('td',null,label));hours.forEach((h,i)=>{const v=fn(h,i);tr.appendChild(mk('td','jt-n jt-cell',v==null?'':String(v)))});tr.appendChild(mk('td','jt-n jt-cell',all==null?'':String(all)));t.appendChild(tr)};
  const cmsg=cg.status==='error'?'did not load':null;
  lineV('Crew login hours'+(cmsg?' ('+cmsg+')':''),(h)=>crew[h]>0?Math.round(crew[h]):null,crewAll>0?Math.round(crewAll):null);
  lineV('Orders per crew login hour',(h,i)=>crew[h]>0?Math.round(100*sums[i].delivered/crew[h])/100:null,crewAll>0?Math.round(100*base.delivered/crewAll)/100:null);
  STG.forEach((st)=>{const bv=stv(base,st);line(st.label+' ('+st.unit+')',(a)=>stv(a,st),(v)=>relBand(v,bv,st.unit))});
  w.appendChild(t);el.replaceChildren(w);
});

// ---- People view ----
const P5=[{key:'s1',stage:'Picker assign',parts:[['n1','t1']]},{key:'s3',stage:'Picking',parts:[['n3','t3']]},{key:'s4',stage:'Rider assign',parts:[['n4','t4']]},{key:'s5',stage:'Dispatch',parts:[['n5','t5']]},{key:'del',stage:'Delivery',parts:[['n6','t6'],['n7','t7']]}];
const pStore=()=>{const p=dash.params()||{};return p.pstore||''};
dash.calc('ppl_stg',{
  inputs:['drvhourly','stores'],
  fn:(hourly,storeList)=>{
    const R=rng(),st=pStore(),G=geoMap(storeList);
    const a=sumH(hourly.filter((r)=>r.date>=R.from&&r.date<=R.to&&(!st||r.store===st)&&geoOk(G,r.store)));
    const rows=P5.map((s)=>{let m=0,ok=false;s.parts.forEach(([n,t])=>{if(a[n]>0){m+=a[t]/a[n]/60;ok=true}});return {key:s.key,stage:s.stage,raw:ok?m:null,orders:a[s.parts[0][0]]}});
    const tot=rows.reduce((x,r)=>x+(r.raw||0),0);
    return rows.map((r)=>({key:r.key,stage:r.stage,min:r.raw==null?null:Math.round(r.raw*10)/10,share:r.raw!=null&&tot>0?Math.round(100*r.raw/tot):null,orders:r.orders}));
  }
});
dash.calc('ppl_kpi',{
  inputs:['ppl_stg','dd','peopledaily','stores'],
  fn:(stages,days,people,storeList)=>{
    const R=rng(),st=pStore(),G=geoMap(storeList);const inR=(r)=>r.date>=R.from&&r.date<=R.to&&(!st||r.store===st)&&geoOk(G,r.store);
    const s=stages.filter((r)=>r.min!=null).slice().sort((a,b)=>b.min-a.min);
    const d=days.filter(inR);const sm=(f)=>d.reduce((x,r)=>x+(r[f]||0),0);
    const p=people.filter(inR);const sp=(f)=>p.reduce((x,r)=>x+(+r[f]||0),0);
    const placed=sm('placed'),del=sm('orders'),canc=sm('canc'),dp=sm('dp'),trips=sp('trips'),tdel=sp('delivered');
    return [{top_stage:s[0]?s[0].stage:null,top_min:s[0]?s[0].min:null,second_stage:s[1]?s[1].stage:null,second_min:s[1]?s[1].min:null,
      dp:dp,dp_pct:del>0?Math.round(1000*dp/del)/10:null,late_eta:sp('eta_breaches'),
      opt:trips>0?Math.round(100*tdel/trips)/100:null,trips:trips,trip_orders:tdel,
      placed:placed,delivered:del,cancelled:canc,other:Math.max(0,placed-del-canc)}];
  }
});
function pplRows(people,pick,storeList){
  const R=rng(),st=pStore(),G=geoMap(storeList);const by={};
  people.forEach((r)=>{if(r.date<R.from||r.date>R.to||(st&&r.store!==st)||!geoOk(G,r.store))return;const k=r.store+'|'+r.person_id;(by[k]=by[k]||[]).push(r)});
  const s=(v,f)=>v.reduce((x,y)=>x+(+y[f]||0),0);const r1=(v)=>v==null?null:Math.round(v*10)/10;
  return Object.keys(by).map((k)=>{
    const v=by[k],f=v[0];const picked=s(v,'picked'),del=s(v,'delivered'),lh=s(v,'login_hours'),psec=s(v,'pick_sec'),psk=s(v,'pick_skus'),trips=s(v,'trips'),br=s(v,'eta_breaches');
    return pick?{pid:k,name:f.name,store:f.store,picked:picked,skus_per_order:picked>0&&psk>0?r1(psk/picked):null,pick_min:picked>0&&psec>0?r1(psec/picked/60):null,sec_per_sku:psk>0?r1(psec/psk):null,pk_sec:psec,pk_skus:psk,login_h:r1(lh),per_hour:lh>0&&picked>0?r1(picked/lh):null,canc:s(v,'canc_picker')}
      :{pid:k,name:f.name,store:f.store,delivered:del,trips:trips,opt:trips>0?Math.round(100*del/trips)/100:null,login_h:r1(lh),per_hour:lh>0&&del>0?r1(del/lh):null,eta_breaches:br,breach_pct:del>0?r1(100*br/del):null,canc:s(v,'canc_rider')};
  }).filter((r)=>pick?r.picked>0:r.delivered>0).sort((a,b)=>pick?(b.picked-a.picked):(b.delivered-a.delivered));
}
dash.calc('ppl_pick',{inputs:['peopledaily','stores'],fn:(people,storeList)=>pplRows(people,true,storeList)});
dash.calc('ppl_agent',{inputs:['peopledaily','stores'],fn:(people,storeList)=>pplRows(people,false,storeList)});
dash.draw('ppl_store',(sel)=>{
  const g=dash.data('dd');const list=g.status==='ok'?Array.from(new Set(g.data.map((r)=>r.store))).sort():[];
  sel.replaceChildren(new Option('All live stores',''),...list.map((x)=>new Option(x,x)));
  sel.value=list.indexOf(pStore())>=0?pStore():'';
  sel.onchange=()=>dash.setParams({pstore:sel.value||null});
});
dash.draw('ppl_note',(el)=>{
  const g=dash.data('peopledaily');if(g.status!=='ok'||!g.data.length){el.textContent='—';return}
  let a=g.data[0].date,b=a;g.data.forEach((r)=>{if(r.date<a)a=r.date;if(r.date>b)b=r.date});
  const R=rng();el.textContent='Per-person numbers cover '+fmtDate(a)+' to '+fmtDate(b)+(R.from<a||R.to>b?'; dates outside that show no people.':'.')+' Showing '+fmtDate(R.from)+' to '+fmtDate(R.to)+'.';
});
const pkRow=()=>{const g=dash.data('ppl_kpi');return g.status==='ok'&&g.data[0]?g.data[0]:null};
dash.draw('pk_t',(el)=>{const r=pkRow();const v=r?r[el.getAttribute('data-field')]:null;el.textContent=v==null?'—':String(v)});
dash.draw('pk_dp',(el)=>{const r=pkRow();el.textContent=r&&r.dp!=null?String(r.dp):'—';const p=r?r.dp_pct:null;el.className='jt-big jt-v '+(p==null?'':p>=20?'bad':p>=10?'warn':'ok')});
dash.draw('ps',(el)=>{
  const g=dash.data('ppl_stg');const key=(el.getAttribute('data-where')||'').split('=')[1];const f=el.getAttribute('data-field');
  const rows=g.status==='ok'?g.data:[];const r=rows.find((x)=>x.key===key);
  el.textContent=r&&r[f]!=null?String(r[f]):'—';
  if(f==='min'){
    let top=null;rows.forEach((x)=>{if(x.min!=null&&(!top||x.min>top.min))top=x});
    const card=el.closest('.jt-stage');if(card){const on=!!(top&&r&&top.key===r.key);card.classList.toggle('top',on);card.querySelectorAll('.jt-hi').forEach((h)=>{h.hidden=!on})}
  }
});
dash.draw('ppl_n',(el)=>{const g=dash.data(el.getAttribute('data-source'));el.textContent=g.status==='ok'?String(g.data.length):'—'});
function pplBody(tb,src,cols,flag,emptyMsg){
  const g=dash.data(src);
  const msg=(t,cls)=>{const tr=mk('tr');const td=mk('td',cls||'jt-empty',t);td.colSpan=cols.length+1;tr.appendChild(td);tb.replaceChildren(tr)};
  if(g.status==='error'){msg('This table did not load.','jt-err');return}
  if(g.status!=='ok'){tb.replaceChildren();return}
  if(!g.data.length){msg(emptyMsg);return}
  const st=pStore();
  tb.replaceChildren(...g.data.map((r)=>{
    const tr=mk('tr');
    const c0=mk('td');c0.appendChild(mk('div','jt-pname',r.name||'Unnamed'));c0.appendChild(mk('div','jt-psub',flag.sub(r)+(st?'':' · '+r.store)));tr.appendChild(c0);
    cols.forEach((c)=>{const v=r[c];const td=mk('td','jt-n',v==null||v===''?'':String(v));const cl=flag.cls(c,v,g.data);if(cl)td.className+=' '+cl;tr.appendChild(td)});
    return tr;
  }));
}
dash.draw('ppl_rows_pick',(tb)=>{
  pplBody(tb,'ppl_pick',['picked','skus_per_order','pick_min','sec_per_sku','login_h','per_hour','canc'],{
    sub:(r)=>(r.skus_per_order==null?'':r.skus_per_order+' avg SKUs'),
    cls:(c,v,all)=>{if(c==='canc'&&v>0)return 's-warn';if(c!=='sec_per_sku'||v==null)return '';const s=all.reduce((x,r)=>x+(r.pk_sec||0),0),k=all.reduce((x,r)=>x+(r.pk_skus||0),0);const b=relBand(v,k>0?s/k:null,'sec');return b?(b[0]==='bad'?'s-bad':'s-warn'):''}
  },'Nobody picked an order in these dates here.');
});
dash.draw('ppl_rows_agent',(tb)=>{
  pplBody(tb,'ppl_agent',['delivered','trips','opt','login_h','per_hour','eta_breaches','breach_pct','canc'],{
    sub:(r)=>r.delivered+' delivered · '+r.eta_breaches+' late',
    cls:(c,v)=>{if(c==='canc'&&v>0)return 's-warn';if(c==='breach_pct'&&v!=null)return v>=40?'s-bad':v>=20?'s-warn':'';return ''}
  },'Nobody delivered an order in these dates here.');
});
const PPL_DRAWS=['ppl_store','ppl_note','pk_t','pk_dp','ps','ppl_n','ppl_rows_pick','ppl_rows_agent'];

const tabs=[['stability','tab-stability'],['store','tab-store']];
function showTab(name,link){
  tabs.forEach(([n,id])=>{document.querySelectorAll('#'+id).forEach((p)=>{p.hidden=n!==name})});
  dash.setLink(link||name);
  if(name==='stability'){Object.keys({}).length;dash.setParams({})}
}
function openStore(store){
  sui.store=store;sui.sub='ov';showTab('store','store-'+slugOf(store));
  dash.draw('d_store');dash.draw('drill');
  try{window.scrollTo(0,0)}catch(e){}
}
document.querySelectorAll('#store-back').forEach((b)=>{b.onclick=()=>showTab('stability')});
if(location.hash==='#people'){sui.sv='people'}
else if(location.hash.indexOf('#store-')===0){sui.pending=location.hash.slice(7);showTab('store',location.hash.slice(1))}
