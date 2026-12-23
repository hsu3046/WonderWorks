// Adapted from the supplied docs/thermal-sim-package.zip, src/sim-core.js.
// Two independent ceiling cassettes. Return/supply enthalpy is integrated
// with the conservative fluxes, using the same pre-transport temperature.
/* ============================================================
   실내 열유동 솔버 (브라우저 Worker · Node 공용)
   - 비압축성 Navier–Stokes + Boussinesq 부력, MAC 엇갈림 격자
   - 이류: 반-라그랑주 RK2 역추적 (Stam 1999)
   - 압력 투영: MIC(0) 전처리 켤레기울기법 (Bridson 2015)
   - 난류: Smagorinsky LES, Cs = 0.17, 난류 프란틀 수 0.85
   - 벽 열전달: 실내측 대류 Alamdari & Hammond (1983) 상관식 + 강제대류,
     벽체 전도 ISO 6946 열저항 직렬, 표면온도 반복 갱신
   - 에어컨: 천장 4방향 두 대, 각 흡입 온도에 정격 열량을 추가, 토출은 momentum method (Chen & Moser 1991)
   - 선풍기/서큘레이터: 액추에이터 디스크 (운동량 플럭스 보존)
   - 침기: 환기횟수(ACH) 균일 냉각
   ============================================================ */
(function (root) {
  const RHO = 1.2, CP = 1005, G = 9.81, NU_MOL = 1.5e-5, ALPHA_MOL = 2.2e-5;
  const CS = 0.17, PRT = 0.85;

  function createSim(cfg) {
    const h = cfg.h, W = cfg.W, L = cfg.L, H = cfg.H;
    const nx = Math.round(W / h), ny = Math.round(H / h), nz = Math.round(L / h);
    const hx = W / nx, hy = H / ny, hz = L / nz;           // 거의 같은 값, 보존을 위해 각각 사용
    const hh = (hx + hy + hz) / 3;
    const x0 = -W / 2, z0 = -L / 2;
    const N = nx * ny * nz;
    const Vc = hx * hy * hz;
    const idx = (i, j, k) => i + nx * (j + ny * k);
    const nu = (nx + 1) * ny * nz, nv = nx * (ny + 1) * nz, nw = nx * ny * (nz + 1);
    const ui = (i, j, k) => i + (nx + 1) * (j + ny * k);
    const vi = (i, j, k) => i + nx * (j + (ny + 1) * k);
    const wi = (i, j, k) => i + nx * (j + ny * k);

    let U = new Float32Array(nu), V = new Float32Array(nv), Wv = new Float32Array(nw);
    let U2 = new Float32Array(nu), V2 = new Float32Array(nv), W2 = new Float32Array(nw);
    let T = new Float32Array(N), T2 = new Float32Array(N);
    const P = new Float64Array(N), solid = new Uint8Array(N), nut = new Float32Array(N);
    const src = new Float64Array(N), heatW = new Float64Array(N);   // 질량 생성(1/s), 고정 열원(W)
    const fixU = new Uint8Array(nu), fixV = new Uint8Array(nv), fixW = new Uint8Array(nw);

    const cx = (i) => x0 + (i + 0.5) * hx, cy = (j) => (j + 0.5) * hy, cz = (k) => z0 + (k + 0.5) * hz;
    const toI = (x) => Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / hx)));
    const toJ = (y) => Math.min(ny - 1, Math.max(0, Math.floor(y / hy)));
    const toK = (z) => Math.min(nz - 1, Math.max(0, Math.floor((z - z0) / hz)));
    function cellsInBox(b, fn) {
      for (let k = 0; k < nz; k++) { const z = cz(k); if (z < b.min[2] || z > b.max[2]) continue;
        for (let j = 0; j < ny; j++) { const y = cy(j); if (y < b.min[1] || y > b.max[1]) continue;
          for (let i = 0; i < nx; i++) { const x = cx(i); if (x < b.min[0] || x > b.max[0]) continue; fn(i, j, k); } } }
    }

    /* ---------- 고체 ---------- */
    for (const b of cfg.solids || []) cellsInBox(b, (i, j, k) => { solid[idx(i, j, k)] = 1; });
    const fluid = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && !solid[idx(i, j, k)];

    // 고체 인접 면은 속도 0 고정
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) if (!(fluid(i - 1, j, k) && fluid(i, j, k))) fixU[ui(i, j, k)] = 1;
    for (let k = 0; k < nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) if (!(fluid(i, j - 1, k) && fluid(i, j, k))) fixV[vi(i, j, k)] = 1;
    for (let k = 0; k <= nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!(fluid(i, j, k - 1) && fluid(i, j, k))) fixW[wi(i, j, k)] = 1;

    /* ---------- 압력 행렬 + MIC(0) ---------- */
    const Adiag = new Float64Array(N), Ai = new Float64Array(N), Aj = new Float64Array(N), Ak = new Float64Array(N), prec = new Float64Array(N);
    const fluidList = [];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = idx(i, j, k); if (solid[c]) continue; fluidList.push(c);
      const wx = 1 / (hx * hx), wy = 1 / (hy * hy), wz = 1 / (hz * hz);
      if (fluid(i + 1, j, k)) { Adiag[c] += wx; Adiag[c + 1] += wx; Ai[c] = -wx; }
      if (fluid(i, j + 1, k)) { Adiag[c] += wy; Adiag[c + nx] += wy; Aj[c] = -wy; }
      if (fluid(i, j, k + 1)) { Adiag[c] += wz; Adiag[c + nx * ny] += wz; Ak[c] = -wz; }
    }
    const FL = Int32Array.from(fluidList), nF = FL.length;
    {
      const tau = 0.97, sigma = 0.25, sx = 1, sy = nx, sz = nx * ny;
      for (let n = 0; n < nF; n++) {
        const c = FL[n]; const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        let e = Adiag[c];
        if (i > 0 && !solid[c - sx]) { const a = Ai[c - sx] * prec[c - sx]; e -= a * a + tau * Ai[c - sx] * (Aj[c - sx] + Ak[c - sx]) * prec[c - sx] * prec[c - sx]; }
        if (j > 0 && !solid[c - sy]) { const a = Aj[c - sy] * prec[c - sy]; e -= a * a + tau * Aj[c - sy] * (Ai[c - sy] + Ak[c - sy]) * prec[c - sy] * prec[c - sy]; }
        if (k > 0 && !solid[c - sz]) { const a = Ak[c - sz] * prec[c - sz]; e -= a * a + tau * Ak[c - sz] * (Ai[c - sz] + Aj[c - sz]) * prec[c - sz] * prec[c - sz]; }
        if (e < sigma * Adiag[c]) e = Adiag[c];
        prec[c] = Adiag[c] > 0 ? 1 / Math.sqrt(e) : 0;
      }
    }
    const rr = new Float64Array(N), zz = new Float64Array(N), ss = new Float64Array(N), qq = new Float64Array(N), bb = new Float64Array(N);
    const SZ = nx * ny;
    function applyA(x, out) {
      for (let n = 0; n < nF; n++) {
        const c = FL[n];
        let v = Adiag[c] * x[c];
        if (c + 1 < N) v += Ai[c] * x[c + 1];
        if (c + nx < N) v += Aj[c] * x[c + nx];
        if (c + SZ < N) v += Ak[c] * x[c + SZ];
        if (c >= 1) v += Ai[c - 1] * x[c - 1];
        if (c >= nx) v += Aj[c - nx] * x[c - nx];
        if (c >= SZ) v += Ak[c - SZ] * x[c - SZ];
        out[c] = v;
      }
    }
    function applyPrec(r, z) {
      const q = qq, sy = nx, sz = SZ;
      for (let n = 0; n < nF; n++) {
        const c = FL[n];
        let t = r[c];
        if (c >= 1) t -= Ai[c - 1] * prec[c - 1] * q[c - 1];
        if (c >= sy) t -= Aj[c - sy] * prec[c - sy] * q[c - sy];
        if (c >= sz) t -= Ak[c - sz] * prec[c - sz] * q[c - sz];
        q[c] = t * prec[c];
      }
      for (let n = nF - 1; n >= 0; n--) {
        const c = FL[n];
        let t = q[c];
        if (c + 1 < N) t -= Ai[c] * prec[c] * z[c + 1];
        if (c + sy < N) t -= Aj[c] * prec[c] * z[c + sy];
        if (c + sz < N) t -= Ak[c] * prec[c] * z[c + sz];
        z[c] = t * prec[c];
      }
    }
    let lastIters = 0;
    function solvePressure(maxIt, tol) {
      // b 의 평균 제거 (Neumann 적합성)
      let m = 0; for (let n = 0; n < nF; n++) m += bb[FL[n]]; m /= nF;
      let bmax = 0; for (let n = 0; n < nF; n++) { const c = FL[n]; bb[c] -= m; bmax = Math.max(bmax, Math.abs(bb[c])); }
      if (bmax < 1e-12) { lastIters = 0; return; }
      applyA(P, ss);
      let rmax = 0; for (let n = 0; n < nF; n++) { const c = FL[n]; rr[c] = bb[c] - ss[c]; rmax = Math.max(rmax, Math.abs(rr[c])); }
      if (rmax <= tol * bmax) { lastIters = 0; return; }
      applyPrec(rr, zz);
      let sig = 0; for (let n = 0; n < nF; n++) { const c = FL[n]; ss[c] = zz[c]; sig += zz[c] * rr[c]; }
      let it = 0;
      for (; it < maxIt; it++) {
        applyA(ss, zz);
        let d = 0; for (let n = 0; n < nF; n++) { const c = FL[n]; d += ss[c] * zz[c]; }
        const a = sig / d; rmax = 0;
        for (let n = 0; n < nF; n++) { const c = FL[n]; P[c] += a * ss[c]; rr[c] -= a * zz[c]; const ar = Math.abs(rr[c]); if (ar > rmax) rmax = ar; }
        if (rmax <= tol * bmax) break;
        applyPrec(rr, zz);
        let sn = 0; for (let n = 0; n < nF; n++) { const c = FL[n]; sn += zz[c] * rr[c]; }
        const be = sn / sig; sig = sn;
        for (let n = 0; n < nF; n++) { const c = FL[n]; ss[c] = zz[c] + be * ss[c]; }
      }
      lastIters = it + 1;
    }

    /* ---------- 경계면 (열손실) ---------- */
    const S = cfg.surfaces;
    const bf = [];   // {c, A, R, Tb, type: 0 수직 1 바닥 2 천장, kind}
    function inWin(wall, a, y) { for (const w of S.windows || []) if (w.wall === wall && a >= w.a0 && a <= w.a1 && y >= w.y0 && y <= w.y1) return w; return null; }
    function addFace(i, j, k, A, R, Tb, type, kind) { const c = idx(i, j, k); if (solid[c]) return; bf.push({ c, A, R, Tb, type, kind, Ts: 18, q: 0 }); }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
      const y = cy(j), z = cz(k);
      const ww = inWin('W', z, y); addFace(0, j, k, hy * hz, ww ? ww.R : S.wallR.W, ww ? (ww.Tb ?? S.Tout) : S.Tb.W, 0, ww ? (ww.kind || 'window') : 'W');
      const we = inWin('E', z, y); addFace(nx - 1, j, k, hy * hz, we ? we.R : S.wallR.E, we ? (we.Tb ?? S.Tout) : S.Tb.E, 0, we ? (we.kind || 'window') : 'E');
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const y = cy(j), x = cx(i);
      const wn = inWin('N', x, y); addFace(i, j, 0, hx * hy, wn ? wn.R : S.wallR.N, wn ? (wn.Tb ?? S.Tout) : S.Tb.N, 0, wn ? (wn.kind || 'window') : 'N');
      const wsn = inWin('S', x, y); addFace(i, j, nz - 1, hx * hy, wsn ? wsn.R : S.wallR.S, wsn ? (wsn.Tb ?? S.Tout) : S.Tb.S, 0, wsn ? (wsn.kind || 'window') : 'S');
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      addFace(i, 0, k, hx * hz, S.floorR, S.Tb.floor, 1, 'floor');
      addFace(i, ny - 1, k, hx * hz, S.ceilR, S.Tb.ceil, 2, 'ceil');
    }
    const HR = S.hRad ?? 4.0;   // 복사 결합을 공기 노드로 근사한 유효 계수
    function hConv(type, dT, vpar) {
      // dT = T_air - T_surface
      const a = Math.abs(dT);
      let hn;
      if (type === 0) hn = 1.31 * Math.cbrt(a);                         // 수직면 (Alamdari & Hammond)
      else if (type === 2) hn = dT > 0 ? 1.51 * Math.cbrt(a) : 0.6 * Math.pow(a / 9, 0.2);   // 천장: 공기가 더 따뜻하면 불안정(냉각 하강)
      else hn = dT < 0 ? 1.51 * Math.cbrt(a) : 0.6 * Math.pow(a / 9, 0.2);                   // 바닥: 바닥이 더 따뜻하면 불안정
      const hf = 3.8 * vpar;
      return Math.cbrt(hn * hn * hn + hf * hf * hf) + 0.1;
    }

    /* ---------- 고정 열원 ---------- */
    for (const s of cfg.heatSources || []) {
      const cells = []; cellsInBox(s, (i, j, k) => { const c = idx(i, j, k); if (!solid[c]) cells.push(c); });
      if (!cells.length) { const c = idx(toI((s.min[0] + s.max[0]) / 2), toJ((s.min[1] + s.max[1]) / 2), toK((s.min[2] + s.max[2]) / 2)); if (!solid[c]) cells.push(c); }
      for (const c of cells) heatW[c] += s.W / cells.length;
    }

    /* ---------- 에어컨 ---------- */
    const acState={Tin:0};
    const units=cfg.units.map(({x,z,y,power,flow,angle,wall})=>{
      const intake=[], outlets=[];
      // A 2x2 return and two cells on each of its four sides.
      const u=Math.round((x-x0)/hx), v=Math.round((z-z0)/hz), j=toJ(y-.13);
      function cell(i,k){
        if(!fluid(i,j,k))throw Error('Cassette overlaps a solid');
        return idx(i,j,k)
      }
      if(wall){
        // The wall head draws from above and blows toward the curtain (-Z).
        const k=toK(z), low=toJ(y-.15), high=Math.max(low+1,toJ(y+.15));
        for(let i=0;i<nx;i++) if(Math.abs(cx(i)-x)<=.46){
          if(!fluid(i,low,k)||!fluid(i,high,k))throw Error('Blocked office unit')
          intake.push(idx(i,high,k))
          outlets.push([idx(i,low,k),0,-1])
        }
      }else for(let a=-1;a<=0;a++){
        for(let b=-1;b<=0;b++)intake.push(cell(u+a,v+b));
        for(const d of [-1,1]){
          const b=d===1?1:-2;
          outlets.push([cell(u+b,v+a),d,0],[cell(u+a,v+b),0,d])
        }
      }
      for(const c of intake) src[c]-=flow/(intake.length*Vc)
      for(const [c] of outlets)src[c]+=flow/(outlets.length*Vc)
      const jet=Math.sqrt(flow**2/((wall ? .015 : .065)*outlets.length*hx*(wall ? hy : hz)));
      return {intake,outlets,flow,power,jet,theta:angle*Math.PI/180}
    });
    function recirculate(ds){
      acState.Tin=0;
      for(const {intake,outlets,flow,power} of units){
        const tin=intake.reduce((s,c)=>s+T[c],0)/intake.length;
        acState.Tin+=tin/units.length
        const tsup=tin+power/(RHO*CP*flow)
        for(const c of intake)T2[c]-=T[c]*ds*flow/(intake.length*Vc)
        for(const [c] of outlets)T2[c]+=tsup*ds*flow/(outlets.length*Vc)
      }
    }
    /* ---------- 팬 ---------- */
    let fans = [];
    function setFans(list) {
      fans = (list || []).map(f => {
        const d = norm(f.dir); const cells = [];
        const R = Math.max(f.D / 2, 0.5 * hh);
        let best = -1, bd = 1e9;
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const c = idx(i, j, k); if (solid[c]) continue;
          const rx = cx(i) - f.pos[0], ry = cy(j) - f.pos[1], rz = cz(k) - f.pos[2];
          const s = rx * d[0] + ry * d[1] + rz * d[2];
          const px = rx - s * d[0], py = ry - s * d[1], pz = rz - s * d[2];
          const r = Math.hypot(px, py, pz);
          if (Math.abs(s) <= 0.55 * hh && r <= R) cells.push(c);
          const dd = rx * rx + ry * ry + rz * rz; if (dd < bd) { bd = dd; best = c; }
        }
        if (!cells.length && best >= 0) cells.push(best);
        const Areal = Math.PI * f.D * f.D / 4, Acell = cells.length * hh * hh;
        const Vt = f.V * Math.sqrt(Math.min(1, Areal / Acell));     // 운동량 플럭스 보존
        return { cells, d, Vt, flow: Vt * Acell };
      });
    }
    function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    setFans(cfg.fans);

    /* ---------- 초기화 ---------- */
    T.fill(cfg.T0 ?? 18);

    /* ---------- 보간 ---------- */
    function lerp3(F, sx, sy, fi, fj, fk, ni, nj, nk) {
      if (fi < 0) fi = 0; else if (fi > ni - 1) fi = ni - 1;
      if (fj < 0) fj = 0; else if (fj > nj - 1) fj = nj - 1;
      if (fk < 0) fk = 0; else if (fk > nk - 1) fk = nk - 1;
      let i = fi | 0, j = fj | 0, k = fk | 0;
      if (i > ni - 2) i = ni - 2; if (j > nj - 2) j = nj - 2; if (k > nk - 2) k = nk - 2;
      if (i < 0) i = 0; if (j < 0) j = 0; if (k < 0) k = 0;
      const a = fi - i, b = fj - j, c = fk - k;
      const o = i + sx * j + sy * k;
      const s1 = ni > 1 ? 1 : 0, s2 = nj > 1 ? sx : 0, s3 = nk > 1 ? sy : 0;
      const c00 = F[o] * (1 - a) + F[o + s1] * a, c10 = F[o + s2] * (1 - a) + F[o + s2 + s1] * a;
      const c01 = F[o + s3] * (1 - a) + F[o + s3 + s1] * a, c11 = F[o + s3 + s2] * (1 - a) + F[o + s3 + s2 + s1] * a;
      return (c00 * (1 - b) + c10 * b) * (1 - c) + (c01 * (1 - b) + c11 * b) * c;
    }
    // 격자 좌표(셀 단위, 원점 = 영역 최소 모서리)
    // 면/셀별 전용 삼선형 보간 (범용 lerp3 와 같은 산술, 분기·인자만 줄임)
    const sU_sx = nx + 1, sU_sy = (nx + 1) * ny, sU_i1 = (nx + 1) - 1, sU_j1 = ny - 1, sU_k1 = nz - 1, sU_i2 = (nx + 1) - 2, sU_j2 = ny - 2, sU_k2 = nz - 2;
    function sU(F, X, Y, Z) {
      let fi = X, fj = Y - 0.5, fk = Z - 0.5;
      if (fi < 0) fi = 0; else if (fi > sU_i1) fi = sU_i1;
      if (fj < 0) fj = 0; else if (fj > sU_j1) fj = sU_j1;
      if (fk < 0) fk = 0; else if (fk > sU_k1) fk = sU_k1;
      let i = fi | 0, j = fj | 0, k = fk | 0;
      if (i > sU_i2) i = sU_i2; if (j > sU_j2) j = sU_j2; if (k > sU_k2) k = sU_k2;
      const a = fi - i, b = fj - j, c = fk - k, a1 = 1 - a;
      const o = i + sU_sx * j + sU_sy * k, o2 = o + sU_sx, o3 = o + sU_sy, o4 = o3 + sU_sx;
      const c00 = F[o] * a1 + F[o + 1] * a, c10 = F[o2] * a1 + F[o2 + 1] * a;
      const c01 = F[o3] * a1 + F[o3 + 1] * a, c11 = F[o4] * a1 + F[o4 + 1] * a;
      return (c00 * (1 - b) + c10 * b) * (1 - c) + (c01 * (1 - b) + c11 * b) * c;
    }
    const sV_sx = nx, sV_sy = nx * (ny + 1), sV_i1 = nx - 1, sV_j1 = (ny + 1) - 1, sV_k1 = nz - 1, sV_i2 = nx - 2, sV_j2 = (ny + 1) - 2, sV_k2 = nz - 2;
    function sV(F, X, Y, Z) {
      let fi = X - 0.5, fj = Y, fk = Z - 0.5;
      if (fi < 0) fi = 0; else if (fi > sV_i1) fi = sV_i1;
      if (fj < 0) fj = 0; else if (fj > sV_j1) fj = sV_j1;
      if (fk < 0) fk = 0; else if (fk > sV_k1) fk = sV_k1;
      let i = fi | 0, j = fj | 0, k = fk | 0;
      if (i > sV_i2) i = sV_i2; if (j > sV_j2) j = sV_j2; if (k > sV_k2) k = sV_k2;
      const a = fi - i, b = fj - j, c = fk - k, a1 = 1 - a;
      const o = i + sV_sx * j + sV_sy * k, o2 = o + sV_sx, o3 = o + sV_sy, o4 = o3 + sV_sx;
      const c00 = F[o] * a1 + F[o + 1] * a, c10 = F[o2] * a1 + F[o2 + 1] * a;
      const c01 = F[o3] * a1 + F[o3 + 1] * a, c11 = F[o4] * a1 + F[o4 + 1] * a;
      return (c00 * (1 - b) + c10 * b) * (1 - c) + (c01 * (1 - b) + c11 * b) * c;
    }
    const sW_sx = nx, sW_sy = nx * ny, sW_i1 = nx - 1, sW_j1 = ny - 1, sW_k1 = (nz + 1) - 1, sW_i2 = nx - 2, sW_j2 = ny - 2, sW_k2 = (nz + 1) - 2;
    function sW(F, X, Y, Z) {
      let fi = X - 0.5, fj = Y - 0.5, fk = Z;
      if (fi < 0) fi = 0; else if (fi > sW_i1) fi = sW_i1;
      if (fj < 0) fj = 0; else if (fj > sW_j1) fj = sW_j1;
      if (fk < 0) fk = 0; else if (fk > sW_k1) fk = sW_k1;
      let i = fi | 0, j = fj | 0, k = fk | 0;
      if (i > sW_i2) i = sW_i2; if (j > sW_j2) j = sW_j2; if (k > sW_k2) k = sW_k2;
      const a = fi - i, b = fj - j, c = fk - k, a1 = 1 - a;
      const o = i + sW_sx * j + sW_sy * k, o2 = o + sW_sx, o3 = o + sW_sy, o4 = o3 + sW_sx;
      const c00 = F[o] * a1 + F[o + 1] * a, c10 = F[o2] * a1 + F[o2 + 1] * a;
      const c01 = F[o3] * a1 + F[o3 + 1] * a, c11 = F[o4] * a1 + F[o4 + 1] * a;
      return (c00 * (1 - b) + c10 * b) * (1 - c) + (c01 * (1 - b) + c11 * b) * c;
    }
    const sC_sx = nx, sC_sy = nx * ny, sC_i1 = nx - 1, sC_j1 = ny - 1, sC_k1 = nz - 1, sC_i2 = nx - 2, sC_j2 = ny - 2, sC_k2 = nz - 2;
    function sC(F, X, Y, Z) {
      let fi = X - 0.5, fj = Y - 0.5, fk = Z - 0.5;
      if (fi < 0) fi = 0; else if (fi > sC_i1) fi = sC_i1;
      if (fj < 0) fj = 0; else if (fj > sC_j1) fj = sC_j1;
      if (fk < 0) fk = 0; else if (fk > sC_k1) fk = sC_k1;
      let i = fi | 0, j = fj | 0, k = fk | 0;
      if (i > sC_i2) i = sC_i2; if (j > sC_j2) j = sC_j2; if (k > sC_k2) k = sC_k2;
      const a = fi - i, b = fj - j, c = fk - k, a1 = 1 - a;
      const o = i + sC_sx * j + sC_sy * k, o2 = o + sC_sx, o3 = o + sC_sy, o4 = o3 + sC_sx;
      const c00 = F[o] * a1 + F[o + 1] * a, c10 = F[o2] * a1 + F[o2 + 1] * a;
      const c01 = F[o3] * a1 + F[o3 + 1] * a, c11 = F[o4] * a1 + F[o4 + 1] * a;
      return (c00 * (1 - b) + c10 * b) * (1 - c) + (c01 * (1 - b) + c11 * b) * c;
    }

    let tbX = 0, tbY = 0, tbZ = 0;   // traceBack 결과 (배열 할당 없이)
    function traceBack(X, Y, Z, dt) {
      const u1 = sU(U, X, Y, Z) / hx, v1 = sV(V, X, Y, Z) / hy, w1 = sW(Wv, X, Y, Z) / hz;
      const Xm = X - 0.5 * dt * u1, Ym = Y - 0.5 * dt * v1, Zm = Z - 0.5 * dt * w1;
      const u2 = sU(U, Xm, Ym, Zm) / hx, v2 = sV(V, Xm, Ym, Zm) / hy, w2 = sW(Wv, Xm, Ym, Zm) / hz;
      tbX = X - dt * u2; tbY = Y - dt * v2; tbZ = Z - dt * w2;
    }

    function advect(dt) {
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) {
        const f = ui(i, j, k); if (fixU[f]) { U2[f] = 0; continue; }
        traceBack(i, j + 0.5, k + 0.5, dt); U2[f] = sU(U, tbX, tbY, tbZ);
      }
      for (let k = 0; k < nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) {
        const f = vi(i, j, k); if (fixV[f]) { V2[f] = 0; continue; }
        traceBack(i + 0.5, j, k + 0.5, dt); V2[f] = sV(V, tbX, tbY, tbZ);
      }
      for (let k = 0; k <= nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const f = wi(i, j, k); if (fixW[f]) { W2[f] = 0; continue; }
        traceBack(i + 0.5, j + 0.5, k, dt); W2[f] = sW(Wv, tbX, tbY, tbZ);
      }
      let t;
      t = U; U = U2; U2 = t; t = V; V = V2; V2 = t; t = Wv; Wv = W2; W2 = t;
    }
    /* 온도: 보존형 유한체적 MUSCL (van Leer 제한자), CFL ≤ 0.8 부분 시간간격 */
    const vl = (a, b) => (a * b > 0 ? 2 * a * b / (a + b) : 0);
    function advectT(dt) {
      let vmax = 1e-6;
      for (let n = 0; n < nu; n++) { const a = Math.abs(U[n]) / hx; if (a > vmax) vmax = a; }
      for (let n = 0; n < nv; n++) { const a = Math.abs(V[n]) / hy; if (a > vmax) vmax = a; }
      for (let n = 0; n < nw; n++) { const a = Math.abs(Wv[n]) / hz; if (a > vmax) vmax = a; }
      const nsub = Math.max(1, Math.ceil(vmax * dt / 0.45)), ds = dt / nsub;
      const fl = (c) => !solid[c];
      for (let s = 0; s < nsub; s++) {
        T2.set(T);
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {
          const f = ui(i, j, k); if (fixU[f]) continue; const u = U[f]; if (!u) continue;
          const R = idx(i, j, k), Lc = R - 1; let tf;
          if (u > 0) { const LL = i > 1 && fl(Lc - 1) ? T[Lc - 1] : T[Lc]; tf = T[Lc] + 0.5 * vl(T[Lc] - LL, T[R] - T[Lc]); }
          else { const RR = i < nx - 1 && fl(R + 1) ? T[R + 1] : T[R]; tf = T[R] - 0.5 * vl(RR - T[R], T[R] - T[Lc]); }
          const F = u * tf * ds / hx; T2[Lc] -= F; T2[R] += F;
        }
        const sy = nx;
        for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
          const f = vi(i, j, k); if (fixV[f]) continue; const v = V[f]; if (!v) continue;
          const R = idx(i, j, k), Lc = R - sy; let tf;
          if (v > 0) { const LL = j > 1 && fl(Lc - sy) ? T[Lc - sy] : T[Lc]; tf = T[Lc] + 0.5 * vl(T[Lc] - LL, T[R] - T[Lc]); }
          else { const RR = j < ny - 1 && fl(R + sy) ? T[R + sy] : T[R]; tf = T[R] - 0.5 * vl(RR - T[R], T[R] - T[Lc]); }
          const F = v * tf * ds / hy; T2[Lc] -= F; T2[R] += F;
        }
        const sz = nx * ny;
        for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const f = wi(i, j, k); if (fixW[f]) continue; const w = Wv[f]; if (!w) continue;
          const R = idx(i, j, k), Lc = R - sz; let tf;
          if (w > 0) { const LL = k > 1 && fl(Lc - sz) ? T[Lc - sz] : T[Lc]; tf = T[Lc] + 0.5 * vl(T[Lc] - LL, T[R] - T[Lc]); }
          else { const RR = k < nz - 1 && fl(R + sz) ? T[R + sz] : T[R]; tf = T[R] - 0.5 * vl(RR - T[R], T[R] - T[Lc]); }
          const F = w * tf * ds / hz; T2[Lc] -= F; T2[R] += F;
        }
        recirculate(ds);
        const t = T; T = T2; T2 = t;
      }
      fillSolidT();
      return nsub;
    }
    function fillSolidT() {
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = idx(i, j, k); if (!solid[c]) continue;
        let s = 0, n = 0;
        if (fluid(i - 1, j, k)) { s += T[c - 1]; n++; } if (fluid(i + 1, j, k)) { s += T[c + 1]; n++; }
        if (fluid(i, j - 1, k)) { s += T[c - nx]; n++; } if (fluid(i, j + 1, k)) { s += T[c + nx]; n++; }
        if (fluid(i, j, k - 1)) { s += T[c - nx * ny]; n++; } if (fluid(i, j, k + 1)) { s += T[c + nx * ny]; n++; }
        if (n) T[c] = s / n;
      }
    }

    // 셀 중심 속도
    const cu = (i, j, k) => 0.5 * (U[ui(i, j, k)] + U[ui(i + 1, j, k)]);
    const cv = (i, j, k) => 0.5 * (V[vi(i, j, k)] + V[vi(i, j + 1, k)]);
    const cw = (i, j, k) => 0.5 * (Wv[wi(i, j, k)] + Wv[wi(i, j, k + 1)]);

    function computeNut(dt) {
      const cap = 0.9 * Math.min(hx, hy, hz) ** 2 / (6 * dt);
      const d2 = (CS * hh) ** 2;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = idx(i, j, k); if (solid[c]) { nut[c] = 0; continue; }
        const ip = Math.min(i + 1, nx - 1), im = Math.max(i - 1, 0), jp = Math.min(j + 1, ny - 1), jm = Math.max(j - 1, 0), kp = Math.min(k + 1, nz - 1), km = Math.max(k - 1, 0);
        const dxu = (U[ui(i + 1, j, k)] - U[ui(i, j, k)]) / hx, dyv = (V[vi(i, j + 1, k)] - V[vi(i, j, k)]) / hy, dzw = (Wv[wi(i, j, k + 1)] - Wv[wi(i, j, k)]) / hz;
        const dyu = (cu(i, jp, k) - cu(i, jm, k)) / ((jp - jm || 1) * hy), dzu = (cu(i, j, kp) - cu(i, j, km)) / ((kp - km || 1) * hz);
        const dxv = (cv(ip, j, k) - cv(im, j, k)) / ((ip - im || 1) * hx), dzv = (cv(i, j, kp) - cv(i, j, km)) / ((kp - km || 1) * hz);
        const dxw = (cw(ip, j, k) - cw(im, j, k)) / ((ip - im || 1) * hx), dyw = (cw(i, jp, k) - cw(i, jm, k)) / ((jp - jm || 1) * hy);
        const sxy = 0.5 * (dyu + dxv), sxz = 0.5 * (dzu + dxw), syz = 0.5 * (dzv + dyw);
        const S2 = 2 * (dxu * dxu + dyv * dyv + dzw * dzw + 2 * (sxy * sxy + sxz * sxz + syz * syz));
        nut[c] = Math.min(cap, d2 * Math.sqrt(S2));
      }
    }

    function diffuseVel(dt) {
      // 명시적 확산. 영역 밖 이웃 = 0 (벽에서 미끄럼 없음, 반 셀 거리)
      const ax = 1 / (hx * hx), ay = 1 / (hy * hy), az = 1 / (hz * hz);
      const nAt = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? 0 : nut[idx(i, j, k)];
      U2.set(U);
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {
        const f = ui(i, j, k); if (fixU[f]) continue;
        const n = NU_MOL + 0.5 * (nAt(i - 1, j, k) + nAt(i, j, k)); const u0 = U2[f];
        const l = (U2[f - 1] + U2[f + 1] - 2 * u0) * ax
          + ((j > 0 ? U2[f - (nx + 1)] : 0) + (j < ny - 1 ? U2[f + (nx + 1)] : 0) - 2 * u0) * ay
          + ((k > 0 ? U2[f - (nx + 1) * ny] : 0) + (k < nz - 1 ? U2[f + (nx + 1) * ny] : 0) - 2 * u0) * az;
        U[f] = u0 + dt * n * l;
      }
      V2.set(V);
      for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const f = vi(i, j, k); if (fixV[f]) continue;
        const n = NU_MOL + 0.5 * (nAt(i, j - 1, k) + nAt(i, j, k)); const v0 = V2[f];
        const l = ((i > 0 ? V2[f - 1] : 0) + (i < nx - 1 ? V2[f + 1] : 0) - 2 * v0) * ax
          + (V2[f - nx] + V2[f + nx] - 2 * v0) * ay
          + ((k > 0 ? V2[f - nx * (ny + 1)] : 0) + (k < nz - 1 ? V2[f + nx * (ny + 1)] : 0) - 2 * v0) * az;
        V[f] = v0 + dt * n * l;
      }
      W2.set(Wv);
      for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const f = wi(i, j, k); if (fixW[f]) continue;
        const n = NU_MOL + 0.5 * (nAt(i, j, k - 1) + nAt(i, j, k)); const w0 = W2[f];
        const l = ((i > 0 ? W2[f - 1] : 0) + (i < nx - 1 ? W2[f + 1] : 0) - 2 * w0) * ax
          + ((j > 0 ? W2[f - nx] : 0) + (j < ny - 1 ? W2[f + nx] : 0) - 2 * w0) * ay
          + (W2[f - nx * ny] + W2[f + nx * ny] - 2 * w0) * az;
        Wv[f] = w0 + dt * n * l;
      }
    }

    function diffuseT(dt) {
      // 면 확산계수 = 두 셀 평균 → 플럭스 대칭, 에너지 보존
      const ax = dt / (hx * hx), ay = dt / (hy * hy), az = dt / (hz * hz);
      const al = (c) => ALPHA_MOL + nut[c] / PRT;
      T2.set(T);
      for (let n = 0; n < nF; n++) {
        const c = FL[n]; const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        const ac = al(c);
        if (i < nx - 1 && !solid[c + 1]) { const F = 0.5 * (ac + al(c + 1)) * (T2[c + 1] - T2[c]) * ax; T[c] += F; T[c + 1] -= F; }
        if (j < ny - 1 && !solid[c + nx]) { const F = 0.5 * (ac + al(c + nx)) * (T2[c + nx] - T2[c]) * ay; T[c] += F; T[c + nx] -= F; }
        if (k < nz - 1 && !solid[c + nx * ny]) { const F = 0.5 * (ac + al(c + nx * ny)) * (T2[c + nx * ny] - T2[c]) * az; T[c] += F; T[c + nx * ny] -= F; }
      }
    }

    let Tref = 20;
    const energy = { ac: 0, gains: 0, loss: {}, inf: 0 };
    function thermalSources(dt) {
      const k1 = dt / (RHO * CP * Vc);
      // 고정 열원
      let g = 0;
      for (let n = 0; n < nF; n++) { const c = FL[n]; if (heatW[c]) { T[c] += heatW[c] * k1; g += heatW[c]; } }
      energy.gains = g;
      energy.ac=units.reduce((total,u)=>total+u.power,0)
      // 벽 열손실
      const loss = { N: 0, S: 0, E: 0, W: 0, window: 0, door: 0, floor: 0, ceil: 0 };
      for (let n = 0; n < bf.length; n++) {
        const f = bf[n], c = f.c; const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        const Ta = T[c];
        let vp;
        if (f.type === 0) { const a = (i === 0 || i === nx - 1) ? [cv(i, j, k), cw(i, j, k)] : [cu(i, j, k), cv(i, j, k)]; vp = Math.hypot(a[0], a[1]); }
        else vp = Math.hypot(cu(i, j, k), cw(i, j, k));
        const hi = hConv(f.type, Ta - f.Ts, vp) + HR;
        // 표면온도: hi (Ta - Ts) = (Ts - Tb)/R
        const Ts = (hi * Ta + f.Tb / f.R) / (hi + 1 / f.R);
        f.Ts += (Ts - f.Ts) * 0.5;
        const q = (f.Ts - f.Tb) / f.R * f.A;  // W, 외부로
        f.q = q;
        T[c] -= q * k1;
        loss[f.kind] += q;
      }
      energy.loss = loss;
      // 침기
      const a = (cfg.ach || 0) / 3600 * dt; let inf = 0;
      if (a > 0) for (let n = 0; n < nF; n++) { const c = FL[n]; const d = (T[c] - S.Tout) * a; T[c] -= d; inf += d; }
      energy.inf = inf * RHO * CP * Vc / dt;
    }

    function forces(dt) {
      // Boussinesq 부력
      let m = 0; for (let n = 0; n < nF; n++) m += T[FL[n]]; Tref = m / nF;
      const beta = 1 / (273.15 + Tref);
      for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const f = vi(i, j, k); if (fixV[f]) continue;
        const c = idx(i, j, k);
        V[f] += dt * G * beta * (0.5 * (T[c] + T[c - nx]) - Tref);
      }
      for(const {outlets,jet,theta} of units){
        const h=jet*Math.cos(theta)
        for(const [c,a,b] of outlets)relaxCell(c,[a*h,-jet*Math.sin(theta),b*h],.9)
      }
      for (const f of fans) for (const c of f.cells) relaxCell(c, [f.d[0] * f.Vt, f.d[1] * f.Vt, f.d[2] * f.Vt], 0.9);
    }
    function relaxCell(c, tv, a) {
      const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
      let f;
      f = ui(i, j, k); if (!fixU[f]) U[f] += (tv[0] - U[f]) * a; f = ui(i + 1, j, k); if (!fixU[f]) U[f] += (tv[0] - U[f]) * a;
      f = vi(i, j, k); if (!fixV[f]) V[f] += (tv[1] - V[f]) * a; f = vi(i, j + 1, k); if (!fixV[f]) V[f] += (tv[1] - V[f]) * a;
      f = wi(i, j, k); if (!fixW[f]) Wv[f] += (tv[2] - Wv[f]) * a; f = wi(i, j, k + 1); if (!fixW[f]) Wv[f] += (tv[2] - Wv[f]) * a;
    }

    function project(dt) {
      for (let n = 0; n < nF; n++) {
        const c = FL[n]; const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        const div = (U[ui(i + 1, j, k)] - U[ui(i, j, k)]) / hx + (V[vi(i, j + 1, k)] - V[vi(i, j, k)]) / hy + (Wv[wi(i, j, k + 1)] - Wv[wi(i, j, k)]) / hz;
        bb[c] = -(div - src[c]) / dt;
      }
      solvePressure(cfg.cgIters || 80, cfg.cgTol || 1e-4);
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) { const f = ui(i, j, k); if (!fixU[f]) U[f] -= dt * (P[idx(i, j, k)] - P[idx(i - 1, j, k)]) / hx; }
      for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) { const f = vi(i, j, k); if (!fixV[f]) V[f] -= dt * (P[idx(i, j, k)] - P[idx(i, j - 1, k)]) / hy; }
      for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const f = wi(i, j, k); if (!fixW[f]) Wv[f] -= dt * (P[idx(i, j, k)] - P[idx(i, j, k - 1)]) / hz; }
    }

    let time = 0; const lastE = { E: 0, t: null }; const integ = { ac: 0, gains: 0, loss: 0, inf: 0, t: 0 };
    function step() {
      const dt = cfg.dt;
      computeNut(dt);
      advect(dt);

      diffuseVel(dt);
      forces(dt);
      project(dt);
      advectT(dt);
      diffuseT(dt);
      thermalSources(dt);
      { let lt = 0; for (const k in energy.loss) lt += energy.loss[k]; integ.ac += energy.ac * dt; integ.gains += energy.gains * dt; integ.loss += lt * dt; integ.inf += energy.inf * dt; integ.t += dt; }
      time += dt;
    }

    /* ---------- 샘플링 · 지표 ---------- */
    const g = (x, y, z) => [(x - x0) / hx, y / hy, (z - z0) / hz];
    function sampleT(x, y, z) { const p = g(x, y, z); return sC(T, p[0], p[1], p[2]); }
    function sampleVel(x, y, z) { const p = g(x, y, z); return [sU(U, p[0], p[1], p[2]), sV(V, p[0], p[1], p[2]), sW(Wv, p[0], p[1], p[2])]; }
    function metrics() {
      let occ = 0, nOcc = 0, top = 0, nTop = 0, all = 0;
      for (let n = 0; n < nF; n++) { const c = FL[n]; const j = ((c / nx) | 0) % ny; const y = cy(j); all += T[c];
        if (y >= 0.1 && y <= 1.8) { occ += T[c]; nOcc++; } if (y >= H - 0.6) { top += T[c]; nTop++; } }
      let As = 0, TsA = 0; for (const f of bf) { As += f.A; TsA += f.Ts * f.A; }
      const seats = (cfg.seats || []).map(s => {
        const ank = sampleT(s.x, 0.1, s.z), mid = sampleT(s.x, 0.6, s.z), head = sampleT(s.x, 1.1, s.z);
        const v = sampleVel(s.x, 0.6, s.z), va = sampleVel(s.x, 0.1, s.z);
        return { name: s.name, ankle: ank, mid, head, speed: Math.hypot(v[0], v[1], v[2]), ankleSpeed: Math.hypot(va[0], va[1], va[2]) };
      });
      let lossTot = 0; for (const k in energy.loss) lossTot += energy.loss[k];
      let E = 0; for (let n = 0; n < nF; n++) E += T[FL[n]]; E *= RHO * CP * Vc;
      let bal = null;
      if (lastE.t != null && integ.t > 0) { const dEdt = (E - lastE.E) / integ.t; bal = { ac: integ.ac / integ.t, gains: integ.gains / integ.t, loss: integ.loss / integ.t, inf: integ.inf / integ.t, dEdt }; bal.err = bal.ac + bal.gains - bal.loss - bal.inf - dEdt; }
      lastE.E = E; lastE.t = time; integ.ac = integ.gains = integ.loss = integ.inf = integ.t = 0;
      return { bal, time, occ: occ / nOcc, top: top / nTop, mean: all / nF, mrt: TsA / As, seats, acQ: energy.ac, acTin: acState.Tin, gains: energy.gains, loss: { ...energy.loss }, lossTot, inf: energy.inf, cgIters: lastIters };
    }

    return {
      nx, ny, nz, hx, hy, hz, x0, z0, N, solid, get T() { return T; }, get U() { return U; }, get V() { return V; }, get W() { return Wv; },
      step, metrics, sampleT, sampleVel, setFans, get time() { return time; }, cfg, acState, bf,
    };
  }

  /* ---------- ISO 7730 PMV / PPD ---------- */
  module.exports={createSim};
})();
