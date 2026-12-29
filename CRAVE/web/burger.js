(() => {
const canvas=document.querySelector('#burger'), stage=document.querySelector('#stage'), button=document.querySelector('#explode'), reset=document.querySelector('#reset');
const gl=canvas.getContext('webgl',{alpha:true,antialias:true});
const ctx=gl?null:canvas.getContext('2d'); if(!gl&&!ctx){document.querySelector('#fallback').hidden=false;return}
const vsrc=`
attribute vec3 aPos; attribute vec3 aNorm;
uniform float uAngle,uScale,uAspect,uPitch,uOffset; varying vec3 vP,vN,vV;
void main(){
 vec3 p=aPos+vec3(0.,uOffset,0.);float c=cos(uAngle),s=sin(uAngle),cx=cos(uPitch),sx=sin(uPitch);
 p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);
 vec3 n=vec3(c*aNorm.x+s*aNorm.z,aNorm.y,-s*aNorm.x+c*aNorm.z);
 n=vec3(n.x,cx*n.y-sx*n.z,sx*n.y+cx*n.z);
 vP=aPos; vN=n;vV=p;
 gl_Position=vec4(p.x*uScale/uAspect,p.y*uScale,-p.z*.15,1.);
}`;
const fsrc=`
precision mediump float;varying vec3 vP,vN,vV;uniform vec3 uColor;uniform float uType;
float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 n=normalize(vN);float a=noise(vP*23.),b=noise(vP*63.),c=noise(vP*7.);vec3 col=uColor;float spec=0.;
if(uType<.5){col*=.77+.39*c+.14*a;col=mix(col,vec3(.25,.065,.012),smoothstep(.72,.96,b)*.21);n=normalize(n+vec3(a-.5,b-.5,c-.5)*.07);spec=.3;}
else if(uType<1.5){col*=.55+.70*a+.30*b;col=mix(col,vec3(.065,.025,.009),smoothstep(.55,.9,c)*.55);n=normalize(n+vec3(a-.5,b-.5,c-.5)*.5);spec=.14;}
else if(uType<2.5){col*=.86+.23*a;spec=.5;}
else if(uType<3.5){col*=.68+.49*a;spec=.34;}
else if(uType<4.5){col*=.83+.27*b;spec=.2;}
else{col*=.48+.85*a+.25*b;col=mix(col,vec3(.28,.075,.015),smoothstep(.7,.95,b)*.44);n=normalize(n+vec3(a-.5,b-.5,c-.5)*.55);spec=.12;}
vec3 L=normalize(vec3(-.6,.85,.9)), R=normalize(vec3(.9,.25,-.6));float d=max(dot(n,L),0.),rim=pow(1.-max(dot(n,vec3(0,0,1)),0.),3.);float shine=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),32.);
vec3 light=vec3(.41,.33,.29)+d*vec3(.92,.82,.68)+max(dot(n,R),0.)*vec3(.32,.12,.055);
vec3 outc=col*light+shine*spec*vec3(1.,.86,.68)+rim*.055*vec3(1.,.35,.07);
gl_FragColor=vec4(outc,1.);
}`;
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let pr;if(gl)try{pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vsrc));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr)}catch(e){document.querySelector('#fallback').hidden=false;console.error(e);return}
const loc={};if(gl){['aPos','aNorm'].forEach(k=>loc[k]=gl.getAttribLocation(pr,k));['uAngle','uScale','uAspect','uPitch','uOffset','uColor','uType'].forEach(k=>loc[k]=gl.getUniformLocation(pr,k));
gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);}
let rndSeed=827;function rand(){rndSeed=(rndSeed*1664525+1013904223)>>>0;return rndSeed/4294967296}
const meshes=[];
function mesh(data,color,type,layer,variant='both'){let buf=null;if(gl){buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW)}meshes.push({buf,data:gl?null:new Float32Array(data),count:data.length/6,color,type,layer,variant})}
const pi=Math.PI;
function rings(profile, options={}) {
 const n=gl?(options.n||120):Math.min(options.n||44,44), m=profile.length, vertices=[], output=[], wave=options.wave||0, square=options.square||0, yShift=options.y||0, xShift=options.x||0,zShift=options.z||0, stretch=options.stretch||[1,1,1], tilt=options.tilt||0;
 for(let i=0;i<m;i++){let [rr,y]=profile[i], prv=profile[Math.max(0,i-1)],nxt=profile[Math.min(m-1,i+1)],dr=nxt[0]-prv[0],dy=nxt[1]-prv[1];let len=Math.hypot(dr,dy)||1;
 for(let j=0;j<=n;j++){let t=j/n*2*pi,cs=Math.cos(t),sn=Math.sin(t);
 let irregular=(Math.sin(t*7+1.1)*.38+Math.sin(t*13-1)*.22+Math.sin(t*23+i*.43)*.18+Math.sin(t*37+i*.83)*.12);
 let r=rr*(1+wave*irregular),sp=square?Math.pow(Math.pow(Math.abs(cs),4)+Math.pow(Math.abs(sn),4),-.25):1;
 r*=1+(sp-1)*square;let yy=y+wave*rr*.19*Math.sin(t*11+.4*i);
 let x=r*cs*stretch[0],h=yy*stretch[1],z=r*sn*stretch[2];let nx=dy/len*cs,ny=-dr/len,nz=dy/len*sn;
 vertices.push([x*Math.cos(tilt)-z*Math.sin(tilt)+xShift,h+yShift,x*Math.sin(tilt)+z*Math.cos(tilt)+zShift,nx,ny,nz]);}}
 for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){let a=i*(n+1)+j,b=a+n+1;output.push(...vertices[a],...vertices[b],...vertices[a+1],...vertices[a+1],...vertices[b],...vertices[b+1])}return output;
}
function ellipse(rx,ry,rz,y,x=0,z=0,tilt=0){let p=[];for(let k=0,steps=gl?12:5;k<=steps;k++){let a=-pi/2+k*pi/steps;p.push([Math.max(.0001,Math.cos(a)),Math.sin(a)])}return rings(p,{stretch:[rx,ry,rz],x,y,z,tilt,n:gl?18:8})}
const bun=[.91,.48,.165], toast=[.8,.37,.105], meat=[.38,.17,.075], cheese=[1,.64,.075], sauce=[.88,.30,.12], pickle=[.46,.57,.14], chicken=[.87,.48,.15];
mesh(rings([[.001,-1.18],[.9,-1.18],[1.29,-1.15],[1.46,-1.08],[1.57,-.95],[1.58,-.84],[1.54,-.75],[1.41,-.69],[.001,-.68]],{wave:.018}),toast,0,0);
mesh(rings([[.001,-.69],[1.35,-.69],[1.49,-.66],[1.51,-.61],[1.45,-.58],[.001,-.58]],{wave:.09}),sauce,3,1);
mesh(rings([[.001,-.57],[1.32,-.57],[1.56,-.52],[1.65,-.45],[1.61,-.31],[1.67,-.22],[1.48,-.16],[.001,-.16]],{wave:.11}),meat,1,2,'beef');
mesh(rings([[.001,-.17],[1.40,-.17],[1.54,-.13],[1.52,-.07],[1.43,-.045],[.001,-.045]],{square:1,wave:.045}),cheese,2,3,'beef');
mesh(rings([[.001,-.04],[1.34,-.04],[1.59,.01],[1.67,.085],[1.60,.22],[1.64,.29],[1.48,.34],[.001,.34]],{wave:.12}),meat,1,4,'beef');
mesh(rings([[.001,.32],[1.42,.32],[1.52,.35],[1.48,.41],[1.41,.45],[.001,.45]],{square:1,wave:.035}),cheese,2,5,'beef');
mesh(rings([[.001,-.57],[1.34,-.57],[1.55,-.45],[1.67,-.25],[1.55,-.06],[1.64,.14],[1.38,.27],[1.52,.34],[.001,.34]],{wave:.22}),chicken,5,3,'chicken');
for(let j=0;j<5;j++){let t=j*2*pi/5+.5;mesh(rings([[.001,.35],[.4,.35],[.44,.37],[.43,.42],[.001,.44]],{x:Math.cos(t)*.93,z:Math.sin(t)*.93,wave:.06,n:48}),pickle,3,5,'chicken')}
mesh(rings([[.001,.45],[1.31,.45],[1.46,.47],[1.51,.52],[1.43,.55],[.001,.55]],{wave:.12}),sauce,3,6);
const crown=[[.001,.56],[1.22,.56],[1.47,.60],[1.57,.69],[1.60,.82],[1.56,1.03],[1.44,1.25],[1.27,1.44],[1.02,1.60],[.74,1.69],[.43,1.75],[.001,1.77]];
mesh(rings(crown,{wave:.012}),bun,0,7);
let seeds=[];for(let j=0;j<(gl?75:45);j++){let t=rand()*pi*2,r=Math.sqrt(rand())*1.42;let y=1.77;for(let k=7;k<crown.length-1;k++){let [r1,y1]=crown[k],[r2,y2]=crown[k+1];if(r<=r1&&r>=r2){y=y1+(y2-y1)*(r1-r)/(r1-r2);break}}if(r>1.27)y=1.44-(r-1.27)*1.1;
seeds.push(...ellipse(.074+rand()*.035,.019,.033,y+.022,Math.cos(t)*r,Math.sin(t)*r,rand()*pi));}
mesh(seeds,[1,.85,.52],4,7);
let angle=.18,pitch=.27,scale=.50,disp=0,exploded=false,variant='beef',drag=false,lastX=0,lastY=0,lastTime=0,auto=true;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function resize(){const d=Math.min(window.devicePixelRatio||1,2);let w=Math.max(1,Math.round(canvas.clientWidth*d)),h=Math.max(1,Math.round(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;if(gl)gl.viewport(0,0,w,h)}}
function software(){
 const w=canvas.width,h=canvas.height,k=h*scale/2,c=Math.cos(angle),s=Math.sin(angle),cp=Math.cos(pitch),sp=Math.sin(pitch),faces=[];
 ctx.clearRect(0,0,w,h);
 for(const o of meshes){if(o.variant!=='both'&&o.variant!==variant)continue;
 let data=o.data, off=(o.layer-3.5)*.65*disp-.27;
 for(let i=0;i<data.length;i+=18){
 let x=0,y=0,z=0,poly=[],nx=0,ny=0,nz=0;
 for(let j=0;j<18;j+=6){let a=data[i+j],b=data[i+j+1]+off,d=data[i+j+2];let ax=c*a+s*d,az=-s*a+c*d,ay=cp*b-sp*az,zz=sp*b+cp*az;
 poly.push(w/2+ax*k,h/2-ay*k);z+=zz;
 let q=data[i+j+3],r=data[i+j+4],u=data[i+j+5];nx+=c*q+s*u;let nz0=-s*q+c*u;ny+=cp*r-sp*nz0;nz+=sp*r+cp*nz0;}
 if(nz<-.12)continue;
 let light=Math.max(0,(-.41*nx+.62*ny+.65*nz)/3),rim=Math.max(0,(.7*nx+.2*ny-.6*nz)/3),tex=(Math.sin(i*17.183+o.layer*7.2)*.5+.5),rough=o.type===1||o.type===5?.32:.09;
 let factor=.43+light*.89+rim*.18+(tex-.5)*rough;
 let colors=o.color.map((v,j)=>Math.min(255,Math.round(v*factor*255*(j===0?1.07:j===1?1:.92))));
 faces.push({poly,z:z/3,col:'rgb('+colors.join(',')+')'});
 }}
 faces.sort((a,b)=>a.z-b.z);
 for(const f of faces){const p=f.poly;ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(p[2],p[3]);ctx.lineTo(p[4],p[5]);ctx.closePath();ctx.fillStyle=f.col;ctx.strokeStyle=f.col;ctx.lineWidth=.65;ctx.fill();ctx.stroke();}
 }
 function loop(t){resize();const dt=Math.min(32,t-lastTime||16);lastTime=t;if(!drag&&auto&&!reduced)angle+=dt*.00024;disp+=(Number(exploded)-disp)*(reduced?1:.09);scale=(.50-.26*disp)*Math.min(1,canvas.width/canvas.height*1.17);if(gl){gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1f(loc.uAngle,angle);gl.uniform1f(loc.uPitch,pitch);gl.uniform1f(loc.uAspect,canvas.width/canvas.height);gl.uniform1f(loc.uScale,scale);
for(const o of meshes){if(o.variant!=='both'&&o.variant!==variant)continue;gl.bindBuffer(gl.ARRAY_BUFFER,o.buf);gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(loc.aPos);gl.vertexAttribPointer(loc.aNorm,3,gl.FLOAT,false,24,12);gl.enableVertexAttribArray(loc.aNorm);gl.uniform1f(loc.uOffset,(o.layer-3.5)*.65*disp-.27);gl.uniform3fv(loc.uColor,o.color);gl.uniform1f(loc.uType,o.type);gl.drawArrays(gl.TRIANGLES,0,o.count)}}else software();
requestAnimationFrame(loop)}requestAnimationFrame(loop);
canvas.addEventListener('pointerdown',e=>{drag=true;auto=false;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;angle+=(e.clientX-lastX)*.013;pitch=Math.max(-.3,Math.min(.65,pitch+(e.clientY-lastY)*.006));lastX=e.clientX;lastY=e.clientY});['pointerup','pointercancel','lostpointercapture'].forEach(k=>canvas.addEventListener(k,()=>drag=false));
canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();auto=false;if(e.key==='ArrowLeft')angle-=.2;if(e.key==='ArrowRight')angle+=.2;if(e.key==='ArrowUp')pitch=Math.min(.65,pitch+.1);if(e.key==='ArrowDown')pitch=Math.max(-.3,pitch-.1)}});
button.addEventListener('click',()=>{exploded=!exploded;button.setAttribute('aria-pressed',String(exploded));button.innerHTML=exploded?'Rebuild burger <span>−</span>':'Separate layers <span>＋</span>';stage.classList.toggle('is-exploded',exploded);});
reset.addEventListener('click',()=>{angle=.18;pitch=.27;auto=true;if(exploded)button.click()});
document.querySelectorAll('.select-model').forEach(b=>b.addEventListener('click',()=>{let card=b.closest('.menu-card'),id=Number(card.dataset.model);variant=id===1?'chicken':'beef';document.querySelectorAll('.menu-card').forEach(c=>c.classList.toggle('chosen',c===card));document.querySelector('#modelName').textContent=id===1?'THE HEAT SEEKER':'THE DOUBLE STACK';document.querySelector('.sticker b').textContent=id===1?'HEAT':'STACK';document.querySelector('.sticker span').textContent=id===1?'CRISPY':'DOUBLE';document.querySelector('#layerLabels').innerHTML=id===1?'<span>Brioche crown</span><span>Pickles & sauce</span><span>Crispy chicken</span><span>Fiery sauce</span><span>Toasted base</span>':'<span>Brioche crown</span><span>Sauce</span><span>Cheddar</span><span>Patty</span><span>Cheddar</span><span>Patty</span><span>Sauce</span><span>Toasted base</span>';if(exploded)button.click();angle=.18;auto=true;document.querySelector('#stack').scrollIntoView({behavior:reduced?'auto':'smooth'});}));
})();
