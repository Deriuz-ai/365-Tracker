import { useEffect, useRef } from 'react';

const add = (a,b) => a.map((v,i)=>v+b[i]);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const mul = (a,k) => a.map(v=>v*k);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = a => mul(a, 1 / Math.hypot(...a));
const dot = (a,b) => a.reduce((n,v,i)=>n+v*b[i],0);
const curve = t => [(1.03+.42*Math.cos(3*t))*Math.cos(2*t), (1.03+.42*Math.cos(3*t))*Math.sin(2*t), .47*Math.sin(3*t)];
function rotate(p) {
  let [x,y,z] = p;
  [y,z] = [y*Math.cos(.53)-z*Math.sin(.53), y*Math.sin(.53)+z*Math.cos(.53)];
  [x,z] = [x*Math.cos(-.38)+z*Math.sin(-.38), -x*Math.sin(-.38)+z*Math.cos(-.38)];
  return [x*Math.cos(-.24)-y*Math.sin(-.24), x*Math.sin(-.24)+y*Math.cos(-.24), z];
}
function surface(t,v) {
  const tangent = norm(sub(curve(t+.001),curve(t-.001)));
  const n = norm(cross(tangent,[0,0,1])), b = norm(cross(tangent,n));
  const u = add(mul(n,Math.cos(2*t)),mul(b,Math.sin(2*t)));
  const w = add(mul(n,-Math.sin(2*t)),mul(b,Math.cos(2*t)));
  return rotate(add(curve(t),add(mul(u,.255*Math.cos(v)),mul(w,.17*Math.sin(v)))));
}
function smooth(a,b,x) {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function softStrip(x, center, width, softness) {
  return 1-smooth(width-softness,width+softness,Math.abs(x-center));
}
function draw(canvas) {
  const W=840, H=430, scale=112;
  canvas.width=W; canvas.height=H;
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  ctx.save(); ctx.translate(W*.53,H*.52); ctx.rotate(-.14);
  for (let i=0;i<4;i++) {
    ctx.beginPath(); ctx.ellipse(0,0,235+i*35,105+i*20,0,0,Math.PI*2);
    ctx.strokeStyle=`rgba(207,218,230,${.10-i*.014})`; ctx.lineWidth=1; ctx.stroke();
  }
  ctx.restore();
  const image=ctx.createImageData(W,H), pixels=image.data;
  const depth=new Float32Array(W*H); depth.fill(-Infinity);
  const N=440, M=56, tau=2*Math.PI, vertices=[];
  for (let i=0;i<N;i++) {
    const t=i*tau/N, center=rotate(curve(t));
    for (let j=0;j<M;j++) {
      const v=j*tau/M, p=surface(t,v);
      let normal=norm(cross(sub(surface(t+.001,v),surface(t-.001,v)),sub(surface(t,v+.001),surface(t,v-.001))));
      if (dot(normal,sub(p,center))<0) normal=mul(normal,-1);
      vertices.push([W*.53+p[0]*scale,H*.5-p[1]*scale,p[2],...normal]);
    }
  }
  function triangle(a,b,c) {
    const minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), maxX=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0])));
    const minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), maxY=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    if (Math.abs(den)<.00001) return;
    for (let y=minY;y<=maxY;y++) for (let x=minX;x<=maxX;x++) {
      const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den;
      const v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;
      const w=1-u-v;
      if (u<0 || v<0 || w<0) continue;
      const z=u*a[2]+v*b[2]+w*c[2], index=y*W+x;
      if (z<depth[index]) continue;
      depth[index]=z;
      let nx=u*a[3]+v*b[3]+w*c[3], ny=u*a[4]+v*b[4]+w*c[4], nz=u*a[5]+v*b[5]+w*c[5];
      const length=Math.hypot(nx,ny,nz); nx/=length; ny/=length; nz/=length;
      const rx=2*nz*nx, ry=2*nz*ny, rz=2*nz*nz-1;
      let light=24+27*Math.max(0,nz)+18*smooth(-.7,.8,ry);
      light+=175*softStrip(ry,.51,.18,.10)*softStrip(rx,0,1.15,.2);
      light+=117*softStrip(ry,-.65,.095,.065);
      light+=105*softStrip(rx,-.76,.14,.085)*smooth(-.7,.1,rz);
      light+=50*Math.pow(1-Math.abs(nz),3);
      const value=Math.max(0,Math.min(248,light)), k=index*4;
      pixels[k]=value; pixels[k+1]=Math.min(255,value+2); pixels[k+2]=Math.min(255,value+5); pixels[k+3]=255;
    }
  }
  const at=(i,j)=>vertices[(i%N)*M+(j%M)];
  for (let i=0;i<N;i++) for (let j=0;j<M;j++) {
    const a=at(i,j), b=at(i+1,j), c=at(i+1,j+1), d=at(i,j+1);
    triangle(a,b,c); triangle(a,c,d);
  }
  const layer=document.createElement('canvas'); layer.width=W; layer.height=H;
  layer.getContext('2d').putImageData(image,0,0);
  ctx.drawImage(layer,0,0);
}
export default function Orbital() {
  const ref=useRef(null);
  useEffect(()=>{ if (ref.current) draw(ref.current); },[]);
  return <canvas ref={ref} className="orbital" aria-hidden="true"/>;
}
