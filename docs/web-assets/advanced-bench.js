import { color, tableOffsets, youngIntensity, youngPaths } from './optics.js';

export const benchDefinitions = {
  young: [
    ['wavelength','wavelength','x'], ['sourceOffset','sourceOffset','y'],
    ['separation','separation','y'], ['slitWidth','slitWidth','x'],
    ['distance','distance','x'], ['read','move','y'], ['slabThickness','slabThickness','x'],
  ],
  spectro: [
    ['incidence','incidence','y'], ['aperture','aperture','x'], ['focus','focus','x'],
    ['pitch','pitch','y'], ['roll','roll','x'], ['read','telescope','angle'], ['fine','fine','x'],
  ],
};

export const equationTeX = {
  young: [
    String.raw`I(x)=I_0\operatorname{sinc}^2\!\left(\frac{\pi a\sin\theta}{\lambda_0/n}\right)\frac{1+V\cos(2\pi\Delta\ell/\lambda_0+\phi)}{2}`,
    String.raw`r_{1,2}=\sqrt{L^2+(x\mp d/2)^2},\qquad
      \Delta\ell=n(r_2-r_1-d\sin\alpha)\,\pm\,(n_s-n)t`,
    String.raw`\theta=\tan^{-1}(x/L),\qquad \Delta x\simeq\frac{\lambda_0 L}{nd}`,
  ],
  spectro: [
    String.raw`\sin\theta_m=\sin\theta_i+\frac{m\lambda}{d},\qquad d=\frac{1}{\rho}`,
    String.raw`\left|\frac{d\theta_m}{d\lambda}\right|=\frac{|m|}{d\cos\theta_m},\qquad \mathcal R=|m|N`,
    String.raw`n(\lambda)=A+\frac{B}{\lambda^2},\qquad n\sin r_1=\sin i,\qquad
      \sin e=n\sin(A_p-r_1),\qquad \delta=i+e-A_p`,
  ],
};

const laser = wave => `rgb(${color(wave).join(',')})`;
const line = (x1,y1,x2,y2,style) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${style}"/>`;
const tag = (x,y,label,style='bench-label') => `<text x="${x}" y="${y}" class="${style}" text-anchor="middle">${label}</text>`;
const polar = (radius,angle) => [radius*Math.cos(angle*Math.PI/180),-radius*Math.sin(angle*Math.PI/180)];

export function youngBench(p,t,motion) {
  const mid=205, barrier=300, s0=181, far=598+(p.distance-.25)*28;
  const gap=44+p.separation*145, opening=6+p.slitWidth*74;
  const upper=mid-gap/2, lower=mid+gap/2, target=mid-p.read*7.1;
  const sourceY=mid+22*p.sourceOffset;
  const slabY=p.slabArm==='upper'?upper:lower;
  const slabX=barrier+34, slabW=10+.8*p.slabThickness;
  const beamColor=laser(p.wavelength);
  const plateSegments=[[55,upper-opening/2],[upper+opening/2,lower-opening/2],[lower+opening/2,354]];
  const wavefronts=(x,y,limit,count,kind)=>{
    const arcs=[];
    for(let i=0;i<count;i++){
      const radius= Math.max(1, (limit/count*(i+.45)+motion) % limit);
      arcs.push(`<path d="M ${x+radius*.46} ${y-radius*.89} A ${radius} ${radius} 0 0 1 ${x+radius*.46} ${y+radius*.89}"
        fill="none" stroke="${beamColor}" opacity="${(.58*(1-radius/limit)+.12)*(kind && p.coherence<.2?.7:1)}" stroke-width="1.35"/>`);
    }
    return arcs.join('');
  };
  const pixels=Array.from({length:134},(_,i)=>{
    const x=(i/133-.5)*39;
    return `<rect x="${far-3}" y="${mid-x*7.1-1.05}" width="8" height="2.04" rx="1" fill="${beamColor}" opacity="${.1+.9*youngIntensity(x,p)}"/>`;
  }).join('');
  const face=p.preBarrier==='on'?`
    <rect x="${s0-5}" y="69" width="10" height="125" rx="3" class="bench-metal"/>
    <rect x="${s0-5}" y="216" width="10" height="130" rx="3" class="bench-metal"/>
    ${tag(s0,51,'S₀')}${wavefronts(s0,mid,116,5,false)}
  `:'';
  return {
    size: [760,408],
    points: { wavelength:[92,158],sourceOffset:[112,251],separation:[260,mid],slitWidth:[300,upper-19],
      distance:[far-76,376],read:[far,target],slabThickness:p.slab==='on'?[slabX+slabW/2,slabY+26]:null },
    markup:`
      <path d="M 40 205 H 719" class="bench-axis"/>${tag(430,218,t('axis'),'bench-small')}
      <rect x="52" y="${sourceY-21}" width="69" height="42" rx="8" class="bench-metal"/>
      <path d="M61 ${sourceY+11} h48 m-48-20 h48" class="bench-detail"/>
      <circle cx="115" cy="${sourceY}" r="8" fill="${beamColor}"/>
      ${tag(85,135,t('lampPart'))}${tag(88,289,'λ')}
      <path d="M121 ${sourceY} L ${p.preBarrier==='on'?s0:barrier} 205" stroke="${beamColor}" stroke-width="8" opacity=".2"/>
      ${Array.from({length:4},(_,i)=>`<path d="M${128+i*(p.preBarrier==='on'?11:39)} 166 v78" fill="none" stroke="${beamColor}" opacity=".45" stroke-dasharray="4 5"/>`).join('')}
      ${face}
      ${wavefronts(barrier,upper,far-barrier-14,8,true)}${wavefronts(barrier,lower,far-barrier-14,8,true)}
      ${plateSegments.map(([a,b])=>`<rect x="${barrier-7}" y="${a}" width="14" height="${b-a}" rx="3" class="bench-metal"/>`).join('')}
      ${tag(barrier,45,t('slitPart'))}${tag(barrier+22,upper+5,'S₁')}${tag(barrier+22,lower+5,'S₂')}
      ${line(272,upper,272,lower,'bench-dimension')}${line(266,upper,278,upper,'bench-dimension')}${line(266,lower,278,lower,'bench-dimension')}${tag(252,mid-24,'d')}
      ${line(barrier,upper,far,target,'bench-ray')}${line(barrier,lower,far,target,'bench-ray alternate')}
      ${tag((barrier+far)/2, (upper+target)/2-10,'r₁','bench-small')}
      ${tag((barrier+far)/2, (lower+target)/2+20,'r₂','bench-small')}
      ${p.slab==='on'?`<rect x="${slabX}" y="${slabY-17}" width="${slabW}" height="34" rx="4" fill="#1d7990" fill-opacity=".65" stroke="#a0fbff"/>
          ${tag(slabX+slabW/2,slabY-24,'t, nₛ','bench-small')}`:''}
      <rect x="${far-6}" y="57" width="14" height="296" rx="5" class="bench-metal"/>
      ${pixels}${tag(far,45,t('screenPart'))}${tag(far+30,target+5,'P')}
      ${line(barrier+8,369,far,369,'bench-dimension')}${line(barrier+8,361,barrier+8,378,'bench-dimension')}
      ${line(far,361,far,378,'bench-dimension')}${tag((far+barrier)/2,393,'L')}
    `,
  };
}

export const goniometerCenter=[398,217];

export function spectroBench(p,t,lines,angle) {
  const [cx,cy]=goniometerCenter, scale=143;
  const inputAngle=p.optic==='grating'?p.incidence:0;
  const [ax,ay]=polar(1,inputAngle);
  const armScale=Math.min(1,169/Math.max(1,302*Math.abs(ay)));
  const [ex,ey]=polar(194,angle);
  const [fx,fy]=polar(73,angle);
  const [v1x,v1y]=polar(scale,angle);
  const [vLabelX,vLabelY]=polar(scale+18,angle+13);
  const ticks=Array.from({length:72},(_,i)=>{
    const major=i%6===0;
    const [x,y]=polar(scale,5*i),[a,b]=polar(scale-(major?11:6),5*i);
    const [tx,ty]=polar(scale-24,5*i);
    return line(cx+x,cy+y,cx+a,cy+b,major?'bench-tick major':'bench-tick')+
      (major?tag(cx+tx,cy+ty+4,`${5*i}°`,'bench-tick-label'):'');
  }).join('');
  const rays=lines.filter(l=>l.order!==0).map(l=>{
    const [x,y]=polar(131,l.angle);
    return `<path d="M${cx} ${cy}l${x} ${y}" fill="none" stroke="${laser(l.wl)}" opacity="${.22+l.intensity*.67}" stroke-dasharray="5 3" stroke-width="2"/>`;
  }).join('');
  const feet=[46,165,278].map(a=>{
    const [x,y]=polar(157,a);
    return `<circle cx="${cx+x}" cy="${cy+y}" r="12" class="bench-metal"/><path d="M${cx+x-5} ${cy+y}h10m-5-5v10" class="bench-dimension"/>`;
  }).join('');
  return {
    size:[760,438],
    points:{ incidence:[cx-281*ax*armScale,cy+281*ay*armScale-34], aperture:[cx-212*ax*armScale,cy+212*ay*armScale+28], focus:[cx-138*ax*armScale,cy+138*ay*armScale+33],
      pitch:[cx-22,cy-58], roll:[cx+32,cy+46],read:[cx+ex,cy+ey],fine:[cx+fx,cy+fy+31] },
    markup:`
      <circle cx="${cx}" cy="${cy}" r="156" class="bench-chassis"/>${feet}
      <circle cx="${cx}" cy="${cy}" r="${scale}" class="bench-scale"/>${ticks}
      ${tag(cx,38,'0° — 360°','bench-small')}
      <g transform="translate(${cx} ${cy}) rotate(${-inputAngle}) scale(${armScale} 1)">
        <path d="M -329 0 H 146" class="bench-axis"/>
        <rect x="-302" y="-28" width="68" height="56" rx="10" class="bench-metal"/>
        <path d="M-307 -19 h12m-12 8h12m-12 8h12m-12 8h12m-12 8h12m-12 8h12" class="bench-detail"/>
        <circle cx="-257" cy="-4" r="11" fill="${laser(lines[0]?.wl || 589)}"/>
        <rect x="-232" y="-12" width="180" height="24" rx="7" fill="#5b452d" stroke="#c89957"/>
        <rect x="-220" y="-14" width="15" height="28" rx="4" class="bench-metal"/>
        <ellipse cx="-67" cy="0" rx="8" ry="17" fill="#246081" stroke="#a8ddeb"/>
        <path d="M-232 0 H 0" fill="none" stroke="#ffe090" stroke-width="4" opacity=".62"/>
      </g>
      ${rays}<circle cx="${cx}" cy="${cy}" r="41" class="bench-stage"/>
      ${[-140,-20,100].map(a=>{const [x,y]=polar(29,a);return `<circle cx="${cx+x}" cy="${cy+y}" r="3.4" fill="#efbf7c"/>`;}).join('')}
      ${p.optic==='prism'
        ? `<path d="M${cx-16} ${cy-25}v50l42-25z" fill="#28728d" stroke="#a0f4fc" stroke-width="2"/>`
        : `<path d="M${cx} ${cy-27}v54" fill="none" stroke="#a0f4fc" stroke-width="9"/><path d="M${cx} ${cy-24}v48" stroke="#1c5976" stroke-width="5" stroke-dasharray="2 3"/>`
      }
      <g transform="translate(${cx} ${cy}) rotate(${-angle})">
        <rect x="48" y="-15" width="149" height="30" rx="10" class="bench-metal"/>
        <ellipse cx="49" cy="0" rx="7" ry="14" fill="#246081" stroke="#a8ddeb"/>
        <path d="M57 0h131" stroke="#8fcee2" stroke-dasharray="4 4" opacity=".65"/>
        <rect x="177" y="-18" width="25" height="36" rx="6" class="bench-metal"/>
        <circle cx="87" cy="-12" r="5" fill="${p.clamp==='on'?'#f59b71':'#75e0ad'}"/>
      </g>
      ${[[1,'V₁'],[-1,'V₂']].map(([sign,lab])=>
        line(cx+sign*v1x,cy+sign*v1y,cx+sign*vLabelX,cy+sign*vLabelY,'bench-tick')+
        `<circle cx="${cx+sign*vLabelX}" cy="${cy+sign*vLabelY}" r="12" fill="#17445d" stroke="#7cc4e3"/>${tag(cx+sign*vLabelX,cy+sign*vLabelY+4,lab,'bench-tick-label')}`).join('')}
      ${tag(140,408,t('collimator'))}${tag(398,408,t(p.optic))}
      ${tag(635,408,t('telescope'))}
    `,
  };
}

export function opticalReadouts(kind,p,angle) {
  if(kind==='young'){
    const geo=youngPaths(p.read,p);
    return [['r₁',geo.first,'mm'],['r₂',geo.second,'mm'],['Δr',geo.geometric*1000,'µm'],
      ['Δℓ',geo.optical*1000,'µm'],['I/I₀',youngIntensity(p.read,p),'']];
  }
  const {drift,slant}=tableOffsets(angle,p.pitch,p.roll);
  const first=(Math.round(angle*60)+21600)%21600;
  return [['V₁',first,'′'],['V₂',(first+10800)%21600,'′'],['vertical',drift,'°'],['slant',slant,'°']];
}
