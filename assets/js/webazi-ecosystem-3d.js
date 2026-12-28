/* Webazi Digital Ecosystem — interactive Three.js experience.
   Progressive enhancement: the page remains useful if WebGL/CDN support is unavailable. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

(() => {
  'use strict';
  const root = document.querySelector('[data-ecosystem-scene]');
  if (!root) return;

  const wrap = root.querySelector('[data-ecosystem-canvas-wrap]');
  const canvas = root.querySelector('[data-ecosystem-canvas]');
  const fallback = root.querySelector('[data-ecosystem-fallback]');
  const title = root.querySelector('[data-ecosystem-selected-title]');
  const copy = root.querySelector('[data-ecosystem-selected-copy]');
  const metric = root.querySelector('[data-ecosystem-selected-metric]');
  const resetButton = root.querySelector('[data-ecosystem-reset]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!wrap || !canvas) return;

  /* One source of truth for node identity, content, positions and connections. */
  const ecosystem = [
    { id:'core', name:'Webazi Core', category:'Digital foundation', metric:'THE CONNECTING LAYER', description:'The central digital foundation brings every customer experience, application and business system together.', position:[0,0,0], color:'#72e5f2', connections:['brand','web','apps','seo','growth','data','cloud'] },
    { id:'brand', name:'Brand & Design', category:'Experience design', metric:'01 / BRAND SYSTEMS', description:'Clear brand systems, purposeful visual design and consistent experiences help businesses earn recognition and trust.', position:[-4.15,2.05,-.7], color:'#9bc8ff', connections:['core','web','growth'] },
    { id:'web', name:'Web Experiences', category:'Web engineering', metric:'02 / WEB ENGINEERING', description:'Responsive websites and commerce experiences turn attention into useful journeys across every screen.', position:[-1.75,3.45,.55], color:'#62d8ef', connections:['core','brand','apps','seo'] },
    { id:'apps', name:'Mobile Applications', category:'Application systems', metric:'03 / APPLICATIONS', description:'Purpose-built mobile applications and business portals bring services and workflows closer to customers and teams.', position:[2.05,3.15,-.55], color:'#a9a0ff', connections:['core','web','data'] },
    { id:'seo', name:'SEO & Search', category:'Visibility and discovery', metric:'04 / DISCOVERY', description:'Technical foundations, useful content and search strategy help the right people discover your business.', position:[4.2,1.35,.55], color:'#72e6d3', connections:['core','web','growth'] },
    { id:'growth', name:'Digital Growth', category:'Marketing and performance', metric:'05 / PERFORMANCE', description:'Campaigns, content and measurement connect visibility with meaningful business outcomes.', position:[4.0,-2.05,-.45], color:'#f2c98b', connections:['core','brand','seo'] },
    { id:'data', name:'Data & Payments', category:'Connected business systems', metric:'06 / DATA + PAYMENTS', description:'Reliable data, M-Pesa payment flows and API integrations connect customer actions with business operations.', position:[.75,-3.45,.75], color:'#78dfc5', connections:['core','apps','cloud'] },
    { id:'cloud', name:'Cloud & Security', category:'Infrastructure and trust', metric:'07 / INFRASTRUCTURE', description:'Hosting, secure access, backups and resilient infrastructure help digital services remain dependable.', position:[-3.55,-2.55,-.85], color:'#a6b4ff', connections:['core','data','brand'] }
  ];
  const byId = new Map(ecosystem.map(node => [node.id,node]));
  const ecosystemStage = new THREE.Group();
  ecosystemStage.name = 'Webazi ecosystem orbital stage';
  const activeEdges = new Set();
  ecosystem.forEach(node => node.connections.forEach(id => activeEdges.add([node.id,id].sort().join(':'))));

  let renderer, labelRenderer, composer, controls, scene, camera, resizeObserver, visibilityObserver, dustFar;
  let frameId = 0, visible = true, disposed = false, lastFrame = 0;
  let selectedId = 'core', hoveredId = null, pointerStart = null;
  let cameraTarget = new THREE.Vector3(0,0,0);
  let cameraDestination = new THREE.Vector3(0,0,13.2);
  let targetDestination = new THREE.Vector3(0,0,0);
  const nodeObjects = new Map(), pulseObjects = [], connectionObjects = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const interactiveMeshes = [];
  const clock = new THREE.Clock();

  function makeGlowTexture() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const gradient = ctx.createRadialGradient(size/2,size/2,2,size/2,size/2,size/2);
    gradient.addColorStop(0,'rgba(255,255,255,0.95)');
    gradient.addColorStop(.12,'rgba(255,255,255,0.48)');
    gradient.addColorStop(.34,'rgba(255,255,255,0.13)');
    gradient.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,size,size);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const glowTexture = makeGlowTexture();
  const iconTextures = [];

  /* Crisp, purpose-drawn IT glyphs keep the ecosystem readable at every scale. */
  function makeTechIconTexture(icon,color) {
    const size=256, c=document.createElement('canvas');
    c.width=c.height=size;
    const ctx=c.getContext('2d');
    ctx.clearRect(0,0,size,size);
    ctx.strokeStyle=color;
    ctx.fillStyle=color;
    ctx.lineWidth=13;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    const path=(commands)=>{ctx.beginPath();commands(ctx);ctx.stroke();};
    const line=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
    switch(icon) {
      case 'core':
        [[128,52],[190,128],[128,204],[66,128]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.fill();});
        path(g=>{g.arc(128,128,35,0,Math.PI*2);});
        line(128,93,128,64);line(153,128,178,128);line(128,163,128,192);line(103,128,78,128);
        break;
      case 'brand':
        path(g=>{g.moveTo(70,184);g.lineTo(88,132);g.lineTo(169,51);g.lineTo(207,89);g.lineTo(126,170);g.closePath();});
        line(88,132,126,170);line(65,191,112,181);
        break;
      case 'web':
        path(g=>{g.roundRect(48,62,160,132,15);});
        line(48,96,208,96);[70,88,106].forEach(x=>{ctx.beginPath();ctx.arc(x,79,4,0,Math.PI*2);ctx.fill();});
        line(83,125,173,125);line(83,151,151,151);line(83,176,135,176);
        break;
      case 'apps':
        path(g=>{g.roundRect(78,35,100,186,18);});
        line(108,60,148,60);line(112,190,144,190);
        break;
      case 'seo':
        path(g=>{g.arc(112,108,57,.25,Math.PI*1.92);});
        line(153,151,202,200);
        break;
      case 'growth':
        path(g=>{g.moveTo(53,198);g.lineTo(53,57);});
        path(g=>{g.moveTo(53,198);g.lineTo(211,198);});
        path(g=>{g.moveTo(72,164);g.lineTo(111,132);g.lineTo(143,148);g.lineTo(192,82);});
        [[72,164],[111,132],[143,148],[192,82]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();});
        break;
      case 'data':
        path(g=>{g.ellipse(128,67,66,24,0,0,Math.PI*2);});
        path(g=>{g.moveTo(62,67);g.lineTo(62,183);g.bezierCurveTo(62,215,194,215,194,183);});
        path(g=>{g.moveTo(194,67);g.lineTo(194,183);});
        path(g=>{g.moveTo(62,125);g.bezierCurveTo(62,157,194,157,194,125);});
        break;
      case 'cloud':
        path(g=>{g.moveTo(76,169);g.bezierCurveTo(37,169,38,111,80,105);g.bezierCurveTo(91,57,151,48,177,91);g.bezierCurveTo(222,91,231,151,191,169);g.closePath();});
        path(g=>{g.moveTo(128,119);g.lineTo(128,178);g.moveTo(105,155);g.lineTo(128,178);g.lineTo(151,155);});
        break;
    }
    const texture=new THREE.CanvasTexture(c);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;
    iconTextures.push(texture);
    return texture;
  }

  function makeDust(count, spread, depth, size, opacity, seed) {
    let state = seed >>> 0;
    const random = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const positions = new Float32Array(count * 3);
    for (let i=0;i<count;i++) {
      positions[i*3] = (random()-.5) * spread;
      positions[i*3+1] = (random()-.5) * spread * .62;
      positions[i*3+2] = -random() * depth - 1;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const material = new THREE.PointsMaterial({color:0xa8d9f0,size,transparent:true,opacity,depthWrite:false,sizeAttenuation:true});
    const points = new THREE.Points(geometry,material);
    points.userData.drift = .00008 + random()*.00012;
    scene.add(points);
    return points;
  }

  function makeServiceModel(node) {
    const model = new THREE.Group();
    const accent = new THREE.Color(node.color);
    const dark = new THREE.MeshStandardMaterial({color:0x10243a,metalness:.72,roughness:.28});
    const shell = new THREE.MeshStandardMaterial({color:0x19334d,metalness:.62,roughness:.3});
    const screen = new THREE.MeshStandardMaterial({color:0x071522,metalness:.25,roughness:.18,emissive:accent,emissiveIntensity:.12});
    const trim = new THREE.MeshStandardMaterial({color:accent,metalness:.58,roughness:.24,emissive:accent,emissiveIntensity:.32});
    const light = new THREE.MeshBasicMaterial({color:accent});
    const white = new THREE.MeshStandardMaterial({color:0xeaf7ff,metalness:.12,roughness:.3});
    const addBox=(parent,w,h,d,mat,x,y,z,rx=0,ry=0,rz=0)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);parent.add(mesh);return mesh;
    };
    const addSphere=(parent,r,mat,x,y,z,sx=1,sy=1,sz=1)=>{
      const mesh=new THREE.Mesh(new THREE.SphereGeometry(r,24,18),mat);
      mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);return mesh;
    };
    const addCylinder=(parent,rt,rb,h,mat,x,y,z,rx=0,ry=0,rz=0)=>{
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,32),mat);
      mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);parent.add(mesh);return mesh;
    };
    const platformRadius=node.id==='core'?1.12:.78;
    const platform=new THREE.Mesh(new THREE.CylinderGeometry(platformRadius,platformRadius*1.04,.16,56),dark);
    platform.position.y=-.22;model.add(platform);
    const platformTop=new THREE.Mesh(new THREE.CylinderGeometry(platformRadius*.94,platformRadius*.94,.035,56),shell);
    platformTop.position.y=-.125;model.add(platformTop);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(platformRadius*.94,.018,8,72),light);
    rim.rotation.x=Math.PI/2;rim.position.y=-.105;rim.material=light;model.add(rim);

    if(node.id==='core'){
      // A compact, physical server-and-platform hub: three rack modules with visible ports.
      addBox(model,1.22,.72,.78,shell,0,.34,0);
      addBox(model,1.27,.08,.82,trim,0,.73,0);
      [-.39,0,.39].forEach((x,i)=>{
        addBox(model,.31,.48,.035,screen,x,.34,.414);
        for(let row=0;row<3;row++){
          addBox(model,.19,.035,.018,dark,x,.48-row*.105,.438);
          [-.065,.0,.065].forEach((dx,j)=>addSphere(model,.018, j===0?light:white,x+dx,.48-row*.105,.454));
        }
      });
      addBox(model,.82,.055,.58,dark,0,.78,0);
      addCylinder(model,.12,.16,.12,trim,0,.84,0);
      addSphere(model,.09,light,0,.94,0);
      // Sidecar service modules make the centre feel like an actual digital hub.
      [-.83,.83].forEach((x,i)=>{
        addBox(model,.36,.32,.38,shell,x,.19,-.02);
        addBox(model,.27,.045,.03,trim,x,.27,.19);
        addSphere(model,.035,light,x-.09,.19,.205);
      });
    } else if(node.id==='brand'){
      // A tilted creative board, colour swatches and a sculpted pen.
      const board=addBox(model,.88,.57,.07,shell,0,.32,0,-.12,0,-.1);
      addBox(model,.78,.47,.018,screen,0,.33,.045,-.12,0,-.1);
      [-.24,0,.24].forEach((x,i)=>addSphere(model,.075,[trim,white,light][i],x,.42,.075));
      addBox(model,.32,.055,.025,trim,-.18,.16,.08,-.12,0,-.1);
      addCylinder(model,.055,.07,.68,white,.48,.45,.14,0,0,-.52);
      addCylinder(model,.012,.055,.14,trim,.66,.15,.14,0,0,-.52);
      addSphere(model,.07,light,-.38,.08,.12,.9,.45,.45);
    } else if(node.id==='web'){
      // A readable browser window with navigation, page blocks and a data panel.
      addBox(model,1.02,.7,.11,shell,0,.38,0);
      addBox(model,.94,.59,.025,screen,0,.4,.07);
      addBox(model,.94,.12,.035,trim,0,.66,.09);
      [-.38,-.29,-.2].forEach((x,i)=>addSphere(model,.022,i===0?white:dark,x,.66,.118));
      addBox(model,.46,.055,.025,white,-.2,.52,.12);
      addBox(model,.3,.035,.025,trim,-.28,.43,.12);
      addBox(model,.25,.22,.025,dark,.29,.37,.12);
      addBox(model,.34,.045,.025,light,.27,.22,.12);
      addBox(model,.24,.035,.025,white,-.24,.29,.12);
      addBox(model,.36,.035,.025,white,-.2,.19,.12);
      addBox(model,.18,.035,.025,trim,-.28,.1,.12);
    } else if(node.id==='apps'){
      // A three-dimensional mobile device with app tiles on its display.
      addBox(model,.55,1.02,.12,dark,0,.43,0,0,-.12,0);
      addBox(model,.49,.92,.025,screen,0,.44,.07,0,-.12,0);
      addBox(model,.16,.025,.018,white,0,.84,.09,0,-.12,0);
      const tileMats=[trim,white,light];
      for(let row=0;row<2;row++)for(let col=0;col<2;col++){
        addBox(model,.12,.12,.018,tileMats[(row+col)%3],-.13+col*.26,.53-row*.2,.1,0,-.12,0);
      }
      addBox(model,.27,.035,.018,white,0,.13,.1,0,-.12,0);
    } else if(node.id==='seo'){
      // Search lens and handle, with a small results chart behind it.
      const lens=new THREE.Mesh(new THREE.TorusGeometry(.29,.065,16,48),trim);
      lens.position.set(-.12,.53,.12);model.add(lens);
      const glass=new THREE.Mesh(new THREE.CircleGeometry(.245,48),new THREE.MeshPhysicalMaterial({color:0x64cce8,transparent:true,opacity:.18,roughness:.08,metalness:.18,side:THREE.DoubleSide}));
      glass.position.set(-.12,.53,.1);model.add(glass);
      addCylinder(model,.055,.075,.48,white,.2,.17,.12,0,0,-.72);
      [-.36,-.12,.12].forEach((x,i)=>addBox(model,.12,.16+i*.09,.09,[dark,trim,light][i],x,.05+(i*.045),-.16));
    } else if(node.id==='growth'){
      // Three rising columns and a clear upward performance arrow.
      [-.34,0,.34].forEach((x,i)=>{
        const h=[.28,.48,.7][i];
        addBox(model,.2,h,.22,i===2?trim:shell,x,-.02+h/2,0);
        addBox(model,.13,.025,.025,light,x,h-.04, .125);
      });
      const points=[new THREE.Vector3(-.43,.32,.16),new THREE.Vector3(-.08,.48,.16),new THREE.Vector3(.2,.61,.16),new THREE.Vector3(.48,.9,.16)];
      const curve=new THREE.CatmullRomCurve3(points);
      model.add(new THREE.Mesh(new THREE.TubeGeometry(curve,28,.025,8,false),white));
      const arrow=new THREE.Mesh(new THREE.ConeGeometry(.075,.18,16),trim);
      arrow.position.set(.49,.91,.16);arrow.rotation.z=-.68;model.add(arrow);
    } else if(node.id==='data'){
      // Stacked database cylinders and a coin-like payment marker.
      [-.19,.02,.23].forEach((y,i)=>{
        addCylinder(model,.43,.43,.16,i===2?trim:shell,0,y+.18,-.02);
        const ring=new THREE.Mesh(new THREE.TorusGeometry(.39,.018,8,48),light);
        ring.position.set(0,y+.26,.0);ring.rotation.x=Math.PI/2;model.add(ring);
      });
      addCylinder(model,.18,.18,.07,white,.5,.12,.08,Math.PI/2,0,0);
      addBox(model,.06,.06,.025,trim,.5,.12,.125);
    } else if(node.id==='cloud'){
      // Cloud infrastructure silhouette with a shield and visible check.
      addSphere(model,.26,shell,-.28,.34,0,1.15,.92,.85);
      addSphere(model,.32,shell,0,.48,0,1,.95,.9);
      addSphere(model,.25,shell,.28,.34,0,1.12,.9,.85);
      addBox(model,.62,.19,.38,shell,0,.22,0);
      addBox(model,.31,.37,.07,trim,0,.37,.23,0,0,.0);
      addBox(model,.2,.25,.045,screen,0,.38,.275);
      const check=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-.07,.37,.31),new THREE.Vector3(-.015,.31,.32),new THREE.Vector3(.09,.45,.32)
      ]),16,.018,8,false),white);
      model.add(check);
    }
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    model.userData.motionPhase=['core','brand','web','apps','seo','growth','data','cloud'].indexOf(node.id)*.73;
    return model;
  }

  function makeNode(node) {
    const group=new THREE.Group();
    group.position.set(...node.position);
    group.userData.nodeId=node.id;
    const color=new THREE.Color(node.color);
    const model=makeServiceModel(node);
    group.add(model);
    // Invisible hit target preserves mouse/touch selection without obscuring the 3D artwork.
    const bead=new THREE.Mesh(
      new THREE.SphereGeometry(node.id==='core'?1.18:.88,24,18),
      new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false})
    );
    bead.userData.nodeId=node.id;
    group.add(bead);interactiveMeshes.push(bead);
    const inner=new THREE.Mesh(new THREE.SphereGeometry(.055,12,10),new THREE.MeshBasicMaterial({color:node.color}));
    inner.position.set(0,.94,.04);group.add(inner);
    const halo=new THREE.Mesh(
      new THREE.TorusGeometry(node.id==='core'?1.06:.72,.014,8,72),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity:.58})
    );
    halo.rotation.x=Math.PI/2;halo.position.y=-.105;group.add(halo);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color,transparent:true,opacity:node.id==='core'?.22:.14,depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.scale.set(node.id==='core'?3.2:1.9,node.id==='core'?2.4:1.5,1);glow.position.y=.3;group.add(glow);
    const label=document.createElement('div');
    label.className='ecosystem-node-label'+(node.id==='core'?' ecosystem-node-label--core':'');
    label.textContent=node.name;label.setAttribute('aria-hidden','true');
    const labelObject=new CSS2DObject(label);
    labelObject.position.set(0,node.id==='core'?1.55:1.32,0);group.add(labelObject);
    ecosystemStage.add(group);
    nodeObjects.set(node.id,{group,model,bead,inner,halo,glow,label,color});
  }

  function makeConnections() {
    const seen = new Set();
    ecosystem.forEach(node => {
      node.connections.forEach(otherId => {
        const edgeId = [node.id,otherId].sort().join(':');
        if (seen.has(edgeId)) return;
        seen.add(edgeId);
        const a = new THREE.Vector3(...byId.get(node.id).position); a.y += .62;
        const b = new THREE.Vector3(...byId.get(otherId).position); b.y += .62;
        const middle = a.clone().lerp(b,.5);
        middle.y += .28;
        middle.z += node.id==='core' || otherId==='core' ? .52 : .28;
        const curve = new THREE.CatmullRomCurve3([a,middle,b]);
        const geometry = new THREE.TubeGeometry(curve,64,.012,8,false);
        const material = new THREE.MeshStandardMaterial({color:0x4aaecb,emissive:0x1a7895,emissiveIntensity:.48,metalness:.5,roughness:.34,transparent:true,opacity:.26,depthWrite:false});
        const line = new THREE.Mesh(geometry,material);
        ecosystemStage.add(line);
        connectionObjects.push({line,material,edgeId,curve});

        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(.065,16,12),
          new THREE.MeshBasicMaterial({color:0xb8f7ff,transparent:true,opacity:.92})
        );
        pulse.userData.phase = Math.random();
        pulse.userData.curve = curve;
        ecosystemStage.add(pulse);
        pulseObjects.push(pulse);
      });
    });
  }

  function updateSelection(id, focusCamera) {
    if (!byId.has(id)) return;
    selectedId = id;
    const node = byId.get(id);
    if (title) title.textContent = node.name;
    if (copy) copy.textContent = node.description;
    if (metric) metric.textContent = node.metric;
    root.querySelectorAll('[data-eco-layer]').forEach(button => {
      const active = button.dataset.ecoLayer === id;
      button.classList.toggle('is-selected',active);
      button.setAttribute('aria-pressed',String(active));
    });
    const related = new Set([id,...node.connections]);
    nodeObjects.forEach((object,key) => {
      const active = related.has(key);
      object.label.classList.toggle('is-muted',!active);
      object.group.userData.targetScale = key===id ? 1.16 : active ? 1.035 : .88;
      object.glow.material.opacity = key===id ? .34 : active ? .2 : .055;
      object.halo.material.opacity = key===id ? .98 : active ? .56 : .12;
    });
    connectionObjects.forEach(edge => {
      const [a,b] = edge.edgeId.split(':');
      const active = a===id || b===id;
      edge.material.opacity = active ? .72 : .11;
      edge.material.color.set(active?0x8cecf3:0x426d91);
      edge.material.emissiveIntensity=active?.72:.22;
    });
    pulseObjects.forEach(pulse => {
      const edge = connectionObjects.find(item => item.pulse === pulse);
      if (edge) pulse.visible = edge.material.opacity > .3;
    });
    if (focusCamera) focusOn(node);
  }

  function focusOn(node) {
    const destination = new THREE.Vector3(...node.position);
    targetDestination.copy(destination);
    const direction = camera.position.clone().sub(controls.target).normalize();
    const distance = node.id==='core' ? 13.2 : 10.4;
    cameraDestination.copy(destination).add(direction.multiplyScalar(distance));
  }

  function resetView() {
    targetDestination.set(0,0,0);
    cameraDestination.set(0,.1,13.2);
    updateSelection('core',false);
  }

  function setPointerFromEvent(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX-rect.left)/rect.width)*2-1;
    pointer.y = -((event.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(pointer,camera);
    const hits = raycaster.intersectObjects(interactiveMeshes,false);
    return hits.length ? hits[0].object.userData.nodeId : null;
  }

  function updateHover(id) {
    if (hoveredId===id) return;
    hoveredId=id;
    renderer.domElement.style.cursor=id?'pointer':'grab';
    nodeObjects.forEach((object,key) => {
      object.group.userData.hoverScale = key===id ? 1.12 : 1;
    });
  }

  function onPointerMove(event) {
    if (pointerStart) return;
    updateHover(setPointerFromEvent(event));
  }
  function onPointerDown(event) {
    pointerStart={x:event.clientX,y:event.clientY,id:event.pointerId};
  }
  function onPointerUp(event) {
    if (!pointerStart) return;
    const moved = Math.hypot(event.clientX-pointerStart.x,event.clientY-pointerStart.y);
    pointerStart=null;
    if (moved>7) return;
    const id=setPointerFromEvent(event);
    if (id) updateSelection(id,true);
  }
  function onKeyDown(event) {
    if (event.key==='Escape') resetView();
  }

  function resize() {
    if (disposed) return;
    const width=Math.max(1,wrap.clientWidth);
    const height=Math.max(1,wrap.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(width,height,false);
    composer.setSize(width,height);
    labelRenderer.setSize(width,height);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
  }

  function render(now) {
    frameId=0;
    if (disposed || !visible || document.hidden) return;
    frameId=requestAnimationFrame(render);
    if (reduceMotion && lastFrame) return;
    if (!reduceMotion && now-lastFrame<16) return;
    const delta=Math.min(clock.getDelta(),.05);
    lastFrame=now || 1;
    const elapsed=clock.elapsedTime;

    nodeObjects.forEach((object,key) => {
      const target=object.group.userData.targetScale||1;
      const hover=object.group.userData.hoverScale||1;
      object.group.scale.lerp(new THREE.Vector3(target*hover,target*hover,target*hover),.085);
      if (!reduceMotion) {
        object.group.position.y=byId.get(key).position[1]+Math.sin(elapsed*.9+object.model.userData.motionPhase)*.045;
        object.model.rotation.y=Math.sin(elapsed*.42+object.model.userData.motionPhase)*.045;
        object.model.rotation.z=Math.sin(elapsed*.58+object.model.userData.motionPhase)*.018;
        object.inner.material.opacity=.65+.25*Math.sin(elapsed*1.6+object.model.userData.motionPhase);
        object.halo.rotation.z+=delta*(key==='core'?.08:.12);
        object.group.children.forEach(child => {
          if (child.userData.orbitSpeed) child.rotation.z+=child.userData.orbitSpeed*60;
        });
      }
    });
    pulseObjects.forEach(pulse => {
      if (!reduceMotion) pulse.userData.phase=(pulse.userData.phase+delta*.17)%1;
      const point=pulse.userData.curve.getPointAt(pulse.userData.phase);
      pulse.position.copy(point);
    });
    camera.position.lerp(cameraDestination,.055);
    controls.target.lerp(targetDestination,.055);
    controls.update();
    if (!reduceMotion) {
      /* Individual service modules float and articulate; the architecture itself stays composed and readable. */
      dustFar.rotation.y+=.000018;
    }
    composer.render();
    labelRenderer.render(scene,camera);
  }

  try {
    scene=new THREE.Scene();
    scene.background=new THREE.Color(0x07111f);
    scene.fog=new THREE.FogExp2(0x07111f,.025);
    scene.add(ecosystemStage);
    camera=new THREE.PerspectiveCamera(42,Math.max(1,wrap.clientWidth)/Math.max(1,wrap.clientHeight),.1,90);
    camera.position.copy(cameraDestination);

    renderer=new THREE.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(Math.max(1,wrap.clientWidth),Math.max(1,wrap.clientHeight),false);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.28;

    labelRenderer=new CSS2DRenderer();
    labelRenderer.setSize(Math.max(1,wrap.clientWidth),Math.max(1,wrap.clientHeight));
    labelRenderer.domElement.className='ecosystem-label-layer';
    labelRenderer.domElement.setAttribute('aria-hidden','true');
    labelRenderer.domElement.style.pointerEvents='none';
    wrap.appendChild(labelRenderer.domElement);

    composer=new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene,camera));
    const bloom=new UnrealBloomPass(new THREE.Vector2(wrap.clientWidth,wrap.clientHeight),.34,.22,.9);
    bloom.threshold=.9;
    bloom.strength=.28;
    bloom.radius=.22;
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;
    controls.dampingFactor=.055;
    controls.rotateSpeed=.48;
    controls.zoomSpeed=.62;
    controls.panSpeed=.42;
    controls.enablePan=false;
    controls.minDistance=8;
    controls.maxDistance=19;
    controls.minPolarAngle=.28;
    controls.maxPolarAngle=Math.PI-.28;
    controls.target.set(0,0,0);

    const ambient=new THREE.AmbientLight(0xc5d9ec,1.05);
    scene.add(ambient);
    const keyLight=new THREE.PointLight(0x7bdff0,42,28,1.5);
    keyLight.position.set(-4,5,5);
    scene.add(keyLight);
    const violetLight=new THREE.PointLight(0x9a8cff,30,26,1.5);
    violetLight.position.set(4,-3,-2);
    scene.add(violetLight);
    const rimLight=new THREE.PointLight(0x75d9c5,20,22,1.5);
    rimLight.position.set(0,-5,4);
    scene.add(rimLight);

    dustFar=makeDust(260,30,22,.018,.16,731);

    ecosystem.forEach(makeNode);
    makeConnections();
    connectionObjects.forEach(edge => {
      const [a,b]=edge.edgeId.split(':');
      edge.pulse=pulseObjects.find(pulse=>pulse.userData.curve===edge.curve);
      edge.material.opacity=(a==='core'||b==='core')?.34:.18;
    });

    root.querySelectorAll('[data-eco-layer]').forEach(button => {
      button.addEventListener('click',()=>updateSelection(button.dataset.ecoLayer,true));
    });
    resetButton?.addEventListener('click',resetView);
    renderer.domElement.addEventListener('pointermove',onPointerMove,{passive:true});
    renderer.domElement.addEventListener('pointerdown',onPointerDown,{passive:true});
    renderer.domElement.addEventListener('pointerup',onPointerUp,{passive:true});
    renderer.domElement.addEventListener('pointercancel',()=>{pointerStart=null;},{passive:true});
    renderer.domElement.addEventListener('keydown',onKeyDown);
    renderer.domElement.setAttribute('aria-label','Interactive three-dimensional Webazi digital ecosystem. Drag to rotate, scroll to zoom, or select a service layer below.');
    renderer.domElement.setAttribute('tabindex','0');

    resizeObserver=new ResizeObserver(resize);
    resizeObserver.observe(wrap);
    window.addEventListener('resize',resize,{passive:true});
    visibilityObserver=new IntersectionObserver(entries=>{
      visible=Boolean(entries[0]?.isIntersecting);
      if (visible && !document.hidden) queueRender();
      else if (frameId) {cancelAnimationFrame(frameId);frameId=0;}
    },{threshold:.03});
    visibilityObserver.observe(root);
    const onVisibility=()=>{if(document.hidden){if(frameId)cancelAnimationFrame(frameId);frameId=0;}else queueRender();};
    document.addEventListener('visibilitychange',onVisibility);
    root.addEventListener('webazi:dispose',()=>dispose(),{once:true});

    function queueRender() {
      if (!frameId && visible && !document.hidden && !disposed) frameId=requestAnimationFrame(render);
    }
    function dispose() {
      if (disposed) return;
      disposed=true;
      if (frameId) cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',onVisibility);
      controls?.dispose();
      scene.traverse(object=>{
        object.geometry?.dispose?.();
        if (object.material) (Array.isArray(object.material)?object.material:[object.material]).forEach(material=>material.dispose?.());
      });
      glowTexture.dispose();
      iconTextures.forEach(texture=>texture.dispose());
      composer?.dispose?.();
      renderer?.dispose();
      labelRenderer?.domElement.remove();
    }
    window.addEventListener('pagehide',dispose,{once:true});

    updateSelection('core',false);
    root.classList.add('ecosystem-ready');
    if (fallback) fallback.hidden=true;
    queueRender();
    if (reduceMotion) {
      /* One stable frame: no perpetual animation for reduced-motion visitors. */
      requestAnimationFrame(()=>{if(!disposed){composer.render();labelRenderer.render(scene,camera);}});
    }
  } catch (error) {
    console.error('Webazi ecosystem 3D initialisation failed:',error);
    canvas.hidden=true;
    const labelLayer=wrap.querySelector('.ecosystem-label-layer');
    labelLayer?.remove();
    if (fallback) {
      fallback.hidden=false;
      fallback.dataset.errorType=error?.name||'InitialisationError';
      fallback.dataset.errorMessage=String(error?.message||error).slice(0,240);
      const positions={
        core:[450,260],brand:[190,125],web:[365,72],apps:[575,88],
        seo:[755,180],growth:[710,390],data:[470,455],cloud:[175,385]
      };
      const edgeMarkup=[];
      const nodeMarkup=[];
      const rendered=new Set();
      ecosystem.forEach(node=>{
        node.connections.forEach(otherId=>{
          const edgeId=[node.id,otherId].sort().join(':');
          if(rendered.has(edgeId))return;
          rendered.add(edgeId);
          const a=positions[node.id],b=positions[otherId];
          edgeMarkup.push('<line class="eco-fallback-edge" x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'"/>');
        });
      });
      ecosystem.forEach(node=>{
        const [x,y]=positions[node.id];
        const core=node.id==='core';
        nodeMarkup.push(
          '<g class="eco-fallback-node'+(core?' is-core':'')+'" data-fallback-node="'+node.id+'" tabindex="0" role="button" aria-label="Explore '+node.name+'">'+
          '<circle class="eco-fallback-halo" cx="'+x+'" cy="'+y+'" r="'+(core?70:34)+'" fill="'+node.color+'"/>'+
          '<circle class="eco-fallback-ring" cx="'+x+'" cy="'+y+'" r="'+(core?34:19)+'" stroke="'+node.color+'"/>'+
          '<circle class="eco-fallback-dot" cx="'+x+'" cy="'+y+'" r="'+(core?20:10)+'" fill="'+node.color+'"/>'+
          '<text x="'+x+'" y="'+(y+(core?94:57))+'" text-anchor="middle">'+node.name+'</text></g>'
        );
      });
      fallback.innerHTML=
        '<svg class="ecosystem-fallback-svg" viewBox="0 0 900 540" role="group" aria-label="Webazi digital ecosystem map">'+
        '<defs><radialGradient id="eco-fallback-bg"><stop offset="0" stop-color="#12334a" stop-opacity=".62"/><stop offset="1" stop-color="#030408" stop-opacity="0"/></radialGradient>'+
        '<filter id="eco-fallback-glow"><feGaussianBlur stdDeviation="8" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'+
        '<rect width="900" height="540" fill="url(#eco-fallback-bg)"/>'+edgeMarkup.join('')+
        '<circle class="eco-fallback-orbit" cx="450" cy="260" r="120"/>'+
        '<circle class="eco-fallback-orbit eco-fallback-orbit--inner" cx="450" cy="260" r="82"/>'+
        nodeMarkup.join('')+'</svg>'+
        '<p class="ecosystem-fallback-caption">Interactive ecosystem map · Select a service layer to explore</p>';

      const selectFallback=id=>{
        const node=byId.get(id);
        if(!node)return;
        fallback.querySelectorAll('[data-fallback-node]').forEach(el=>el.classList.toggle('is-active',el.dataset.fallbackNode===id));
        root.querySelectorAll('[data-eco-layer]').forEach(button=>{
          const active=button.dataset.ecoLayer===id;
          button.classList.toggle('is-selected',active);
          button.setAttribute('aria-pressed',String(active));
        });
        if(title)title.textContent=node.name;
        if(copy)copy.textContent=node.description;
        if(metric)metric.textContent=node.metric;
      };
      fallback.querySelectorAll('[data-fallback-node]').forEach(el=>{
        el.addEventListener('click',()=>selectFallback(el.dataset.fallbackNode));
        el.addEventListener('keydown',event=>{
          if(event.key==='Enter'||event.key===' '){event.preventDefault();selectFallback(el.dataset.fallbackNode);}
        });
      });
      root.querySelectorAll('[data-eco-layer]').forEach(button=>{
        button.addEventListener('click',()=>selectFallback(button.dataset.ecoLayer));
      });
      resetButton?.addEventListener('click',()=>selectFallback('core'));
      selectFallback('core');
    }
  }
})();