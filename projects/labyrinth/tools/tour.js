// SPDX-License-Identifier: GPL-3.0-only
// Film path for the gallery preview. Run via record.py on a fixed plan.
// Values are (film second, x, z, clockwise yaw, elevation). The three shots
// walk through the actual scene. Nothing is drawn over the WebGL frame.
(() => {
  const {g,renderer,pose,optics,useTool}=window.test
  const shots=[
    [
      [0,0,6.77,0,.054],
      [.74,0,6.73,-.004,.059],
      [1.62,-.046,6.14,-.034,.124],
      [2.68,-.24,4.946,.224,.089],
      [3.9,-.51,3.617,.703,-.101],
      [4.54,-.535,2.946,.736,-.081],
      [5.58,-.36,1.44,.243,.094],
      [6.49,.064,.027,.01,.017],
      [7.52,.558,-1.517,.224,.017],
      [8.46,.496,-2.51,1.127,-.015],
      [9.25,.46,-2.97,Math.PI/2,.023],
      [9.85,.46,-2.97,Math.PI/2,.023],
      [10.5,.4,-2.875,1.513,.013],
      [11.58,-.286,-1.13,.943,-.145],
      [12.58,-.837,.088,.643,-.414],
      [13.43,-.852,.16,.639,-.427],
      [14.47,-.742,.082,.605,-.201],
      [15.35,-.454,-.271,.241,-.093],
      [16.46,-.229,-1.931,-.078,.022],
      [17,-.186,-2.91,-.105,.036],
    ],
    [
      [17,13.19,-16.715,1.,-.044],
      [18.24,14.124,-16.89,.41,.09],
      [19.45,14.546,-18.52,.044,.156],
      [20.36,14.66,-19.91,-.113,.219],
      [21.4,14.55,-21.385,-.14,.038],
      [22.56,14.285,-23.445,.087,-.23],
      [23,14.162,-24.34,.193,-.157],
    ],
    [
      [23,-10.618,-35.346,.335,.378],
      [24.1,-9.944,-35.79,.12,.194],
      [25.42,-9.639,-37.903,.021,.064],
      [26.725,-9.57,-40.22,-.031,.077],
      [27.74,-9.644,-41.99,-.055,.02],
      [28.902,-9.68,-43.01,-.007,-.045],
      [30,-9.674,-43.251,.039,-.073],
    ],
  ]
  function view(t) {
    const list=shots[t<17?0:t<23?1:2]
    const i=Math.max(1, list.findIndex(k=>k[0]>=t))
    const a=list[i-1],b=list[i],p=list[i-2]??a,q=list[i+1]??b
    const h=b[0]-a[0], u=(t-a[0])/h
    function at(c) {
      const slope=(l,r)=>{
        const d=(a[c]-p[c])*(b[c]-a[c])
        const e=(b[c]-a[c])*(q[c]-b[c])
        return (l===p?d:e)>0 ? (r[c]-l[c])/(r[0]-l[0]):0
      }
      const k=1-u
      return a[c]+(b[c]-a[c])*u*u*(3-2*u)+h*u*k*(k*slope(p,b)-u*slope(a,q))
    }
    return {x:at(1),z:at(2),yaw:at(3),pitch:at(4)}
  }
  let last=-1
  function visit(n){
    const t=n/60
    if (n<=last) throw Error('Film frames must be sampled in order')
    last=n
    Object.assign(g,view(t),{time:t})
    if(n===327 || n===573 || n===587 || n===769) {
      if(n===573) g.glyph=2
      const result=useTool(g,n===573?1:n===769?0:2)
      if(result==='no-wall') throw Error('Chalk missed the wall')
    }
    if(g.threading) {
      const path=g.trails.at(-1)
      const prev=path.at(-1)
      if(Math.hypot(g.x-prev.x,g.z-prev.z)>.13) path.push({x:g.x,z:g.z})
    }
    // Verify that all camera frames, including between control points, are
    // physically accessible and clear the same collision volume as the walker.
    for(const s of g.plan.solids) {
      const d=Math.hypot(Math.max(0,Math.abs(s.x-g.x)-s.hx),Math.max(0,Math.abs(s.z-g.z)-s.hz))
      if(d<.295) throw Error('Blocked by '+s.owner.kind+' at frame '+n+' ('+d+')')
    }
  }
  window.exposeFrame=(n,render,encode=true)=>{
    for(let f=last+1;f<=n;f++) visit(f)
    if(!render) return
    pose()
    optics.draw()
    if(encode) return renderer.domElement.toDataURL('image/jpeg',.965).split(',')[1]
  }
})()
