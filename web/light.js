export const vs=`precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
in vec3 position,normal;
in vec2 uv,stock;
out vec3 P,N;
out vec2 U,M;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=mat3(modelMatrix)*normal; U=uv;M=stock;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
export const depth=`precision highp float;
out vec4 color;
void main(){color=vec4(1.);}`
export const fs=`precision highp float;
in vec3 P,N;
in vec2 U,M;
uniform vec3 eye;
uniform float focus,openLid;
uniform mat4 toBox;
uniform highp sampler2D reflected;
uniform vec2 resolution;
uniform mat4 lightPV;
uniform highp sampler2D occlusion,t0,t1,t2,t3,t4,t5,t6,t7,t8,t9;
out vec4 color;
const vec3 L=vec3(-.570,.707,.417);
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float shadow(vec3 n,float radius){
 vec3 p=(lightPV*vec4(P+.029*n,1.)).xyz*.5+.5;
 if(max(abs(p.x-.5),abs(p.y-.5))>.49)return 1.;
 float phase=hash(gl_FragCoord.xy)*6.283;
 vec2 u=vec2(cos(phase),sin(phase));
 const mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
 float delta=0.,sum=0.;
 for(int i=0;i<8;i++){
   float d=p.z-texture(occlusion,p.xy+u*radius*.69).x;
   delta+=max(d,0.);
   sum+=step(.0005,d);u=rot*u;
 }
 float r=radius>.04?min(.06,.003+.004*length(max(abs(P.xz)-vec2(4.,3.),vec2(0.)))):clamp(delta/max(sum,1.)*.36,.0012,radius);
 float shade=0.;
 for(int i=0;i<24;i++){
 float d=texture(occlusion,p.xy+u*(r*sqrt((float(i)+.5)/24.))).x;
 shade+=smoothstep(.00014,.00056,p.z-d);u=rot*u;
 }
 return 1.-shade/24.*(1.-smoothstep(.40,.49,max(abs(p.x-.5),abs(p.y-.5))));
}
vec3 ink(int i,vec2 uv){
 if(i==0)return texture(t0,uv).rgb;
 if(i==1)return texture(t1,uv).rgb;
 if(i==2)return texture(t2,uv).rgb;
 if(i==3)return texture(t3,uv).rgb;
 if(i==4)return texture(t4,uv).rgb;
 if(i==5){
  vec3 card=texture(t5,uv).rgb;
  float holes=(1.-smoothstep(.023,.07,min(uv.y,1.-uv.y)))*(1.-smoothstep(.67,.78,fract(uv.x*57.)));
  return mix(card,vec3(.106,.04,.012),holes*.86);
 }
 if(i==6)return texture(t6,uv).rgb;
 if(i==7)return texture(t7,uv*vec2(1.22,2.8)).rgb;
 if(i==8)return texture(t8,uv).rgb;
 if(i==14){
   vec3 pulp=texture(t7,uv*vec2(1.42,.55)).rgb*vec3(.91,.84,.77);
   float fray=hash(floor(uv*vec2(680.,58.)));
   float rim=1.-smoothstep(.015,.09,min(uv.y,1.-uv.y)-.026*fray);
   return mix(pulp,vec3(.61,.152,.078),rim*.86+.06*fray);
 }
 if(i==9)return vec3(.81,.685,.505);
 if(i==10)return vec3(.039,.105,.19);
 if(i==11){
   vec3 navy=vec3(.033,.078,.129);
   vec3 stock=texture(t7,uv*vec2(1.2,.7)).rgb;
   float fringe=hash(vec2(floor(uv.x*400.),floor(uv.y*82.)));
   float torn=smoothstep(.004,.06,uv.y-.056*fringe)*(1.-smoothstep(.459,.56,uv.y+.05*fringe));
   vec3 inkUnder=texture(t6,vec2(uv.x,clamp(uv.y*1.91,.03,.97))).rgb;
   return mix(navy,mix(inkUnder,stock,clamp(.24+.39*fringe+.24*smoothstep(.07,.24,abs(.25-uv.y)),0.,1.)),torn);
 }
 return vec3(.12,.047,.018);
}
float foil(vec3 c){return smoothstep(.095,.39,c.r-c.b)*smoothstep(.32,.63,c.g);}
float panel(vec3 r,vec3 d,float width,float height){
 d=normalize(d);vec3 side=normalize(cross(d,vec3(0,1,0))),top=cross(side,d);
 vec2 u=vec2(dot(r,side),dot(r,top))/vec2(width,height);
 return smoothstep(.35,.96,dot(r,d))*(1.-smoothstep(.56,1.28,length(u)));
}
void main(){
 int i=int(M.x+.5);
 vec3 v=normalize(eye-P);
 vec3 q=(toBox*vec4(P,1.)).xyz;
 if(i==13){
   vec2 st=gl_FragCoord.xy/resolution;
   vec3 delta=abs(q-vec3(0,7.325,0))-vec3(5.2,7.325,4.30);
   float sd=length(max(delta,vec3(0)));
   float oc=.65*exp(-sd*7.3)+.33*exp(-sd*1.26)+.17*exp(-sd*.31);
   float sh=1.-shadow(vec3(0,1,0),.069);
   float mask=(1.-smoothstep(10.,21.,abs(P.x)))*(1.-smoothstep(10.,22.,abs(P.z)));
   float height=1.-smoothstep(.0,1.,focus);
   float fade=mask*height;
   if(fade<.0001){color=vec4(0.);return;}
   vec2 grain=P.xz*vec2(.021,.027)+.47;
   vec3 wood=texture(t9,grain).rgb;
   float fiber=wood.r-.33;
   vec3 light=vec3(.74,.71,.68)+vec3(.48,.32,.14)*smoothstep(-.24,.99,-P.x/15.)+
     vec3(.15,.34,.72)*smoothstep(-.26,.95,P.x/14.);
   vec3 walnut=wood*light;
   float polish=clamp(3.4+7.*fiber+.255*sd,1.,6.);
   vec4 reflection=textureLod(reflected,st+vec2(.004,.024)*fiber,polish);
   float blend=exp(-sd*.115)*.47;
   vec3 lit=walnut*(1.-reflection.a*blend)+reflection.rgb*blend*.91;
   vec3 desk=lit*(1.-sh*.61)*(1.-sat(oc));
   float coverage=sat(.65+sh*.33+oc*.52+reflection.a*.17);
   color=vec4(desk,fade*coverage);return;
 }
 vec3 n=normalize(N);
 if(dot(n,v)<0.)n=-n;
 vec3 albedo=ink(i,U);
 float gold=foil(albedo)*(i==7||i>=9?0.:1.);
 // Separate the product photograph from the foil and embossed areas of the print.
 float photo=0.;
 if(i==0)photo=smoothstep(.183,.207,U.y)*smoothstep(.035,.068,min(min(U.x,1.-U.x),1.-U.y));
 if(i==3)photo=1.-smoothstep(249.,263.,length((U-vec2(.5,1.-877./1572.))*vec2(912.,1572.)));
 if(i==1)photo=1.-smoothstep(130.,136.,length((U-vec2(306./912.,1.-568./1572.))*vec2(912.,1572.)));
 gold*=1.-photo;
 float varnish=(i==7||i==9||i==11||i==14)?0.:1.;
 vec2 uv=U*vec2(1210.,1490.);
 vec2 grain=vec2(hash(floor(uv)),hash(floor(uv*1.65)))-.5;
 vec3 T=normalize(abs(n.y)<.999?cross(vec3(0,1,0),n):vec3(1,0,0)),B=cross(n,T);
 vec2 edge=U*(1.-U);
 float roll=(exp(-edge.x*130.)+exp(-edge.y*148.))*.06;
 vec2 bump=grain*(.032+gold*.091)+vec2(sin(U.y*13.+U.x*21.),sin(U.x*13.1))*.006;
 if(i<=6||i==8){
 vec2 shift=vec2(.00089,0.);
 vec2 emboss=vec2(foil(ink(i,U-shift))-foil(ink(i,U+shift)),foil(ink(i,U-shift.yx))-foil(ink(i,U+shift.yx)));
 bump+=.106*(1.-photo)*emboss+roll*sign(U-.5);
 }
 vec3 g=normalize(n+T*bump.x+B*bump.y),r=reflect(-v,g);
 float vis=shadow(n,.023);
 float f=pow(1.-sat(dot(g,v)),4.);
 vec3 warm=vec3(1.,.814,.56),blue=vec3(.54,.76,1.);
 float ndl=max(0.,dot(g,L));
 vec3 light=vec3(.24,.26,.285)+warm*(.124+.96*ndl*vis)+blue*.51*sat(dot(g,normalize(vec3(1.,.55,.14))))+
 vec3(.18,.11,.089)*max(0.,-g.y)+vec3(.11,.132,.159)*max(g.y,0.);
 float lin=panel(r,vec3(-.79,.40,.94),.47,.64);
 float win=panel(r,vec3(.94,.34,.73),.34,.85);
 float over=panel(r,vec3(.15,.82,-.9),1.1,.41);
 vec3 env=warm*lin*vis+blue*win*.85+blue*over*.63;
 vec3 specular=env*(.023+f*.2)+f*(.065+vis*.22)*vec3(1.,.87,.69);
 vec3 metal=albedo*albedo*(light*.54+vec3(.23,.167,.105)+1.56*env+vec3(.46,.38,.24)*pow(sat(r.y+.17),3.));
 metal+=env*vec3(.52,.35,.12)*smoothstep(.25,.95,albedo.r);
 vec3 rgb=mix(albedo*albedo*light+specular*varnish*(1.-.52*photo),metal,gold*.89);
 float ao=mix(.43,1.,smoothstep(.0,1.15,P.y));
 if(i==7&&max(abs(q.x)/5.2,abs(q.z)/4.3)<1.003&&q.y<14.65){
   float wall=max(5.2-abs(q.x),4.3-abs(q.z));
   ao*=mix(.085,.8,smoothstep(.0,15.,q.y))*(.51+.49*openLid);
   ao*=1.-.44*exp(-abs(wall)*1.43);
 }
 if(i==0||i==1||i==3||i==2)ao*=1.-.16*exp(-min(edge.x,edge.y)*130.);
 if(i==11){
 ao*=.81+.14*sin(U.y*3.14);
 rgb*=.92+.15*hash(floor(U*vec2(420.,48.)));
 }
 if(i==7&&q.y>14.6){
   float fade=1.-.24*exp(-min(edge.x,edge.y)*43.);
   ao*=fade*(.69+.24*U.y);
 }
 rgb*=ao*M.y*(1.+grain.x*.05+grain.y*.036);
 rgb=sqrt(max(rgb,vec3(0.)));
 rgb=rgb-.47*max(rgb-.84,vec3(0.));
 color=vec4(rgb,1.);
}`

