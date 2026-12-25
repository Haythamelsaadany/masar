/* Masar map kit — a small Leaflet-style layer over MapLibre GL (rotation, 3D tilt, vector map).
   © 2026 Techno Logic — Haytham Elsaadany */
(function(){
"use strict";
const ML=window.maplibregl;
const ll=p=>Array.isArray(p)?[p[1],p[0]]:[p.lng,p.lat];
let uid=0;
const LIVE=new Set();            /* every attached line / raster layer, re-added after a style change */

function addToTarget(obj,t){if(t&&t._isGroup)t.addLayer(obj);else obj._attach(t);return obj}

class Group{
  constructor(arr){this._isGroup=true;this.items=new Set();this.w=null;(arr||[]).forEach(a=>this.addLayer(a))}
  addTo(t){if(t&&t._isGroup){t.addLayer(this);return this}this.w=t;this.items.forEach(i=>i._attach(t));return this}
  _attach(w){this.w=w;this.items.forEach(i=>i._attach(w))}
  _detach(){this.items.forEach(i=>i._detach());this.w=null}
  addLayer(l){this.items.add(l);l._grp=this;if(this.w)l._attach(this.w);return this}
  clearLayers(){for(const i of [...this.items]){i._detach();i._grp=null}this.items.clear();return this}
  eachLayer(fn){this.items.forEach(fn);return this}
  remove(){this._detach();return this}
}

class Marker{
  constructor(p,o){this.p=p;this.o=o||{};const ic=this.o.icon||{html:"",iconSize:[0,0]};
    const el=document.createElement("div");el.className=ic.className||"";el.innerHTML=ic.html||"";
    const [w,h]=ic.iconSize||[0,0];el.style.width=w+"px";el.style.height=h+"px";
    if(this.o.interactive===false)el.style.pointerEvents="none";
    if(this.o.zIndexOffset)el.style.zIndex=String(10+this.o.zIndexOffset);
    const a=ic.iconAnchor||[w/2,h/2];
    this.m=new ML.Marker({element:el,anchor:"top-left",offset:[-a[0],-a[1]],
      rotationAlignment:this.o.rotationAlignment||"viewport",pitchAlignment:this.o.pitchAlignment||"viewport"}).setLngLat(ll(p));
    this.el=el}
  addTo(t){return addToTarget(this,t)}
  _attach(w){this.w=w;this.m.addTo(w.ml)}
  _detach(){this.m.remove();this.w=null}
  remove(){this._detach();if(this._grp){this._grp.items.delete(this);this._grp=null}return this}
  setLatLng(p){this.p=p;this.m.setLngLat(ll(p));return this}
  setRotation(d){this.m.setRotation(d);return this}
  getElement(){return this.el}
  on(ev,fn){if(ev==="click")this.el.addEventListener("click",e=>{e.stopPropagation();fn(e)});return this}
}

class Line{
  constructor(pts,o){this.pts=pts||[];this.o=o||{};this.id="ln"+(++uid);this.live=false}
  addTo(t){return addToTarget(this,t)}
  _gj(){return this.pts.length>1?{type:"Feature",properties:{},geometry:{type:"LineString",coordinates:this.pts.map(ll)}}:{type:"FeatureCollection",features:[]}}
  _attach(w){this.w=w;LIVE.add(this);this._add()}
  _add(){const w=this.w;if(!w||!w.ready||this.live)return;const ml=w.ml,o=this.o,wd=o.weight||5;
    try{ml.addSource(this.id,{type:"geojson",data:this._gj()});
      const paint={"line-color":o.color||"#1f6feb","line-width":["interpolate",["linear"],["zoom"],10,wd*.55,15,wd,18,wd*1.6],"line-opacity":o.opacity??1};
      if(o.dashArray)paint["line-dasharray"]=o.dashArray.split(/[\s,]+/).map(n=>Math.max(.5,+n/wd));
      ml.addLayer({id:this.id,type:"line",source:this.id,layout:{"line-cap":"round","line-join":"round"},paint});
      if(this._click)ml.on("click",this.id,this._click);this.live=true}catch(e){console.warn("line",e)}}
  _detach(){const w=this.w;LIVE.delete(this);if(w&&this.live){const ml=w.ml;try{if(this._click)ml.off("click",this.id,this._click);if(ml.getLayer(this.id))ml.removeLayer(this.id);if(ml.getSource(this.id))ml.removeSource(this.id)}catch(e){}}this.live=false;this.w=null}
  remove(){this._detach();if(this._grp){this._grp.items.delete(this);this._grp=null}return this}
  setLatLngs(p){this.pts=p||[];if(this.live){const s=this.w.ml.getSource(this.id);if(s)s.setData(this._gj())}return this}
  on(ev,fn){if(ev==="click")this._click=()=>fn();return this}
}

class Raster{
  constructor(url,o){this.url=url;this.o=o||{};this.id="rs"+(++uid);this.live=false;this.errFns=[];this.hidden=false}
  addTo(t){return addToTarget(this,t)}
  _attach(w){this.w=w;LIVE.add(this);this._add()}
  _add(){const w=this.w;if(!w||!w.ready||this.live)return;const ml=w.ml;
    try{ml.addSource(this.id,{type:"raster",tiles:[this.url],tileSize:this.o.tileSize||256,maxzoom:this.o.maxZoom||19,attribution:this.o.attribution||""});
      const before=(ml.getStyle().layers.find(l=>l.type==="symbol")||{}).id;
      ml.addLayer({id:this.id,type:"raster",source:this.id,paint:{"raster-opacity":this.o.opacity??1},layout:{visibility:this.hidden?"none":"visible"}},this.o.top?undefined:before);
      this.live=true}catch(e){console.warn("raster",e)}}
  _detach(){const w=this.w;LIVE.delete(this);if(w&&this.live){const ml=w.ml;try{if(ml.getLayer(this.id))ml.removeLayer(this.id);if(ml.getSource(this.id))ml.removeSource(this.id)}catch(e){}}this.live=false;this.w=null}
  remove(){this._detach();if(this._grp){this._grp.items.delete(this);this._grp=null}return this}
  on(ev,fn){if(ev==="tileerror")this.errFns.push(fn);return this}
  bringToBack(){return this}
}

class Bounds{
  constructor(pts){this.s=90;this.w=180;this.n=-90;this.e=-180;(pts||[]).forEach(p=>this.extend(p))}
  extend(p){const [lng,lat]=ll(p);this.s=Math.min(this.s,lat);this.n=Math.max(this.n,lat);this.w=Math.min(this.w,lng);this.e=Math.max(this.e,lng);return this}
  getSouth(){return this.s}getNorth(){return this.n}getWest(){return this.w}getEast(){return this.e}
  ml(){return [[this.w,this.s],[this.e,this.n]]}
}

function makeMap(id,opts){
  const blank={version:8,sources:{},layers:[{id:"bg",type:"background",paint:{"background-color":"#e9eef5"}}]};
  const ml=new ML.Map({container:id,style:opts.style||blank,center:[31.2357,30.0444],zoom:12,attributionControl:{compact:true},
    maxPitch:65,dragRotate:true,pitchWithRotate:true,touchPitch:true,fadeDuration:150});
  ml.touchZoomRotate.enableRotation();
  const W={ml,ready:false,
    setView(p,z){ml.jumpTo({center:ll(p),zoom:(z??ml.getZoom()+1)-1});return W},
    panTo(p,o){ml.easeTo({center:ll(p),duration:o&&o.animate===false?0:((o&&o.duration)||.5)*1000});return W},
    fitBounds(b,o){o=o||{};let pad={top:40,bottom:40,left:40,right:40};
      if(o.padding)pad={top:o.padding[1],bottom:o.padding[1],left:o.padding[0],right:o.padding[0]};
      if(o.paddingTopLeft){pad.left=o.paddingTopLeft[0];pad.top=o.paddingTopLeft[1]}
      if(o.paddingBottomRight){pad.right=o.paddingBottomRight[0];pad.bottom=o.paddingBottomRight[1]}
      const H=ml.getContainer().clientHeight,Wd=ml.getContainer().clientWidth;
      if(pad.top+pad.bottom>H-60){const k=(H-60)/(pad.top+pad.bottom);pad.top*=k;pad.bottom*=k}
      if(pad.left+pad.right>Wd-60){const k=(Wd-60)/(pad.left+pad.right);pad.left*=k;pad.right*=k}
      try{ml.fitBounds(b.ml?b.ml():b,{padding:pad,bearing:0,pitch:0,duration:700,maxZoom:16.5})}catch(e){}return W},
    getCenter(){const c=ml.getCenter();return {lat:c.lat,lng:c.lng}},
    getZoom(){return ml.getZoom()+1},
    on(ev,fn){ml.on(ev,fn);return W},
    removeLayer(l){if(l)(l._isGroup?l._detach():l.remove&&l._detach());return W},
    setStyle(style){W.ready=false;LIVE.forEach(l=>{l.live=false});ml.setStyle(style,{diff:false});return W}
  };
  ml.on("style.load",()=>{W.ready=true;[...LIVE].forEach(l=>{l.live=false;l._add()})});
  ml.on("error",e=>{if(e&&e.sourceId)LIVE.forEach(l=>{if(l.id===e.sourceId&&l.errFns)l.errFns.forEach(f=>f(e))})});
  return W;
}

window.L={
  map:(id,o)=>makeMap(id,o||{}),
  divIcon:o=>o,
  marker:(p,o)=>new Marker(p,o),
  polyline:(p,o)=>new Line(p,o),
  tileLayer:(u,o)=>new Raster(u,o),
  layerGroup:a=>new Group(a),
  latLngBounds:p=>new Bounds(p)
};

/* ---------- styles ---------- */
const glyphs=()=>new URL("fonts/{fontstack}/{range}.pbf",location.href).href.replace("%7Bfontstack%7D","{fontstack}").replace("%7Brange%7D","{range}");
function fetchT(u,ms){const c=new AbortController();const t=setTimeout(()=>c.abort(),ms);return fetch(u,{signal:c.signal}).finally(()=>clearTimeout(t))}
window.MasarStyles={
  /* vector OpenStreetMap style with 3D buildings, Arabic names and our bundled Arabic font */
  async vector(){
    const st=await (await fetchT("https://tiles.openfreemap.org/styles/liberty",9000)).json();
    st.glyphs=glyphs();
    for(const l of st.layers){const lay=l.layout;if(!lay)continue;
      if(lay["text-font"]){const bold=JSON.stringify(lay["text-font"]).includes("Bold");lay["text-font"]=[bold?"Masar Sans Bold":"Masar Sans Regular"]}
      if(lay["text-field"]&&JSON.stringify(lay["text-field"]).includes("name"))lay["text-field"]=["coalesce",["get","name:ar"],["get","name"],["get","name:en"]];
    }
    const b=st.layers.find(l=>l.type==="fill-extrusion");if(b){b.minzoom=Math.min(b.minzoom||14,14.5);b.paint=Object.assign({},b.paint,{"fill-extrusion-opacity":.75})}
    return st},
  raster(url,attrib){return {version:8,glyphs:glyphs(),sources:{base:{type:"raster",tiles:[url],tileSize:256,maxzoom:19,attribution:attrib||""}},layers:[{id:"base",type:"raster",source:"base"}]}}
};
})();
