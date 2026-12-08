import { useEffect, useRef } from "react";

const frag = `
precision highp float;
uniform vec2 r; uniform float t; uniform float light;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float n(float x){float i=floor(x),f=fract(x);return mix(h(vec2(i,0.)),h(vec2(i+1.,0.)),f*f*(3.-2.*f));}
vec2 pt(vec2 c){vec2 o=h2(c);return c+.5+.38*sin(t*.35+6.2831*o);}
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float k=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*k);}
void main(){
 vec2 uv=gl_FragCoord.xy/r; vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec3 green=vec3(.2,.9,.5), cyan=vec3(.2,.85,.95), deep=vec3(.015,.035,.05);
 vec3 col=deep+vec3(0.,.04,.04)*(1.-uv.y);
 // neural network layer
 vec2 q=p*5.+vec2(t*.05,0.);
 vec2 c=floor(q);
 float net=0.,nodes=0.,pulse=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 ca=c+vec2(i,j); vec2 a=pt(ca);
  nodes+=.006/pow(length(q-a),1.6)*(.6+.4*sin(t*2.+h(ca)*20.));
  for(int k=0;k<2;k++){
   vec2 cb=ca+(k==0?vec2(1,0):vec2(0,1)); vec2 b=pt(cb);
   float d=seg(q,a,b);
   float w=step(.45,h(ca+cb*1.7));
   net+=w*.008/(d+.01);
   float s=fract(t*.4+h(ca*3.1+cb));
   pulse+=w*.02/(length(q-mix(a,b,s))+.02)*.4;
  }
 }
 float fadeNet=smoothstep(-.1,.5,uv.y);
 col+=cyan*net*.18*fadeNet+green*nodes*fadeNet+mix(green,cyan,.5)*pulse*.35*fadeNet;
 // finance layer: market line + candles
 float x=p.x*3.+t*.25;
 float price=.35*n(x*.8)+.18*n(x*2.3)+.07*n(x*6.)-.42;
 float d=abs(p.y-price);
 col+=green*.004/(d+.002);
 col+=green*.12*smoothstep(0.,-.35,p.y-price)*step(p.y,price)*smoothstep(-.5,-.15,p.y);
 float cx=fract(x*4.); float ci=floor(x*4.);
 float body=.015+.03*h(vec2(ci,1.)); float cy=.35*n(ci/4.*.8)+.18*n(ci/4.*2.3)-.42;
 float candle=step(abs(cx-.5),.12)*step(abs(p.y-cy),body);
 float up=step(.5,h(vec2(ci,2.)));
 col+=mix(cyan,green,up)*candle*.18*smoothstep(-.6,-.2,p.y);
 // horizon grid
 vec2 g=vec2(p.x/(1.1-uv.y), 1./(1.1-uv.y)+t*.12);
 vec2 gl=abs(fract(g*5.)-.5);
 col+=cyan*smoothstep(.47,.5,max(gl.x,gl.y))*smoothstep(.45,0.,uv.y)*.15;
 col*=smoothstep(1.4,.3,length(p*vec2(.7,1.1)));
 if(light>.5){col=mix(vec3(.97,.99,.98),col*1.3,clamp(length(col-deep)*1.2,0.,.7));}
 gl_FragColor=vec4(col,1.);
}`;

export function ShaderBackground({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const gl = c.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) return;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r"), uT = gl.getUniformLocation(prog, "t"), uL = gl.getUniformLocation(prog, "light");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0; const start = performance.now();
    const resize = () => {
      const d = Math.min(window.devicePixelRatio, 1.5);
      c.width = c.clientWidth * d; c.height = c.clientHeight * d; gl.viewport(0, 0, c.width, c.height);
    };
    resize(); window.addEventListener("resize", resize);
    const draw = () => {
      gl.uniform2f(uR, c.width, c.height);
      gl.uniform1f(uT, reduce ? 20 : (performance.now() - start) / 1000);
      gl.uniform1f(uL, document.documentElement.classList.contains("dark") ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className={`h-full w-full ${className}`} />;
}
