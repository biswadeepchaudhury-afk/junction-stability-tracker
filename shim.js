// Minimal stand-in for the dashboard runtime, so the page runs as a static site.
(function(){
  const FILES={drvdaily:'data/daily.json',drvhourly:'data/hourly.json',manpower:'data/manpower.json',peopledaily:'data/people_daily.json',stores:'data/stores.json',crewhourly:'data/crew_hourly.json'};
  const raw={};Object.keys(FILES).forEach((k)=>{raw[k]={status:'loading',data:[]}});
  const calcs={};const draws={};const onData=[];
  let cache={};let params={};
  try{const s=sessionStorage.getItem('jt-params');if(s)params=JSON.parse(s)||{}}catch(e){}
  let scheduled=false,ready=false;
  function compute(id){
    if(cache[id])return cache[id];
    const c=calcs[id];
    const ins=c.inputs.map((i)=>dash.data(i));
    const bad=ins.find((g)=>g.status!=='ok');
    let out;
    if(bad)out={status:bad.status==='error'?'error':'loading',data:null};
    else{try{const v=c.fn.apply(null,ins.map((g)=>g.data));out={status:'ok',data:v}}catch(e){console.error('calc '+id,e);out={status:'error',data:null,message:String(e)}}}
    if(out.status==='ok'&&Array.isArray(out.data)&&out.data.length&&typeof out.data[0]==='object')out.columns=Object.keys(out.data[0]);
    cache[id]=out;return out;
  }
  function visible(el){return !el.closest('[hidden]')}
  function runDraw(name){
    const fn=draws[name];if(!fn)return;
    document.querySelectorAll('[data-draw="'+name+'"]').forEach((el)=>{if(!visible(el))return;try{fn(el)}catch(e){console.error('draw '+name,e)}});
  }
  function renderAll(){
    scheduled=false;cache={};
    onData.forEach((f)=>{try{f()}catch(e){console.error(e)}});
    Object.keys(draws).forEach(runDraw);
  }
  function schedule(){if(!scheduled){scheduled=true;Promise.resolve().then(renderAll)}}
  window.dash={
    data:(id)=>{if(raw[id])return Object.assign({refreshing:false,truncated:false,meta:null},raw[id]);if(calcs[id])return compute(id);return {status:'missing',data:[]}},
    calc:(id,def)=>{calcs[id]=def},
    loader:()=>{},
    draw:(name,fn)=>{if(typeof fn==='function'){draws[name]=fn;return}if(fn&&typeof fn==='object'&&fn.update){draws[name]=(el)=>{if(!el.__m){el.__m=fn.mount?fn.mount(el):null}fn.update(el,el.__m)};return}cache={};runDraw(name)},
    onData:(fn)=>{onData.push(fn);try{fn()}catch(e){}},
    params:()=>Object.assign({},params),
    setParams:(o)=>{Object.keys(o||{}).forEach((k)=>{if(o[k]==null)delete params[k];else params[k]=o[k]});try{sessionStorage.setItem('jt-params',JSON.stringify(params))}catch(e){}cache={};schedule()},
    resetParams:()=>{params={};cache={};schedule()},
    setLink:(n)=>{try{history.replaceState(null,'','#'+n)}catch(e){}},
    refresh:()=>{},
    colors:['#2563eb','#d97706','#16a34a','#9333ea','#dc2626','#0891b2','#64748b']
  };
  window.claude={use:async()=>null};
  Promise.all(Object.keys(FILES).map((k)=>fetch(FILES[k]).then((r)=>{if(!r.ok)throw new Error(r.status);return r.json()}).then((j)=>{raw[k]={status:'ok',data:Array.isArray(j)?j:(j.rows||[])}}).catch((e)=>{console.error('load '+k,e);raw[k]={status:'error',data:[],message:String(e)}})))
    .then(()=>{ready=true;schedule()});
  window.addEventListener('resize',()=>{if(ready)schedule()});
  document.addEventListener('DOMContentLoaded',()=>{if(ready)schedule()});
})();
