// Imagen de cine: cielo fotografiado, oclusión ambiental, haces de sol y etalonaje.
const Cine = (() => {
  const T = THREE;
  const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

  let hdr = null;
  function panorama() {
    if (hdr) return hdr;
    const bin = atob(RECURSOS.cielo.split(',')[1]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const d = new T.RGBELoader().parse(bytes.buffer);
    hdr = new T.DataTexture(d.data, d.width, d.height, T.RGBAFormat, d.type);
    hdr.mapping = T.EquirectangularReflectionMapping; hdr.flipY = true;
    hdr.minFilter = hdr.magFilter = T.LinearFilter; hdr.generateMipmaps = false; hdr.needsUpdate = true;
    return hdr;
  }
  function entorno(R) {
    const pm = new T.PMREMGenerator(R), t = pm.fromEquirectangular(panorama()).texture;
    pm.dispose(); return t;
  }

  // cielo que cambia con la hora: sol, nubes, estrellas y la luna sonriente
  function cielo(niebla) {
    const color = () => ({ value: new T.Color() }), vector = () => ({ value: new T.Vector3(0, 1, 0) });
    return new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, niebla: { value: niebla }, cenit: color(), horizonte: color(), luz: color(), abajo: color(), sol: vector(), luna: vector(), noche: { value: 0 }, paraReflejo: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float t, noche, paraReflejo; uniform vec3 niebla, cenit, horizonte, luz, abajo, sol, luna; varying vec3 d;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){
          vec3 v = normalize(d); float y = max(v.y,0.);
          float s = max(dot(v, sol), 0.), arriba = step(-.05, sol.y);
          vec3 c = mix(horizonte, cenit, pow(min(y*1.6,1.), .65));
          c += luz * pow(s, 8.) * .35 * arriba * (1.-noche);
          c += luz * smoothstep(.9993,.9996, s) * 14. * arriba * (1.-paraReflejo*.7);
          vec2 e = vec2(atan(v.z,v.x)*180., asin(v.y)*180.);
          c += vec3(.8,.85,1.) * step(.992, h(floor(e*1.4))) * smoothstep(.55,.15,length(fract(e*1.4)-.5)) * noche * smoothstep(.04,.3,y) * 1.4;
          vec2 p = v.xz/(v.y+.14)*1.3 + t*.008;
          float nu = n(p)*.5+n(p*2.3)*.28+n(p*5.1)*.15+n(p*11.)*.07;
          float masa = smoothstep(.5,.76,nu)*smoothstep(0.,.14,y);
          vec3 nube = mix(horizonte*1.25 + luz*(.18 + pow(s,4.)*.5), cenit*.7 + horizonte*.35, smoothstep(.55,.85,nu));
          c = mix(c, nube*(1.-noche*.55), masa*.85);
          vec3 rx = normalize(cross(luna, vec3(0,1,0))), ry = cross(rx, luna);
          vec2 q = vec2(dot(v,rx), dot(v,ry))/.06;
          float front = step(0., dot(v,luna)), r = length(q);
          c += front*vec3(.45,.4,.2)*exp(-r*.9)*.2*noche;
          if (front>0. && r<1.) {
            vec3 m = vec3(.95,.72,.16)*(.62+.3*n(q*4.)+.22*n(q*11.))*(1.-r*r*.45);
            float ojos = step(length((vec2(abs(q.x),q.y)-vec2(.34,.28))*vec2(1.9,1.)),.2);
            float boca = step(abs(length(q-vec2(0.,.05))-.62),.075)*step(q.y,-.16);
            c = mix(c, mix(m, m*.1, max(ojos,boca)), noche*(1.-masa*.6));
          }
          vec3 bajo = paraReflejo > .5 ? mix(niebla, abajo*.55, smoothstep(0.,-.12,v.y)) : niebla;
          gl_FragColor = vec4(mix(bajo, c, smoothstep(-.012,.1,v.y)),1.);
        }`,
    }));
  }
  // pone el cielo en el momento del día dado
  function pintarCielo(m, a, sol, luna) {
    const u = m.material.uniforms;
    for (const n of ['cenit', 'horizonte', 'luz', 'abajo']) u[n].value.copy(a[n]);
    u.sol.value.copy(sol); u.luna.value.copy(luna); u.noche.value = a.noche;
  }
  // un mapa de reflejos por cada momento clave, sacado del propio cielo
  function entornos(R) {
    const pm = new T.PMREMGenerator(R), esc = new T.Scene(), niebla = new T.Color(), m = cielo(niebla);
    m.scale.setScalar(.05); m.material.uniforms.paraReflejo.value = 1; esc.add(m);
    const lista = Dia.CLAVES.map(c => {
      const a = Dia.calcular(c.h % 24); niebla.copy(a.niebla);
      pintarCielo(m, a, Dia.sol, Dia.luna);
      return { h: c.h, t: pm.fromScene(esc, 0, .1, 100).texture };
    });
    pm.dispose(); m.geometry.dispose(); m.material.dispose();
    return lista;
  }

  // Dibuja el mundo y le suma oclusión de contacto y luz del sol en el aire
  class PaseMundo extends T.Pass {
    constructor(escena, camara) {
      super();
      this.escena = escena; this.camara = camara; this.calidad = 2; this.sol = new T.Vector3(.5, .4, -.7);
      this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
      this.rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
      this.mat = new T.ShaderMaterial({
        defines: { MUESTRAS: 14 },
        uniforms: { color: { value: null }, prof: { value: null }, tam: { value: new T.Vector2() }, proy: { value: new T.Vector2() }, cerca: { value: .08 }, lejos: { value: 1400 }, sol: { value: new T.Vector3() }, fuerza: { value: 1 }, colorSol: { value: new T.Color(1, .55, .22) } },
        vertexShader: VERT,
        fragmentShader: `uniform sampler2D color, prof; uniform vec2 tam, proy; uniform float cerca, lejos, fuerza; uniform vec3 sol, colorSol; varying vec2 vUv;
          float hondo(vec2 uv){ float z = texture2D(prof,uv).x*2.-1.; return 2.*cerca*lejos/(lejos+cerca - z*(lejos-cerca)); }
          vec3 sitio(vec2 uv){ float z = hondo(uv); return vec3((uv*2.-1.)*proy*z, -z); }
          void main(){
            vec3 c = texture2D(color,vUv).rgb;
            vec3 p = sitio(vUv);
            float ruido = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
            if (fuerza > 0. && -p.z < 60.) {
              vec2 px = 1./tam;
              vec3 a = sitio(vUv+vec2(px.x,0.))-p, b = p-sitio(vUv-vec2(px.x,0.));
              vec3 e = sitio(vUv+vec2(0.,px.y))-p, f = p-sitio(vUv-vec2(0.,px.y));
              vec3 n = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(e.z)<abs(f.z)?e:f));
              float radio = .55, oc = 0.;
              vec2 r = radio/(2.*proy*-p.z);
              r = min(r, vec2(.09));
              for (int i=0;i<MUESTRAS;i++){
                float k = (float(i)+ruido)/float(MUESTRAS), g = float(i)*2.39996 + ruido*6.283;
                vec3 q = sitio(vUv + vec2(cos(g),sin(g))*r*k) - p;
                float l = length(q);
                oc += max(0., dot(n,q)/(l+1e-4) - .12) * max(0., 1. - l/radio);
              }
              oc = clamp(oc/float(MUESTRAS)*3.4, 0., .88) * (1.-smoothstep(35.,60.,-p.z));
              c *= 1. - oc*fuerza;
            }
            // haces de sol: cuánto cielo hay entre este punto y el sol
            if (sol.z > 0.) {
              vec2 paso = (sol.xy - vUv)/28.;
              vec2 uv = vUv + paso*ruido; float luz = 0.;
              for (int i=0;i<28;i++){ if (uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) luz += step(700., hondo(uv)) * (1.-float(i)/28.); uv += paso; }
              float cae = 1. - smoothstep(.1,1.1, length((vUv-sol.xy)*vec2(proy.x/proy.y,1.)));
              c += colorSol * luz/14. * cae * sol.z * .14;
            }
            gl_FragColor = vec4(c,1.);
          }`,
      });
      this.quad = new T.FullScreenQuad(this.mat);
    }
    setSize(w, h) { this.rt.setSize(w, h); this.mat.uniforms.tam.value.set(w, h); }
    render(R, salida) {
      const u = this.mat.uniforms, cam = this.camara;
      R.setRenderTarget(this.rt); R.clear(); R.render(this.escena, cam);
      u.color.value = this.rt.texture; u.prof.value = this.rt.depthTexture;
      u.cerca.value = cam.near; u.lejos.value = cam.far;
      const t = Math.tan(cam.fov * Math.PI / 360); u.proy.value.set(t * cam.aspect, t);
      // posición del sol en pantalla
      const v = this.sol.clone().multiplyScalar(500).add(cam.position).applyMatrix4(cam.matrixWorldInverse);
      const delante = v.z < 0; v.applyMatrix4(cam.projectionMatrix);
      const fuera = Math.max(Math.abs(v.x), Math.abs(v.y));
      u.sol.value.set(v.x * .5 + .5, v.y * .5 + .5, delante && this.calidad > 1 ? Math.max(0, 1 - Math.max(0, fuera - 1) * 1.4) : 0);
      u.fuerza.value = this.calidad ? 1 : 0;
      R.setRenderTarget(this.renderToScreen ? null : salida); this.quad.render(R);
    }
  }

  const ETALONAJE = {
    uniforms: { tDiffuse: { value: null }, t: { value: 0 }, dano: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float t, dano; varying vec2 vUv;
      void main(){
        vec2 d = vUv-.5; float r = dot(d,d);
        vec2 o = d*r*(.007+dano*.05);
        vec3 c = vec3(texture2D(tDiffuse,vUv+o).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv-o).b);
        c = pow(max(c, 0.), vec3(1./2.2));
        float l = dot(c,vec3(.3,.59,.11));
        // sombras frías, luces cálidas; el rojo se conserva vivo
        float rojo = clamp((c.r - max(c.g,c.b))*4., 0., 1.);
        c = mix(vec3(l), c, mix(.82, 1.18, rojo) - dano*.55);
        c *= mix(vec3(.96,.99,1.04), vec3(1.09,1.01,.86), smoothstep(.12,.7,l));
        c = c*.965 + vec3(.022,.016,.008); // negros lavados, como película vieja
        c = mix(c, c*c*(3.-2.*c), .34);
        c *= 1. - r*.85;
        float g = fract(sin(dot(vUv*vec2(1920.,1080.)+t*37.,vec2(12.9898,78.233)))*43758.5453)-.5;
        c += g*.065*(1.-l*.7);
        gl_FragColor = vec4(c,1.);
      }`,
  };

  return { panorama, entorno, entornos, cielo, pintarCielo, PaseMundo, ETALONAJE };
})();
