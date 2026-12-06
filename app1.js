const fmtDate=(iso)=>iso?d3.utcFormat('%-d %b')(new Date(iso+'T00:00:00Z')):'';
const fmt1=d3.format(',.1~f');
const DCK=(m)=>{const o={};m.filter((x)=>x.role==='Delivery CSA').forEach((x)=>{o[x.store+'|'+x.person_id]=1});return o};
function geoMap(st){const m={};(Array.isArray(st)?st:[]).forEach((r)=>{if(r&&r.store)m[r.store]=r});return m}
function geoOk(m,store){const p=dash.params()||{};if(!p.state&&!p.city)return true;const g=m[store];if(!g)return false;if(p.state&&g.state!==p.state)return false;if(p.city&&g.city!==p.city)return false;return true}
function geoNow(){const g=dash.data('stores');return geoMap(g.status==='ok'?g.data:[])}
function mk(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}

let lastMax='2026-12-05';
const DMIN='2026-08-03';
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
function rng(){const p=dash.params()||{};const to=(p.to&&p.to<=lastMax)?p.to:lastMax;let from=p.from||addDays(to,-6);if(from>to)from=to;return {from:from,to:to}}
function rangeDates(){const r=rng();const a=[];for(let d=r.from;d<=r.to;d=addDays(d,1))a.push(d);return a.slice(-31)}
const STG=[
  {k:'s1',label:'Picker assignment',sub:'confirmed to picker assigned',n:'n1',t:'t1',unit:'min',add:true},
  {k:'s2',label:'Picker accept to start',sub:'picker assigned to picking started',n:'n2',t:'t2',unit:'min',add:true},
  {k:'s3',label:'Picking and packing',sub:'picking started to packed',n:'n3',t:'t3',unit:'min',add:true},
  {k:'psku',label:'Pick time per SKU',sub:'packing seconds per billed item',n:'npk',t:'tpk',d:'tsku',unit:'sec'},
  {k:'s4',label:'Rider assignment',sub:'packed to rider assigned',n:'n4',t:'t4',unit:'min',add:true},
  {k:'s5',label:'Rider to pickup',sub:'rider assigned to order picked up',n:'n5',t:'t5',unit:'min',add:true},
  {k:'s6',label:'Ride to customer',sub:'pickup to at customer',n:'n6',t:'t6',unit:'min',add:true},
  {k:'s7',label:'Customer handover',sub:'at customer to delivered',n:'n7',t:'t7',unit:'min',add:true},
  {k:'back',label:'Return to store',sub:'last drop to back at store, per trip',n:'nb',t:'tb',unit:'min'},
  {k:'tot',label:'Order to customer',sub:'confirmed to at customer',n:'nt',t:'tt',unit:'min'}
];
const SUMK=['sessions','unserviceable','delivered','placed','dp','n1','t1','n2','t2','n3','t3','n4','t4','n5','t5','n6','t6','n7','t7','nb','tb','npk','tpk','nt','tt','tsku'];
function sumH(rows){const a={};SUMK.forEach((k)=>{a[k]=0});rows.forEach((r)=>{SUMK.forEach((k)=>{a[k]+=(+r[k]||0)})});return a}
function stv(a,st){let v;if(st.d)v=a[st.d]>0?a[st.t]/a[st.d]:null;else v=a[st.n]>0?a[st.t]/a[st.n]/60:null;return v==null?null:Math.round(v*10)/10}
dash.calc('stg',{
  inputs:['drvhourly','stores'],
  fn:(h,storeList)=>{
    const R=rng();const G=geoMap(storeList);const rows=h.filter((r)=>r.date>=R.from&&r.date<=R.to&&geoOk(G,r.store));
    const by={};rows.forEach((r)=>{(by[r.store]=by[r.store]||[]).push(r)});
    const net=sumH(rows);
    const mkrow=(k,a)=>{const o={store:k,orders:a.delivered,dpain:a.delivered>0?Math.round(1000*a.dp/a.delivered)/10:null};STG.forEach((s)=>{o[s.k]=stv(a,s)});return o};
    const out=Object.keys(by).map((k)=>{
      const a=sumH(by[k]);const o=mkrow(k,a);
      let best=null,bx=0;STG.filter((x)=>x.add).forEach((x)=>{const v=stv(a,x),n=stv(net,x);if(v!=null&&n!=null&&a[x.n]>=10&&v-n>bx){bx=v-n;best=x}});
      o.big=a.delivered<10?'Too few orders':best?best.label+' (+'+Math.round(bx*10)/10+' min)':'None above network';
      return o;
    }).sort((x,y)=>(y.dpain==null?-1:y.dpain)-(x.dpain==null?-1:x.dpain));
    const n=mkrow('All live stores',net);n.isnet=true;n.big='';out.push(n);
    return out;
  }
});
dash.calc('dd',{
  inputs:['drvdaily','peopledaily','manpower','stores'],
  fn:(d,pd0,mp0,storeList)=>{
    const mxd=d.reduce((m,r)=>r.date>m?r.date:m,'');if(mxd)lastMax=mxd;
    const G=geoMap(storeList);d=d.filter((r)=>geoOk(G,r.store));
    const dck=DCK(mp0);const pd=pd0.filter((p)=>!dck[p.store+'|'+p.person_id]);
    const dcr={};pd0.forEach((p)=>{if(dck[p.store+'|'+p.person_id]&&+p.delivered>0){const k=p.store+'|'+p.date;dcr[k]=(dcr[k]||0)+1}});
    const lh={};pd.forEach((p)=>{const k=p.store+'|'+p.date;lh[k]=(lh[k]||0)+(+p.login_hours||0)});
    return d.map((r)=>{
      const n=(x)=>x==null?null:+x;const ros=n(r.ros),asg=n(r.asg),pres=n(r.pres);const L=lh[r.store+'|'+r.date];
      return {store:r.store,date:r.date,launch_date:r.launch_date,
        day:Math.round((Date.parse(r.date+'T00:00:00Z')-Date.parse(r.launch_date+'T00:00:00Z'))/864e5),
        ser:r.s>0?Math.round(1000*(1-r.u/r.s))/10:null,
        sessions:n(r.s),unserv:n(r.u),dp:n(r.dp),
        dpain:r.del>0?Math.round(1000*r.dp/r.del)/10:null,
        orders:n(r.del),placed:n(r.placed),canc:n(r.canc),riders:r.riders==null?null:Math.max(0,+r.riders-(dcr[r.store+'|'+r.date]||0)),pickers:n(r.pickers),
        opr:(r.riders-(dcr[r.store+'|'+r.date]||0))>0?Math.round(10*r.del/(r.riders-(dcr[r.store+'|'+r.date]||0)))/10:null,
        roster:ros,assigned:asg,present:pres,budget:n(r.bud),actual:n(r.act),
        rostfill:ros>0?Math.round(1000*asg/ros)/10:null,
        adh:asg>0?Math.round(1000*pres/asg)/10:null,
        login_h:L==null?null:Math.round(L*10)/10,
        disp:n(r.disp),tot:n(r.tot),pick_sku:n(r.pick_sku_sec),
        hand:n(r.l_hand)||0,norider:n(r.l_nr)||0,nopick:(n(r.l_np)||0)+(n(r.l_npr)||0),pick:n(r.l_pick)||0,trav:n(r.l_trav)||0,closed:n(r.l_closed)||0,manual:n(r.l_manual)||0,lost:n(r.lost)};
    });
  }
});
dash.calc('drv',{
  inputs:['dd','manpower'],
  fn:(dd,manpower0)=>{
    const manpower=manpower0.filter((x)=>x.role!=='Delivery CSA');
    const R=rng();
    const by={};dd.filter((r)=>r.date>=R.from&&r.date<=R.to).forEach((r)=>{(by[r.store]=by[r.store]||[]).push(r)});
    const mp={};manpower.forEach((m)=>{(mp[m.store]=mp[m.store]||[]).push(m)});
    const avg=(a)=>{a=a.filter((x)=>x!=null);return a.length?a.reduce((x,y)=>x+y,0)/a.length:null};
    const sum=(a)=>a.reduce((x,y)=>x+(y||0),0);
    const r1=(v)=>v==null?null:Math.round(v*10)/10;
    const t0=new Date();const td=Date.UTC(t0.getFullYear(),t0.getMonth(),t0.getDate());
    return Object.keys(by).map((k)=>{
      const v=by[k].slice().sort((a,b)=>a.date<b.date?-1:1);
      const ser=r1(100*(1-sum(v.map((x)=>x.unserv))/sum(v.map((x)=>x.sessions))));
      const sers=v.map((x)=>x.ser).filter((x)=>x!=null);
      const lo=sers.length?Math.min.apply(null,sers):null;
      const half=Math.floor(sers.length/2);
      const trend=sers.length>=4?r1(avg(sers.slice(sers.length-half))-avg(sers.slice(0,half))):null;
      const dod=sers.length>=2?r1(sers[sers.length-1]-sers[sers.length-2]):null;
      const dpain=r1(100*sum(v.map((x)=>x.dp))/Math.max(1,sum(v.map((x)=>x.orders))));
      const disp=r1(avg(v.map((x)=>x.disp)));
      const ro=avg(v.map((x)=>x.roster)),as=avg(v.map((x)=>x.assigned)),pr=avg(v.map((x)=>x.present)),bud=avg(v.map((x)=>x.budget)),act=avg(v.map((x)=>x.actual));
      const unfilled=ro>0?100*(ro-as)/ro:0,noshow=as>0?100*(as-pr)/as:0;
      const hcb=bud>0?100*act/bud:null;
      const lhv=v.filter((x)=>x.login_h!=null&&x.present>0);const hrs=lhv.length?sum(lhv.map((x)=>x.login_h))/sum(lhv.map((x)=>x.present)):null;
      const M=mp[k]||[];const known=M.filter((x)=>x.gender!=='Not recorded');
      const new14=M.length?100*M.filter((x)=>(td-Date.parse(x.joined+'T00:00:00Z'))/864e5<=14).length/M.length:null;
      const R={hand:sum(v.map((x)=>x.hand)),nr:sum(v.map((x)=>x.norider)),np:sum(v.map((x)=>x.nopick)),pk:sum(v.map((x)=>x.pick)),tr:sum(v.map((x)=>x.trav)),cl:sum(v.map((x)=>x.closed)),mn:sum(v.map((x)=>x.manual))};
      const T=Math.max(1,R.hand+R.nr+R.np+R.pk+R.tr+R.cl+R.mn);
      const sh=(x)=>Math.round(1000*x/T)/10;
      const days=v.length;
      const status=days<3?'Too new':(ser>=85&&lo>=70)?'Stable':ser<65?'Unstable':'Watch';
      const flags=[];const cats=[];
      const add=(cat,text)=>{cats.push(cat);flags.push(text)};
      if(status!=='Stable'&&status!=='Too new'){
        if(unfilled>=15)add('Roster not filled','Roster not filled ('+Math.round(unfilled)+'% of slots)');
        if(noshow>=10)add('No-shows','No-shows ('+Math.round(noshow)+'% of assigned)');
        if((disp!=null&&disp>=30)||(sh(R.hand+R.nr)>=60&&ser<85))add('Dispatch / rider capacity','Dispatch / rider capacity (wait '+(disp==null?'n/a':Math.round(disp)+' min')+')');
        if(hcb!=null&&hcb<85)add('Under-hired','Under-hired ('+Math.round(hcb)+'% of budget)');
        if(sh(R.pk)>=25)add('Slow picking','Slow picking ('+sh(R.pk)+'% of lost sessions)');
        if(sh(R.np)>=15)add('No picker','No picker ('+sh(R.np)+'% of lost sessions)');
        if(sh(R.cl)>=15)add('Store closed','Store closed ('+sh(R.cl)+'% of lost sessions)');
        if(new14!=null&&new14>=40)add('Many new joiners','Many new joiners ('+Math.round(new14)+'% joined in 14 days)');
        if(!flags.length)add('No clear driver','No clear driver in these numbers');
      }
      return {store:k,launch_date:v[0].launch_date,days_live:Math.round((td-Date.parse(v[0].launch_date+'T00:00:00Z'))/864e5),days:days,status:status,ser:ser,ser_min:lo,trend:trend,dod:dod,dpain:dpain,disp:disp,
        roster:r1(ro),assigned:r1(as),present:r1(pr),unfilled:r1(unfilled),noshow:r1(noshow),
        rostfill:ro>0?r1(100*as/ro):null,adherence:as>0?r1(100*pr/as):null,hcb:r1(hcb),hrs_pp:r1(hrs),
        people:M.length,female_pct:known.length?r1(100*known.filter((x)=>x.gender==='Female').length/known.length):null,new14_pct:r1(new14),
        staffing:r1(ro)+' / '+r1(as)+' / '+r1(pr),riders:r1(avg(v.map((x)=>x.riders))),orders:Math.round(avg(v.map((x)=>x.orders))||0),
        hand_sh:sh(R.hand+R.nr),pick_sh:sh(R.pk),np_sh:sh(R.np),
        cat:status==='Stable'?'Stable':status==='Too new'?'Too new':cats[0],
        primary:status==='Stable'?'None, stable':status==='Too new'?'Too early to say':flags[0],flags:flags.join('; ')};
    }).sort((a,b)=>a.ser-b.ser);
  }
});
dash.calc('drvkpi',{
  inputs:['drv','dd'],
  fn:(drv,dd)=>{
    const maxd=rng().to;
    const day=(n)=>new Date(Date.parse(maxd+'T00:00:00Z')-n*864e5).toISOString().slice(0,10);
    const net=(date)=>{const x=dd.filter((r)=>r.date===date);const s=x.reduce((a,r)=>a+(r.sessions||0),0),u=x.reduce((a,r)=>a+(r.unserv||0),0);return s>0?Math.round(1000*(1-u/s))/10:null};
    const R=rng();const rr=dd.filter((r)=>r.date>=R.from&&r.date<=R.to);const sm=(f)=>rr.reduce((a,r)=>a+(r[f]||0),0);
    const dsp=drv.map((x)=>x.disp).filter((x)=>x!=null);
    return [{ser_avg:sm('sessions')>0?Math.round(1000*(1-sm('unserv')/sm('sessions')))/10:null,dp_avg:sm('orders')>0?Math.round(1000*sm('dp')/sm('orders'))/10:null,disp_avg:dsp.length?Math.round(10*dsp.reduce((a,b)=>a+b,0)/dsp.length)/10:null,n:drv.length,stable:drv.filter((s)=>s.status==='Stable').length,watch:drv.filter((s)=>s.status==='Watch').length,unstable:drv.filter((s)=>s.status==='Unstable').length,too_new:drv.filter((s)=>s.status==='Too new').length,
      net_last:net(maxd),net_yday:net(day(1)),net_prev:net(day(7)),worse:drv.filter((s)=>s.dod!=null&&s.dod<=-5).length,better:drv.filter((s)=>s.dod!=null&&s.dod>=5).length}];
  }
});
dash.calc('net',{
  inputs:['dd'],
  fn:(dd)=>{
    const R=rng();
    const by={};dd.filter((r)=>r.date>=R.from&&r.date<=R.to).forEach((r)=>{(by[r.date]=by[r.date]||[]).push(r)});
    const sum=(a,f)=>a.reduce((x,y)=>x+(y[f]||0),0);
    return Object.keys(by).sort().map((k)=>{const x=by[k];const s=sum(x,'sessions'),u=sum(x,'unserv'),o=sum(x,'orders');return {date:k,stores:x.length,ser:s>0?Math.round(1000*(1-u/s))/10:null,dpain:o>0?Math.round(1000*sum(x,'dp')/o)/10:null,orders:o}});
  }
});
dash.calc('mix',{
  inputs:['drv'],
  fn:(drv)=>{const c={};drv.forEach((s)=>{c[s.cat]=(c[s.cat]||0)+1});return Object.keys(c).map((k)=>({driver:k,stores:c[k]})).sort((a,b)=>b.stores-a.stores)}
});
function dk(f){const g=dash.data('drvkpi');return g.status==='ok'&&g.data[0]?g.data[0][f]:null}
[['s_k_ser','ser_avg','%'],['s_k_dp','dp_avg','%'],['s_k_disp','disp_avg',' min']].forEach(([n,f,u])=>{dash.draw(n,(el)=>{const v=dk(f);el.textContent=v==null?'—':v+u;const c=v==null?'':n==='s_k_ser'?(v<65?'bad':v<85?'warn':'ok'):n==='s_k_dp'?(v>=20?'bad':v>=10?'warn':'ok'):(v>=45?'bad':v>=30?'warn':'ok');el.className='jt-v '+c})});
dash.draw('health_bar',(el)=>{
  const k=dash.data('drvkpi');if(k.status!=='ok'||!k.data[0]){el.replaceChildren();return}
  const d=k.data[0];const items=[['Stable',d.stable,'ok'],['Watch',d.watch,'warn'],['Unstable',d.unstable,'bad'],['Too new',d.too_new,'na']];
  const tot=Math.max(1,items.reduce((a,x)=>a+x[1],0));
  const bar=mk('div','jt-stack');items.forEach(([l,n,c])=>{if(n>0){const i=mk('i',c);i.style.width=(100*n/tot)+'%';i.title=l+' '+n;bar.appendChild(i)}});
  const lg=mk('div','jt-hl');items.forEach(([l,n,c])=>{const s=mk('span');s.appendChild(mk('i',c));s.appendChild(document.createTextNode(l+' '));s.appendChild(mk('b',null,String(n)));lg.appendChild(s)});
  el.replaceChildren(mk('b','jt-v',d.n+' live stores'),bar,lg);
});
dash.draw('asof_live',(el)=>{const r=rng();el.textContent='Data up to '+fmtDate(lastMax)+' · showing '+fmtDate(r.from)+' to '+fmtDate(r.to)});
dash.draw('s_k_ser_sub',(el)=>{const a=dk('net_last'),b=dk('net_yday');el.textContent=a==null?'target 85%':'latest day '+a+'%'+(b==null?'':', day before '+b+'%')+' · target 85%'});

const sui={metric:'ser',store:'',pending:null};
const slugOf=(x)=>x.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function resolvePending(list){if(sui.pending){const m=list.find((x)=>slugOf(x.store)===sui.pending);if(m)sui.store=m.store;sui.pending=null}}
const METRICS={
  ser:{label:'Serviceability %',band:(v)=>v<50?['bad',55]:v<70?['bad',30]:v<85?['warn',30]:['ok',22]},
  dpain:{label:'D-pain %',band:(v)=>v>=40?['bad',55]:v>=20?['bad',30]:v>=10?['warn',30]:['ok',22]},
  disp:{label:'Dispatch wait (min)',band:(v)=>v>=45?['bad',45]:v>=30?['warn',30]:['ok',22]},
  rostfill:{label:'Roster filled %',band:(v)=>v<70?['bad',55]:v<85?['bad',30]:v<95?['warn',30]:['ok',22]},
  adh:{label:'Attendance adherence %',band:(v)=>v<85?['bad',55]:v<92?['bad',30]:v<97?['warn',30]:['ok',22]},
  orders:{label:'Orders delivered',band:null},riders:{label:'Riders who delivered',band:null},opr:{label:'Orders per rider',band:null}
};
const bandCss=(b)=>b?'color-mix(in srgb, var(--color-'+b[0]+') '+b[1]+'%, transparent)':'';
const dFmt=d3.utcFormat('%-d %b');

function dateUi(){
  const r=rng();const p=dash.params()||{};
  document.querySelectorAll('#g-from').forEach((i)=>{i.value=r.from});
  document.querySelectorAll('#g-to').forEach((i)=>{i.value=r.to});
  document.querySelectorAll('#g-preset').forEach((i)=>{i.value=p.preset||'7'});
}
function applyRange(from,to,preset){
  dash.setParams({from:from,to:to,preset:preset});
  dateUi();dash.draw('g_note');
}
document.querySelectorAll('#g-preset').forEach((s)=>{s.onchange=()=>{
  const v=s.value;if(v==='custom'){const r=rng();applyRange(r.from,r.to,'custom');return}
  const to=lastMax;applyRange(v==='all'?DMIN:addDays(to,-(+v-1)),to,v);
}});
document.querySelectorAll('#g-from').forEach((i)=>{i.onchange=()=>{const r=rng();let f=i.value||r.from;const t=r.to<f?f:r.to;applyRange(f,t,'custom')}});
document.querySelectorAll('#g-to').forEach((i)=>{i.onchange=()=>{const r=rng();let t=i.value||r.to;const f=r.from>t?t:r.from;applyRange(f,t,'custom')}});
dateUi();
dash.draw('g_note',(el)=>{const r=rng();const n=Math.round((Date.parse(r.to)-Date.parse(r.from))/864e5)+1;el.textContent='Showing '+fmtDate(r.from)+' to '+fmtDate(r.to)+(n>31?' (day-by-day grids show the last 31 days; totals use the whole range)':'')+'.';dateUi()});
function geoLive(){
  const s=dash.data('stores'),d=dash.data('drvdaily');
  if(s.status!=='ok'||d.status!=='ok')return [];
  const live={};d.data.forEach((r)=>{live[r.store]=1});
  return s.data.filter((r)=>live[r.store]&&r.state&&r.city);
}
dash.draw('g_state',(sel)=>{
  const p=dash.params()||{};const list=Array.from(new Set(geoLive().map((r)=>r.state))).sort();
  sel.replaceChildren(new Option('All states',''),...list.map((x)=>new Option(x,x)));
  sel.value=list.indexOf(p.state)>=0?p.state:'';
  sel.onchange=()=>{const v=sel.value||null;const q=dash.params()||{};const keepCity=v&&q.city&&geoLive().some((r)=>r.state===v&&r.city===q.city);dash.setParams({state:v,city:keepCity?q.city:null,pstore:null})};
});
dash.draw('g_city',(sel)=>{
  const p=dash.params()||{};const list=Array.from(new Set(geoLive().filter((r)=>!p.state||r.state===p.state).map((r)=>r.city))).sort();
  sel.replaceChildren(new Option('All cities',''),...list.map((x)=>new Option(x,x)));
  sel.value=list.indexOf(p.city)>=0?p.city:'';
  sel.onchange=()=>dash.setParams({city:sel.value||null,pstore:null});
});
dash.draw('d_store',(sel)=>{
  const v=dash.data('drv');if(v.status!=='ok'){sel.replaceChildren();return}
  resolvePending(v.data);
  sel.replaceChildren(...v.data.map((s)=>new Option(s.store+' ('+s.status+')',s.store)));
  if(!sui.store||!v.data.some((s)=>s.store===sui.store))sui.store=v.data.length?v.data[0].store:'';
  sel.value=sui.store;
  sel.onchange=()=>{sui.store=sel.value;dash.setLink('store-'+slugOf(sui.store));dash.draw('drill')};
});

function svgEl(parent,tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.keys(attrs||{}).forEach((k)=>e.setAttribute(k,attrs[k]));parent.appendChild(e);return e}
function chartBox(parent,title,note){const b=mk('div','jt-chart');b.appendChild(mk('h3','jt-ch',title));if(note)b.appendChild(mk('p','jt-how',note));parent.appendChild(b);return b}
function legend(box,items){const l=mk('div','jt-legend');items.forEach(([name,color])=>{const s=mk('span','jt-lg');const sw=mk('i');sw.style.background=color;s.appendChild(sw);s.appendChild(document.createTextNode(name));l.appendChild(s)});box.appendChild(l)}
function lineChart(box,xs,series,opts){
  opts=opts||{};const w=Math.max(280,box.clientWidth||600),h=170,m={l:38,r:10,t:8,b:22};
  const svg=svgEl(box,'svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img','aria-label':opts.label||'Line chart'});
  const all=[].concat.apply([],series.map((s)=>s.vals)).filter((x)=>x!=null);
  const lo=opts.min!=null?opts.min:Math.min(0,Math.min.apply(null,all.concat([0]))),hi=opts.max!=null?opts.max:Math.max.apply(null,all.concat([1]));
  const x=(i)=>m.l+(xs.length<2?0:i*(w-m.l-m.r)/(xs.length-1)),y=(v)=>m.t+(h-m.t-m.b)*(1-(v-lo)/(hi-lo||1));
  const ticks=d3.ticks(lo,hi,4);
  ticks.forEach((t)=>{svgEl(svg,'line',{x1:m.l,x2:w-m.r,y1:y(t),y2:y(t),style:'stroke:var(--cds-chart-grid)'});const tx=svgEl(svg,'text',{x:m.l-5,y:y(t)+3,'text-anchor':'end',style:'fill:var(--cds-text-secondary);font-size:11px'});tx.textContent=String(t)});
  const step=Math.max(1,Math.ceil(xs.length/7));
  xs.forEach((lab,i)=>{if(i%step===0||i===xs.length-1){const tx=svgEl(svg,'text',{x:x(i),y:h-6,'text-anchor':i===0?'start':i===xs.length-1?'end':'middle',style:'fill:var(--cds-text-secondary);font-size:11px'});tx.textContent=lab}});
  if(opts.ref!=null)svgEl(svg,'line',{x1:m.l,x2:w-m.r,y1:y(opts.ref),y2:y(opts.ref),style:'stroke:var(--cds-chart-reference);stroke-dasharray:4 3'});
  series.forEach((s)=>{
    const ln=d3.line().defined((d)=>d!=null).x((d,i)=>x(i)).y((d)=>y(d));
    svgEl(svg,'path',{d:ln(s.vals)||'',style:'fill:none;stroke-width:2;stroke:'+s.color+(s.dash?';stroke-dasharray:5 3':'')});
    s.vals.forEach((v,i)=>{if(v!=null&&(i===s.vals.length-1||xs.length<=15))svgEl(svg,'circle',{cx:x(i),cy:y(v),r:i===s.vals.length-1?3.5:2,style:'fill:'+s.color})});
  });
  legend(box,series.map((s)=>[s.name,s.color]));
}
function stackChart(box,xs,keys,rows){
  const w=Math.max(280,box.clientWidth||600),h=170,m={l:38,r:10,t:8,b:22};
  const svg=svgEl(box,'svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'Lost sessions by reason per day'});
  const tot=rows.map((r)=>keys.reduce((a,k)=>a+(r[k.key]||0),0));const hi=Math.max.apply(null,tot.concat([1]));
  const y=(v)=>m.t+(h-m.t-m.b)*(1-v/hi);const bw=Math.max(4,(w-m.l-m.r)/xs.length-3);
  d3.ticks(0,hi,4).forEach((t)=>{svgEl(svg,'line',{x1:m.l,x2:w-m.r,y1:y(t),y2:y(t),style:'stroke:var(--cds-chart-grid)'});const tx=svgEl(svg,'text',{x:m.l-5,y:y(t)+3,'text-anchor':'end',style:'fill:var(--cds-text-secondary);font-size:11px'});tx.textContent=String(t)});
  const step=Math.max(1,Math.ceil(xs.length/7));
  rows.forEach((r,i)=>{
    const cx=m.l+i*(w-m.l-m.r)/xs.length+1.5;let acc=0;
    keys.forEach((k)=>{const v=r[k.key]||0;if(v>0){svgEl(svg,'rect',{x:cx,width:bw,y:y(acc+v),height:Math.max(0.5,y(acc)-y(acc+v)),style:'fill:'+k.color});acc+=v}});
    if(i%step===0||i===xs.length-1){const tx=svgEl(svg,'text',{x:cx+bw/2,y:h-6,'text-anchor':'middle',style:'fill:var(--cds-text-secondary);font-size:11px'});tx.textContent=xs[i]}
  });
  legend(box,keys.map((k)=>[k.name,k.color]));
}
function hourGrid(box,hours,days,fn){
  const t=mk('table','jt-heat');const hd=mk('tr');hd.appendChild(mk('th',null,'Day'));hours.forEach((h)=>hd.appendChild(mk('th','jt-n',String(h))));t.appendChild(hd);
  days.forEach((d)=>{const tr=mk('tr');tr.appendChild(mk('td',null,dFmt(new Date(d+'T00:00:00Z'))));hours.forEach((h)=>{const c=fn(d,h);const td=mk('td','jt-n jt-cell',c?c.text:'');if(c&&c.bg)td.style.background=c.bg;tr.appendChild(td)});t.appendChild(tr)});
  const w=mk('div','jt-wrap');w.appendChild(t);box.appendChild(w);
}
dash.draw('net_chart',(el)=>{
  const g=dash.data('net');
  if(g.status==='error'){el.replaceChildren(mk('div','jt-err','The network trend did not load.'));return}
  if(g.status!=='ok'){el.replaceChildren();return}
  const rows=g.data.slice(-31);
  el.replaceChildren();
  const b=chartBox(el,'Network, day by day','All live stores together. Serviceability should sit at 85% or more; D-pain should stay under 10%. New stores joining on a day pull the average down.');
  const C=dash.colors;
  lineChart(b,rows.map((r)=>dFmt(new Date(r.date+'T00:00:00Z'))),[{name:'Serviceability %',vals:rows.map((r)=>r.ser),color:C[0]},{name:'D-pain %',vals:rows.map((r)=>r.dpain),color:C[1]}],{min:0,max:100,ref:85,label:'Network serviceability and D-pain by day'});
});
dash.draw('mix_chips',(el)=>{
  const g=dash.data('mix');if(g.status!=='ok'){el.replaceChildren();return}
  const mx=Math.max.apply(null,g.data.map((r)=>r.stores).concat([1]));
  el.replaceChildren(...g.data.map((r)=>{const row=mk('div','jt-hb');row.appendChild(mk('span',null,r.driver));const tr=mk('span','jt-hb-t');const i=mk('i',r.driver==='Stable'?'ok':r.driver==='Too new'?'na':'warn');i.style.width=(100*r.stores/mx)+'%';tr.appendChild(i);row.appendChild(tr);row.appendChild(mk('b',null,String(r.stores)));return row}));
});
function tileRow(el,items){
  const t=mk('div','jt-tiles');
  items.forEach(([l,v,n,cls])=>{const x=mk('div','jt-tile'+(cls?' '+cls:''));x.appendChild(mk('span',null,l));x.appendChild(mk('b',null,v==null?'n/a':String(v)));x.appendChild(mk('span',null,n||''));t.appendChild(x)});
  el.appendChild(t);
}
const FIX={
  'Roster not filled':'Some shifts have nobody assigned. Fill every slot on the roster in CrewPulse.',
  'No-shows':'People are on the roster but not turning up. Follow up on absences and line up backups.',
  'Dispatch / rider capacity':'Orders are packed but wait for a rider. Add riders, or look at the hours where the wait is longest.',
  'Under-hired':'Fewer people on the books than the budget. Close the open hiring.',
  'Slow picking':'Picking takes too long. Check how many pickers are on each shift and their training.',
  'No picker':'Sessions were lost because no picker was on. Cover the picker shifts.',
  'Store closed':'The store was closed during selling hours. Check opening and closing times.',
  'Many new joiners':'A large part of the team joined recently. Pair them with experienced people.',
  'No clear driver':'None of the usual causes stands out. Check the hour-by-hour grid for the hours that fail.'
};
const relBand=(v,b,unit)=>{if(v==null||b==null||b<=0)return null;const gap=v-b;if(gap<(unit==='sec'?5:1))return null;return v/b>=1.5?['bad',45]:v/b>=1.15?['warn',30]:null};
const HM=[
  {k:'ser',label:'Serviceability %',get:(r)=>r.sessions>0?Math.round(100*(1-r.unserviceable/r.sessions)):null,band:(v)=>METRICS.ser.band(v)},
  {k:'dpain',label:'Deep pain %',get:(r)=>r.delivered>0?Math.round(100*r.dp/r.delivered):null,band:(v)=>METRICS.dpain.band(v)},
  {k:'orders',label:'Orders delivered',get:(r)=>r.delivered>0?r.delivered:null},
  {k:'riders',label:'Riders who delivered',get:(r)=>r.riders==null?0:r.riders}
].concat(STG.map((st)=>({k:st.k,label:st.label+' ('+st.unit+')',get:(r)=>stv(r,st),rel:st})));
function fold(el,title,open){const d=document.createElement('details');d.className='jt-fold';d.open=!!open;d.appendChild(mk('summary',null,title));el.appendChild(d);return d}
function checkCard(grid,q,val,state,target,why){
  const c=mk('div','jt-check '+(state||'na'));
  c.appendChild(mk('span','jt-q',q));
  c.appendChild(mk('b',null,val==null?'n/a':String(val)));
  c.appendChild(mk('span','jt-verdict',state==='bad'?'Problem':state==='warn'?'Warning':state==='ok'?'Fine':'No data'));
  c.appendChild(mk('span','jt-how','Target: '+target));
  c.appendChild(mk('span','jt-how',why));
  grid.appendChild(c);
}
function stageGrid(box,groups,base){
  const w=mk('div','jt-wrap');const t=mk('table','jt-heat');const hr=mk('tr');hr.appendChild(mk('th',null,'Measure'));
  groups.forEach((g)=>hr.appendChild(mk('th','jt-n',g.label)));t.appendChild(hr);
  const sums=groups.map((g)=>sumH(g.rows));
  const line=(label,sub,fn,bandFn)=>{
    const tr=mk('tr');const c0=mk('td',null,label);if(sub){c0.appendChild(mk('div','jt-how',sub))}tr.appendChild(c0);
    sums.forEach((a,i)=>{const v=fn(a);const td=mk('td','jt-n jt-cell',v==null?'':String(v));if(v!=null&&!groups[i].plain){const b=bandFn(v);if(b)td.style.background=bandCss(b)}tr.appendChild(td)});
    t.appendChild(tr);
  };
  line('Deep pain %','orders more than the promise late by a wide margin',(a)=>a.delivered>0?Math.round(1000*a.dp/a.delivered)/10:null,(v)=>METRICS.dpain.band(v));
  line('Orders delivered','',(a)=>a.delivered>0?a.delivered:null,()=>null);
  STG.forEach((st)=>{const bv=stv(base,st);line(st.label+' ('+st.unit+')',st.sub,(a)=>stv(a,st),(v)=>relBand(v,bv,st.unit))});
  w.appendChild(t);box.appendChild(w);
}
