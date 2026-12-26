// しじまの殻: 強い敵を包む、張りつめた 5 本の弦。ふつうの攻撃は通りにくく、和音だけが弦を切れる
import * as T from '../../lib/three.min.js';
import { mat } from '../render/engine.js';
import { P, COL } from './fx.js';
import { rand } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
/** 和音で切れる弦の数 (ユニゾン・二重音・三和音) / 殻があるときに通る割合 [和音, それ以外] */
const CUT = [0, 1, 3, 5], SOAK = [0.65, 0.34]; let geo;
export class Shell {
  constructor(f) {
    this.f = f; this.g = f.g; this.k = 0; this.hit = 0; if (!geo) { geo = new T.CylinderGeometry(1, 1, 1, 48, 1, true); geo.translate(0, 0.5, 0); }
    this.u = { uS: { value: new T.Vector4(5, 0, 0, rand(9)) } };
    this.m = new T.Mesh(geo, mat({ u: this.u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, blendEquation: T.AddEquation, blendEquationAlpha: T.AddEquation,
      vs: `in vec3 position; in vec2 uv; uniform vec4 uS; out vec2 vU; out vec3 vN,vP; void main(){ vU=uv; vec3 p=position; float a=uv.x*6.28318; p.xz*=1.+.05*sin(a*3.+uTime*1.4+uS.w)+.10*uS.z*sin(a*9.+uTime*40.); p.y+=.035*sin(a*2.-uTime*1.1+uS.w); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=vec3(position.x,0.,position.z); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fs: `in vec2 vU; in vec3 vN,vP; uniform vec4 uS; void main(){ float y=vU.y*5.-.5,i=floor(y+.5),d=abs(y-i); float px=fwidth(y); float on=step(-.5,i)*step(i,4.5); /* 上の弦から切れていく */ float left=smoothstep(i,i+.02,uS.x-.02); float w=.035+px*.55; float core=smoothstep(w+px,w,d),rim=smoothstep(w*2.6+px,w*1.7,d); float f=dot(normalize(vN),normalize(vec3(uCam.x-vP.x,0.,uCam.z-vP.z))); float back=mix(.34,1.,smoothstep(-.15,.25,f)); float run=pow(.5+.5*sin(vU.x*6.28318-uTime*2.2+i*1.3),14.); vec3 c=mix(vec3(.10,.07,.20),vec3(.94,.90,1.),core); c=mix(c,vec3(1.,.96,.86)*1.7,core*run+uS.z*core); float a=max(core,rim*.7)*on*left*back*uS.y; a*=1.-occC(vP); /* 見せ場では、手前の敵といっしょに消える */ oC=vec4(c*a/max(uExposure,.35)*.8,a); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 958; this.g.eng.scene.add(this.m);
  }
  up(dt) { const f = this.f, u = this.u.uS.value; if (f.dead || f.shell <= 0) { this.k -= dt * 5; if (this.k <= 0) return this.drop(); } else this.k = Math.min(1, this.k + dt * (f.aggro ? 3 : 1)) * (f.born < 1 ? f.born : 1); this.hit = Math.max(0, this.hit - dt * 4); u.x = f.shell > 0 ? f.shell : 5; u.y = this.k * (f.aggro ? 1 : 0.6); u.z = this.hit; const r = f.r * 1.32 + 0.34 + (f.shell > 0 ? 0 : (1 - this.k) * 1.6); this.m.visible = !f.sleep; this.m.position.set(f.pos.x, f.pos.y + f.h * 0.14, f.pos.z); this.m.scale.set(r, f.h * 0.66, r); }
  drop() { this.g.eng.scene.remove(this.m); this.m.material.dispose(); this.f.sho = null; }
}
/** 敵に殻をまとわせる */
export const wrap = (f, n = 5) => { f.shell = f.shM = n; f.sho = new Shell(f); return f; };
/** Foe に混ぜる */
export const SHELL = {
  /** 殻が受け止める。返り値は、通るダメージの割合。o.chord: 和音の強さ (1〜3) / o.sf: 分かれて鳴る和音の、1 回ぶんの割合 */
  soak(o) {
    const g = this.g, c = v(this.pos.x, this.pos.y + this.h * 0.5, this.pos.z); this.sho && (this.sho.hit = 1); if (!o.chord) { if (!o.quiet) g.audio.se('shell', { pos: this.pos, vol: 0.55, gap: 0.09 }); if ((g.shN ??= 0) < 3 && (!g.shT || g.tk - g.shT > 900)) { g.shT = g.tk; g.shN++; g.ui.toastBuff('しじまの殻 — 和音で弦を切ろう', '#e6defa'); } return SOAK[1]; }
    /* 何度に分かれて当たる和音でも、1 つの和音で切れる弦の数は決まっている */ if (this.cutN !== g.score.count) { this.cutN = g.score.count; this.cutS = 0; /* 最初の戦い: 同じ音だけでは切れないことを教え、7 回つづいたら切れるようにする */ if (this.tu && o.chord < 2) { if ((this.tuN = (this.tuN || 0) + 1) > 6) this.tu = 0; else g.ui.toastBuff('同じ音では切れない — ちがう音を混ぜよう', '#e6defa'); } } const cut = this.tu && o.chord < 2 ? 0 : Math.min(CUT[o.chord] * (o.sf ?? 1), CUT[o.chord] - this.cutS); if (cut <= 0) return SOAK[0]; this.cutS += cut; const a = Math.ceil(this.shell); this.shell = Math.max(0, this.shell - cut); if (this.shell < 0.05) this.shell = 0; const b = Math.ceil(this.shell);
    if (b < a) for (let i = b; i < a; i++) { const y = this.pos.y + this.h * (0.2 + i * 0.13), R = this.r * 1.3 + 0.3; for (let j = 0; j < 7; j++) { const q = rand(6.283); g.fx.emit(P.spark, this.pos.x + Math.cos(q) * R, y, this.pos.z + Math.sin(q) * R, Math.cos(q) * rand(3, 7), rand(0, 3), Math.sin(q) * rand(3, 7), [1, 0.96, 0.9], 0.1, 0.45, { drag: 2.5, g: 6 }); } }
    if (this.shell > 0) { g.audio.se('shell', { pos: this.pos, vol: 0.9, rate: 0.8 }); return SOAK[0]; }
    g.audio.se('shell_break', { pos: this.pos }); g.fx.burst(P.shard, c, 22, [0.9, 0.86, 1], { sp: 7, up: 2, size: 0.17, life: 0.9, drag: 1.6, g: 7 }); g.fx.emit(P.ring, c.x, c.y, c.z, 0, 0, 0, COL.phys, 0.5, 0.4, { end: 6 }); g.fx.burst(P.note, c, 9, [1, 0.95, 0.85], { sp: 3.4, up: 2.4, size: 0.34, life: 1.2, drag: 1.4 }); g.ui.toastBuff('殻が割れた！', '#fff1c2'); g.cam.shake(0.4); this.weak = Math.max(this.weak || 0, 4); g.fx.after(0.03, () => { if (this.dead) return; this.set('stun'); this.stunL = 2.6; }); return 1.2;
  },
};
