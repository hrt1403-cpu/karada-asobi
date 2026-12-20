import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Point} from '../lib/voyage'
import {Quality} from '../lib/quality'

// Bake the little islands and vehicles into one coloured mesh each.
function sculpture(build:(part:(color:number,x:number,y:number,z:number,w:number,h:number,d:number,angle?:number,kind?:'cone'|'box'|'ring')=>void)=>void){
  const pieces:T.BufferGeometry[]=[]
  build((color,x,y,z,w,h,d,angle=0,kind)=>{
    const g=kind==='cone'?new T.ConeGeometry(1,2,9):kind==='box'?new T.BoxGeometry(2,2,2):kind==='ring'?new T.TorusGeometry(1,.085,8,44):new T.SphereGeometry(1,14,10)
    g.scale(w,h,d).rotateZ(angle).translate(x,y,z)
    const rgb=new T.Color(color), count=g.attributes.position.count
    const values=new Float32Array(count*3)
    for(let i=0;i<count;i++)rgb.toArray(values,i*3)
    g.setAttribute('color',new T.BufferAttribute(values,3))
    pieces.push(g)
  })
  const geo=mergeGeometries(pieces)
  pieces.forEach(g=>g.dispose())
  return new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x393947}))
}

function vehicle(sea:boolean){
  return sculpture(add=>{
    const red=0xf53343, yellow=0xffb516, white=0xfff5da
    if(sea){
      add(yellow,0,0,0,.82,.62,.66)
      add(0x142f62,0,0,.46,.5,.5,.25)
      add(0x23cae0,0,0,.58,.41,.41,.21)
      add(white,-.13,.19,.78,.14,.065,.025,.45)
      add(0xff8931,0,.61,0,.09,.27,.09)
      add(red,.09,.86,0,.2,.1,.1)
      for(const side of [-1,1]){
        add(0xf36a25,side*.78,-.08,0,.25,.24,.48)
        add(white,side*.79,-.08,.34,.16,.16,.12)
        add(0x162958,side*.14,0,.79,.04,.08,.04)
      }
    }else{
      add(red,0,0,0,.39,.38,1.15)
      add(0x263876,0,.28,-.14,.28,.31,.53)
      add(0x89faff,0,.34,-.14,.24,.26,.48)
      add(white,0,.03,0,1.72,.1,.46)
      for(const side of [-1,1]){
        add(red,side*1.48,.04,0,.29,.095,.32)
        add(yellow,side*.96,.06,0,.11,.1,.4)
        add(0x65dfff,side*1.6,.07,.12,.09,.09,.12)
      }
      add(red,0,.14,.94,.75,.09,.29)
      add(yellow,0,.36,.93,.08,.44,.29)
      add(white,0,.12,1.09,.14,.15,.15)
    }
  })
}

function scenery(sea:boolean,variant:number){
  return sculpture(add=>{
    if(sea){
      add(0x3269a2,0,-2.2,0,2.1,2.8,1.7)
      add(0x25b7ab,0,0,0,1.8,.76,1.6)
      for(let i=0;i<9;i++){
        const a=i*2.4, h=.5+(i*7%5)*.29
        const x=Math.cos(a)*1.1,z=Math.sin(a),color=[0xff536c,0xff9735,0xd164ef][(i+variant)%3]
        add(color,x,h*.68,z,.16,h,.17,0)
        add(color,x+.2,h*.92,z,.12,h*.46,.13,-.55)
        add(color,x-.18,h*.73,z,.12,h*.39,.13,.6)
        add(0xffdeb6,x,h*1.68,z,.12,.11,.12)
      }
    }else if(variant===1){
      for(let i=-2;i<=2;i++)add(0xfffaff,i*.92,1-Math.abs(i)*.48,0,1.4,1.15,1.6)
    }else{
      add(0x936d91,0,-1,0,1.9,1.45,1.9,Math.PI,'cone')
      add(0x56ca61,0,.24,0,2.04,.55,2.04)
      for(let i=-1;i<=1;i++){
        add(0x914039,i,.88,.2,.11,.5,.11)
        add(0x168e68,i,1.65-i*.32,.2,.65,1,.65,0,'cone')
      }
      add(0xfff4db,.45,1.04,1,.49,.47,.44,0,'box')
      add(0xff542b,.45,1.83,1,.88,.58,.87,0,'cone')
      add(0x3b568b,.45,1,1.45,.15,.22,.04,0,'box')
    }
  })
}

export function makeVoyage(canvas:HTMLCanvasElement,sea:boolean,world:boolean){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.1,100)
  if(world){
    canvas.style.background=sea
      ? 'radial-gradient(ellipse at 45% -10%,#eeffff 0%,transparent 42%),repeating-conic-gradient(from 140deg at 45% -15%,#a4ffff16 0deg 6deg,transparent 6deg 16deg),linear-gradient(#2ef4df,#088cc0 46%,#152c7b 89%,#233986)'
      : 'radial-gradient(circle at 74% 24%,#fffef1 0 4%,#fff5b580 4.3%,transparent 19%),linear-gradient(#3063e3,#62c9ff 30%,#ffe2b8 53%,#fd9e9c 66%,#826ee5)'
  }
  scene.fog=new T.Fog(sea?0x16b8d8:0xffeadb,10,58)
  scene.add(new T.HemisphereLight(0xffffff,sea?0x4892fd:0xffbdb5,1.85))
  const key=new T.DirectionalLight(0xfff5dd,2.2)
  key.position.set(-4,8,5);scene.add(key)
  const craft=vehicle(sea)
  const gate=sculpture(add=>{
    add(0xffa916,0,0,0,1,1,1,0,'ring')
    add(0xfffbd7,0,0,.05,.87,.87,.45,0,'ring')
    if(sea){
      add(0xff99db,0,0,0,.57,.57,.57)
      add(0xffffff,-.2,.22,.46,.15,.1,.09)
    }else{
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4
        add(0xffc21b,-Math.sin(a)*.4,Math.cos(a)*.4,0,.32,.4,.2,a,'cone')
      }
      add(0xffff63,0,0,0,.4,.4,.25)
    }
  })
  scene.add(craft,gate)
  const groups=[0,1,2].map(i=>scenery(sea,i))
  const props=Array.from({length:18},(_,i)=>groups[i%3].clone())
  const colors=[0xff5355,0x7c48f5,0xff8c12]
  const clouds=colors.map(color=>sculpture(add=>{
    if(sea){
      add(0xff9735,0,0,0,.74,.41,.4)
      add(0xffe8aa,0,0,0,.17,.43,.41)
      add(0xff6430,-.8,0,0,.44,.32,.28,-Math.PI/2,'cone')
      add(0x20204f,.44,.08,.32,.075,.075,.075)
    }else{
      add(color,0,0,0,.97,1.2,.97)
      add(0xffedbb,0,0,0,.99,.4,.99)
      add(0x975037,0,-1.45,0,.31,.23,.3,0,'box')
    }
  }))
  const flyers=Array.from({length:7},(_,i)=>clouds[i%3].clone())
  if(world)scene.add(...props,...flyers)
  const floor=new T.Mesh(new T.PlaneGeometry(130,85,50,35),new T.MeshPhongMaterial({color:0x25b5ac,flatShading:true}))
  const surface=floor.geometry.attributes.position
  for(let i=0;i<surface.count;i++){
    const x=surface.getX(i),y=surface.getY(i)
    surface.setZ(i,.3*Math.cos(x*1.3+y*.5)+.45*Math.sin(y*.8))
  }
  floor.geometry.computeVertexNormals()
  floor.rotation.x=-Math.PI/2
  floor.position.set(0,-5.6,-34)
  if(sea&&world)scene.add(floor)
  const quality=new Quality(1.35)
  let last=0,dpr=Math.min(1.35,devicePixelRatio),width=0,height=0
  const halfY=Math.tan(27*Math.PI/180)
  function render(t:number,p:Point,target:Point,u:number,bank:number){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const now=performance.now(),ratio=quality.sample(now-last,dpr)
    last=now
    if(w!==width||h!==height||dpr!==ratio){
      width=w;height=h;dpr=ratio
      renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
      camera.aspect=w/h;camera.updateProjectionMatrix()
    }
    const halfX=halfY*w/h, unit=Math.min(halfX,halfY)
    floor.position.z=-34+Math.sin(t*.4)*2
    props.forEach((o,i)=>{
      const z=54-((t*5+i*17.3)%53),side=i%2?1:-1
      o.position.set(side*(2.8+halfX*(6+i%5*2))-(p.x-.5)*2,sea?-4.35:-3.2-(i%3)*1.4,-z)
      o.rotation.y=i+t*.09
      o.scale.setScalar(.8+(i%4)*.26)
    })
    flyers.forEach((o,i)=>{
      const z=39-(t*2.1+i*11)%31
      o.position.set((Math.sin(i*8+t*.21)*.94)*halfX*z,(.33+i%3*.17)*halfY*z+Math.sin(t+i)*.42,-z)
      o.scale.setScalar(sea?1:.59+i%3*.14)
      o.rotation.y=sea?Math.sin(i+t*.5)*.9:0
    })
    function place(o:T.Object3D,pt:Point,z:number,size:number){
      o.position.set((pt.x*2-1)*halfX*z,(1-pt.y*2)*halfY*z,-z)
      o.scale.setScalar(unit*z*size)
    }
    place(craft,p,4,sea?.17:.175)
    craft.rotation.set(.32,-bank*.36,-bank*.55)
    const depth=1-u
    const f=sea?1:1/(1+depth*1.65)
    place(gate,{x:.5+(target.x-.5)*f,y:.5+(target.y-.5)*f},6+depth*11,.12+.18*u)
    gate.rotation.y=Math.sin(t*3)*.25
    gate.rotation.z=.18*Math.sin(t*2)
    renderer.render(scene,camera)
  }
  return {render,dispose(){
    for(const mesh of [craft,gate,...clouds,...groups]){mesh.geometry.dispose();mesh.material.dispose()}
    floor.geometry.dispose();floor.material.dispose()
    renderer.dispose()
  }}
}
