'use strict';
const Art = (() => {
  const T=THREE;
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('#game'),antialias:true,alpha:true});
  const gl=renderer.getContext();
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const software=info&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const backdrop=document.createElement('canvas');
  renderer.domElement.before(backdrop);
  let cached='', resolution;
  const intro=Island.cover();
  const scene=new T.Scene();
  const scenery=new T.Group();
  scene.add(scenery);
  scenery.add(Island.beach(false));
  const camera=new T.OrthographicCamera(-18,18,11,-11,.1,140);
  camera.position.set(0,35,23);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  function resize(){
    cached='';
    resolution=Math.min(2,devicePixelRatio,2100/innerWidth);
    renderer.setPixelRatio(resolution);
    renderer.setSize(innerWidth,innerHeight,false);
    const aspect=innerWidth/innerHeight, h=Math.max(21,36/aspect);
    camera.top=h/2; camera.bottom=-h/2;
    camera.right=aspect*h/2; camera.left=-camera.right;
    camera.updateProjectionMatrix();
    intro.resize(aspect);
  }
  window.addEventListener('resize',resize);
  resize();
  function decorate(){
    const {group,bake,ball}=Toys;
    const {palm,bush,rock,star,buoy,shade,dice}=Island;
    const r=dice(451);
    const p=group();
    for(let i=0;i<180;i++){
      const s=.032+r()**3*.102;
      ball(p,i%4?0xf0b570:0xfff0ac,r()*31-15.5,.008,r()*19-9.5,s,.23*s,.86*s);
    }
    for(const a of [-1,1]) for(const b of [-1,1]){
      const x=a*15.65,z=b*9.59;
      const tree=group(p,x,0,z);
      tree.rotation.y=.53*b;
      tree.scale.setScalar(b===-1?1.13:.8);
      palm(tree,1.1*a);
      shade(scenery,x,z,2.1,1.63);
      for(let j=0;j<7;j++){
        rock(p,x+a*(r()*2.5-1.23),z+b*(r()*1.7-.85),r()*.69+.26,[0x866779,0xc38978,0x765d72][j%3]);
      }
      bush(p,x-a*.29,z-.05,1.27);
      bush(p,x-a*1.35,z+.28,.82);
      star(p,x-a*2.7,.095,z-b*.35,.46);
    }
    for(let i=0;i<12;i++){
      const a=i%2?1:-1,z=-7.55+r()*15;
      rock(p,a*(16.46+r()*.9),z,.28+r()*.45,0x916a67);
      if(i%4===0) bush(p,a*16.36,z,.57);
    }
    buoy(p,10.43,.17,10.34,.66);
    buoy(p,-16.38,.22,-4.32,.68);
    star(p,15.3,.09,4,.43);
    star(p,-10.9,.05,9,.36);
    scenery.add(bake(p));
  }
  decorate();
  const basic=new Map();
  function plain(color){
    if(!basic.has(color)) basic.set(color,new T.MeshBasicMaterial({color}));
    return basic.get(color);
  }
  const orb=new T.SphereGeometry(1,10,7);
  const band=new T.RingGeometry(.78,.89,40);
  function model(kind,id){
    const g=Toys.group(scene);
    const body=Toys.group(g);
    g.userData.body=body;
    if(kind==='player'){
      const m=Toys.duck(id); m.scale.setScalar(.485);body.add(m);
      Island.shade(g,0,.12,1,.84);
      const disc=new T.Mesh(band,plain(id===0?0xff6500:0x009dff));
      disc.rotation.x=-Math.PI/2;
      disc.position.y=.038;g.add(disc);
    }else if(kind==='crab'){
      const m=Toys.crab(id);m.scale.setScalar(.508);
      body.add(m);
      Island.shade(g,.09,0,1.05,.68);
    }else{
      const m=new T.Mesh(orb,plain(id===0?0xff6a00:0x006aff));
      body.add(m);
      m.scale.set(.205,.205,.41);m.position.y=.65;
      const glow=new T.Mesh(orb,plain(0xfffcab));
      glow.position.set(-.03,.76,.07);glow.scale.set(.125,.13,.31);
      body.add(glow);
    }
    return g;
  }
  const ray=new T.Raycaster(), plane=new T.Plane(new T.Vector3(0,1,0),-.65);
  function aim(x,y){
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
    return ray.ray.intersectPlane(plane,new T.Vector3());
  }
  function freezeBackground(menu,t){
    const key=menu?'intro':'arena';
    if(cached===key) return;
    cached=key;
    renderer.setPixelRatio(resolution);
    scenery.visible=true;
    if(menu){
      intro.animate(t);
      renderer.render(intro.scene,intro.cam);
    }else{
      const moving=scene.children.filter(g=>g!==scenery&&g.visible);
      moving.forEach(g=>g.visible=false);
      renderer.render(scene,camera);
      moving.forEach(g=>g.visible=true);
    }
    const canvas=renderer.domElement;
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    backdrop.getContext('2d').drawImage(canvas,0,0);
    renderer.setPixelRatio(Math.min(resolution,1080/innerWidth));
    renderer.setClearColor(0,0);
    canvas.style.visibility=menu?'hidden':'visible';
    renderer.clear();
    scenery.visible=false;
  }
  function draw(menu,t){
    Island.clock.value=t;
    if(software){
      freezeBackground(menu,t);
      if(menu) return;
    }
    if(menu){intro.animate(t);renderer.render(intro.scene,intro.cam);}
    else renderer.render(scene,camera);
  }
  return {model,aim,draw};
})();
