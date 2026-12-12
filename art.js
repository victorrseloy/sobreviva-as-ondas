'use strict';
const Art = (() => {
  const T = THREE;
  const renderer = new T.WebGLRenderer({canvas: document.querySelector('#game'), antialias:true});
  const scene = new T.Scene();
  scene.background = new T.Color(0x16b8c5);
  const camera = new T.OrthographicCamera(-18,18,11,-11,.1,140);
  camera.position.set(0,35,23);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const sun = new T.DirectionalLight(0xffefcd,2.05);
  sun.position.set(-7,12,4);
  scene.add(sun,new T.HemisphereLight(0xfffaff,0x9393d2,2));
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(innerWidth,innerHeight,false);
    const aspect = innerWidth/innerHeight, h = Math.max(21,36/aspect);
    camera.top = h/2; camera.bottom = -h/2;
    camera.right = aspect*h/2; camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);
  resize();
  const boxGeo = new T.BoxGeometry();
  const ballGeo = new T.SphereGeometry(.5,12,8);
  const diskGeo = new T.CylinderGeometry(.5,.5,1,24);
  const materials = new Map();
  function shape(group,geo,color,x,y,z,w,h,d){
    if(!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}));
    const m = new T.Mesh(geo,materials.get(color));
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    group.add(m);
    return m;
  }
  const ball = (p,...v)=>shape(p,ballGeo,...v);
  const box = (p,...v)=>shape(p,boxGeo,...v);
  const disk = (p,...v)=>shape(p,diskGeo,...v);
  disk(scene,0x8bf6dd,0,-.8,0,58,.12,36);
  box(scene,0xfcc576,0,-.32,0,32,.64,20);
  for(let i=0;i<75;i++){
    const s = .08+Math.random()*.22;
    disk(scene,0xeeb46b,Math.random()*31-15.5,0,Math.random()*19-9.5,s,.025,s*.6);
  }
  for(const x of [-1,1]) for(const z of [-1,1]){
    ball(scene,0x665268,x*16,-.35,z*10,3,2,2);
    ball(scene,0x896a72,x*14,-.5,z*10,2,1.6,2);
  }
  function model(kind,id){
    const g = new T.Group();
    if(kind==='player'){
      const c = id===0 ? 0xffb200:0x00d9ff;
      disk(g,id===0?0xff7c00:0x107fff,0,.03,0,1.48,.06,1.48);
      ball(g,0x142649,0,.57,0,.88,1,.76);
      ball(g,c,0,1.18,0,1.16,1.12,1.08);
      ball(g,0x0d2754,0,1.22,.3,1,.78,.74);
      ball(g,0x99ecff,.18,1.42,.58,.32,.12,.19);
      box(g,c,-.32,.81,.82,.4,.39,1.22);
      box(g,0x173955,-.32,.81,1.32,.44,.46,.32);
    }else if(kind==='crab'){
      ball(g,0xf23a39,0,.45,0,1.22,.88,1.04);
      for(const s of [-1,1]){
        ball(g,0xe52837,s*.58,.35,.36,.45,.48,.56);
        ball(g,0xffffff,s*.24,.78,.3,.33,.41,.32);
        ball(g,0x201636,s*.24,.78,.43,.17,.24,.14);
        for(let i=-1;i<=1;i++) ball(g,0xb02430,s*.53,.14,i*.29,.47,.26,.23);
      }
    }else{
      ball(g,id===0?0xff8a00:0x008aff,0,.72,0,.38,.38,.8);
    }
    scene.add(g);
    return g;
  }
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0,1,0),-.72);
  function aim(x,y){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    return ray.ray.intersectPlane(plane,new T.Vector3());
  }
  return {model,aim,draw(){renderer.render(scene,camera)}};
})();
