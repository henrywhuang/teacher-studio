import {cuffs} from './cuffs.js'
import {applyTrim} from './seams.js'
import { bodyFrame,ease } from './frame.js'

const kneeZ=.48872, hipZ=.8938

// Grade the lower bodice in pattern coordinates, keeping the original thread
// lines. Selecting by bone excludes the wrist when it passes waist height.
function hem(base,bone,uv,frame) {
  const rows=[]
  for(let i=0;i<bone.length;i++){
    if(bone[i]>3)continue
    const h=uv[2*i+1]
    if(h<705)continue
    const x=base[i*3]-.003
    const side=x / Math.max(.115,.19 - Math.max(0,h<935?935-h:0)*.00037)
    const gather=ease((h-711)/119)
    const fall=ease((h-841)/91)
    const shape=gather*(.026-.010*fall)
    const roll=ease((h-921)/13)
    const depth=base[3*i+1]
    rows.push([3*i,side,shape,fall,roll,depth,h])
  }
  const B=frame.pelvis
  return (p,m,ac) => {
    frame.update(m)
    const r=frame.right.load,l=frame.left.load,wide=Math.max(r,l)
    if(Math.max(wide,frame.left.forward,frame.right.forward)<1e-6)return
    for(const [k,side,shape,fall,roll,depth,h] of rows){
      const weight=r+(l-r)*ease(.5+side*.72)
      const gain=wide*.35+weight*.65
      const dx=side*(-shape-.0015*fall-.005*roll)*gain
      const dy=-depth*(depth>0?.112:.040)*gain*fall
      let dz=-fall*(.011+.016*side*side)*gain
      if(h>810){
        const leg=side>0?frame.left:frame.right
        const px=p[k]-m[B+3],py=p[k+1]-m[B+7],pz=p[k+2]-m[B+11]
        const x=Math.abs(px*m[B]+py*m[B+4]+pz*m[B+8]+dx)
        const y=px*m[B+1]+py*m[B+5]+pz*m[B+9]+dy
        const z=px*m[B+2]+py*m[B+6]+pz*m[B+10]+dz
        const offset=x-.0857
        const grey=ac.outfit.pants==='grey'
        const spread=grey?.121:.103
        const t=(y-offset*leg.depthSlope-.006)/spread
        const surface=hipZ-offset*leg.fallSlope + (grey?.098:.096)*Math.sqrt(Math.max(0,1-t*t))
        const delta=surface+.0016+(grey?.003*ease((leg.fallSlope-.20)/.14):0)+(934-h)*.000135-z
        const contact=delta<-.006?0:delta>.006?delta:(delta+.006)*(delta+.006)/.024
        const flexion=ease((x-.016)/.067)*ease((.185-x)/.057)*ease((-.034-y)/.042)
        dz+=ease((x-.095)/.037)*ease(leg.load*2)*contact
        dz+=leg.forward*flexion*ease((h-858)/73)*(grey?.015:.010)
      }
      p[k]+=m[B]*dx+m[B+1]*dy+m[B+2]*dz
      p[k+1]+=m[B+4]*dx+m[B+5]*dy+m[B+6]*dz
      p[k+2]+=m[B+8]*dx+m[B+9]*dy+m[B+10]*dz
    }
  }
}

// A narrow material band on the rear panel will fold back on itself under
// ordinary skinning. Redistribute the cloth along the flexion bisector,
// maintaining the tube radius over the calf and a smooth popliteal hollow.
function flexion(base,frame,navy) {
  const entries=[[],[]]
  for(let i=0;i<base.length;i+=3){
    const s=kneeZ-base[i+2]
    if(s<-.320||s>.332)continue
    const y=base[i+1]+.00738*(1-Math.abs(s)/.40)
    const band=ease((s+.295)/.118)*ease((.332-s)/.155)
    const rear=ease((y-.006)/.053)
    const front=ease((-y-.01)/.041)
    const calf=ease((s+.01)/.136)
    const thigh=ease((-s-.01)/.17)
    const radius=.054+.014*calf+.0295*thigh
    const crown=front*(.004+.003*calf)*band
    const extension=front*ease((-s-.018)/.104)*ease((s+.320)/.135)*.0175
    entries[base[i]>0?1:0].push(i,s,rear*band,radius,crown,extension)
  }
  const right=new Float32Array(entries[0]),left=new Float32Array(entries[1])
  function bend(p,leg,data) {
    const {K,U,V,cos,sin,flex}=leg
    if(flex===0)return
    for(let n=0;n<data.length;n+=6){
      const i=data[n],s=data[n+1],rear=data[n+2],radius=data[n+3],front=data[n+4]
      const x=p[i]-K[0], y=p[i+1]-K[1], z=p[i+2]-K[2]
      let du=0,dv=front*flex*(navy?1:.44)
      if(rear>0){
        const u=x*U[0]+y*U[1]+z*U[2]
        const v=x*V[0]+y*V[1]+z*V[2]
        const a=s*(cos - radius*sin/Math.sqrt(.128*.128+s*s))
        const h=-(radius+sin*(Math.sqrt(.0001+a*a)-.005))/cos
        const t=flex*rear
        du=(a-u)*t
        dv=(h-v)*t
      }
      const lift=flex*data[n+5]
      du-=sin*lift;dv+=cos*lift
      if(s<-.072&&leg.load){
        const expansion=ease((s+.302)/.084)*ease((-s-.116)/.085)*leg.load*rear
        du+=sin*.005*expansion
        dv-=cos*.005*expansion
      }
      p[i]+=U[0]*du+V[0]*dv
      p[i+1]+=U[1]*du+V[1]*dv
      p[i+2]+=U[2]*du+V[2]*dv
    }
  }
  return p=>{bend(p,frame.right,right);bend(p,frame.left,left)}
}

function rise(base,frame,navy) {
  const active=[]
  for(let i=0;i<base.length;i+=3){
    const z=base[i+2]
    if(z<.568)continue
    const taper=ease((z-.568)/.115)
    const belt=ease((z-.895)/.096)
    const crest=ease((.908-z)/.081)*taper
    active.push(i,taper,belt,crest)
  }
  const rows=new Float32Array(active),B=frame.pelvis
  return (p,m,ac) => {
    const r=frame.right.load,l=frame.left.load,wide=Math.max(r,l)
    if(wide<1e-6)return
    const unilateral=Math.abs(r-l)
    const outside=ac.outfit.top==='knit'
    for(let n=0;n<rows.length;n+=4){
      const i=rows[n]
      const px=p[i]-m[B+3], py=p[i+1]-m[B+7], pz=p[i+2]-m[B+11]
      const x=m[B]*px+m[B+4]*py+m[B+8]*pz
      const z=m[B+2]*px+m[B+6]*py+m[B+10]*pz-hipZ
      const a=Math.abs(x)
      const w=r+(l-r)*ease(.5+x/.18)
      const gain=wide*.35+w*.65
      let dx=0,dz=0
      if(outside&&rows[n+2]>0)dx=-x*.119*rows[n+2]*gain
      if(rows[n+3]>0){
        const top=ease((z-.002)/.060)*ease((a-.06)/.098)*ease((.31-a)/.114)
        dz+=top*.0052*rows[n+3]*w
      }
      if(z<-.018&&a<.322){
        const under=ease((-.018-z)/.059)*rows[n+1]
        const support=1-ease((a-.069)/.092)
        const roll=ease(a/.043)*ease((.096-a)/.050)
        const middle=1-ease(a/.105)
        const drape=ease((a-.115)/.076)*ease((.302-a)/.056)
        dz+=under*(gain*(support*(navy?.020:.019)+roll*(navy?.012:.0045)+unilateral*.022*middle)-w*drape*(navy?.022:.0167))
      }
      p[i]+=m[B]*dx+m[B+2]*dz
      p[i+1]+=m[B+4]*dx+m[B+6]*dz
      p[i+2]+=m[B+8]*dx+m[B+10]*dz
    }
  }
}

// Fair the saddle over material-neighbour edges. A stitched side remains
// connected to its own pattern even where the two legs come into contact.
function fairSaddle(base,index,frame) {
  const n=base.length/3,degree=new Uint8Array(n),adj=new Uint32Array(n*10)
  for(let k=0;k<index.length;k+=3){
    const a=index[k],b=index[k+1],c=index[k+2]
    adj[a*10+degree[a]++]=3*b
    adj[b*10+degree[b]++]=3*c
    adj[c*10+degree[c]++]=3*a
  }
  const weights=[],links=[]
  for(let i=0;i<degree.length;i++) {
    const z=base[i*3+2]
    const t=ease((z-.611)/.113)*ease((.919-z)/.063)
    if(!t || degree[i]<3 || degree[i]>10) continue
    weights.push(3*i,degree[i],t*.68)
    for(let j=0;j<degree[i];j++)links.push(adj[i*10+j])
  }
  const rows=new Float32Array(weights),graph=new Uint32Array(links),tmp=new Float32Array(weights.length)
  return p=>{
    const amount=Math.max(frame.left.load,frame.right.load,frame.left.forward,frame.right.forward)
    if(amount<1e-6)return
    for(let run=0;run<8;run++) {
      let cursor=0
      for(let j=0;j<rows.length;j+=3){
        const own=rows[j],neighbors=rows[j+1],a=rows[j+2]*amount
        let x=0,y=0,z=0
        const end=cursor+neighbors
        while(cursor<end){
          const i=graph[cursor++]
          x+=p[i];y+=p[i+1];z+=p[i+2]
        }
        tmp[j]=p[own]+a*(x/neighbors-p[own])
        tmp[j+1]=p[own+1]+a*(y/neighbors-p[own+1])
        tmp[j+2]=p[own+2]+a*(z/neighbors-p[own+2])
      }
      for(let j=0;j<rows.length;j+=3){
        const i=rows[j]
        p[i]=tmp[j];p[i+1]=tmp[j+1];p[i+2]=tmp[j+2]
      }
    }
  }
}

export function fitGarment(surface,base,bone,meta,source) {
  if(surface.area==='pants'||(surface.wardrobe==='knit'&&surface.area==='top'))applyTrim(surface,base,bone,source)
  if(surface.wardrobe==='knit'&&surface.area==='top'){
    return hem(base,bone,source.blocks[surface.id+'.uv'],bodyFrame(meta))
  }
  if(surface.area!=='pants')return null
  const frame=bodyFrame(meta),navy=surface.wardrobe==='navy'
  const clearance=cuffs(base,frame)
  const relax=fairSaddle(base,source.blocks[surface.id+'.index'],frame)
  const hips=rise(base,frame,navy),knees=flexion(base,frame,navy)
  return (p,m,ac)=>{
    frame.update(m)
    hips(p,m,ac)
    knees(p)
    relax(p)
    clearance(p,m)
  }
}
