// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {smoothEdges,warm} from '../../shared/runtime/quality';
import {loadAssets,loadNightView} from './assets';
import {createWorld} from './world';
import {clearView,pressPlants} from './underfoot';
import {createWater} from './water';
import {STILL,createGlider,type GliderMotion} from './glider';
import {PERCH,CLIMB_BASE,runBranchTop,ROUTE,CLIMB_DURATION,GLIDE_DURATION,LAUNCH,clamp,random,smooth,terrainHeight} from './landscape';
import {SPRING_TIME,SPRUNG,TREETOPS,advanceOpen,findLandings,heightAbove,joinAt,joined,landNearest,openWay,springFrom,wishDown,wishUp,type OpenFlight,type TourPoint} from './open-flight';
import {BOUND_STRIDE,GLIDER_SCALE,HOP_STRIDE,SOLE,START_PHASE,footfalls} from './glider-pose';
import {createGust} from './life';
import {ALOFT_AT,RELEASE_AT,ROUTE_DIVISIONS,departureMotion,departurePosition,departureOrientation} from './departure';
import {advanceGlide,calmFor,clearGround,createGlideState,floating,nudgeGlide} from './gliding';
import {landingPose,landingPosition,overTrees,type LandingPlan,type LandingPose} from './landing';
import {advanceWalk,createWalkState,standing} from './walking';
import {renderedTerrainHeight} from './terrain-surface';
import {FALL_SITES,fallProfile,SEA} from './water-layout';
import type {FlightSound} from './sound';
import {DAY_LIGHT,mood,pointScale,setMood} from './mood';
import {createSky,createSurroundings,prepareView} from './sky';
import {bodyShade,followShadow,liftShadow,setShadow,shadowFall} from './shade';

export interface Settings {speed:number;night:boolean;cinema:boolean;}
/** What the visitor holds down, read once a frame. */
export interface Controls {
  /** Steps to the right and ahead, -1..1. `tapped` marks a press that was over before this frame. */
  move():{side:number;ahead:number;tapped:boolean};
  readonly fast:boolean;
  /** Radians to turn the view left and up during `dt` seconds. */
  look(dt:number):[number,number];
  release():void;
}
/** Seconds for the light to turn from afternoon to dusk, or back. */
const DUSK_FADE=3.6,UP=new T.Vector3(0,1,0);
/** `rising` is the way back up from the grass until the tour is joined again. */
export type FlightMode='perched'|'journey'|'landing'|'grounded'|'rising';
export interface Readout {mode:FlightMode;canLand:boolean;speed:number;}
export async function createScene(canvas:HTMLCanvasElement,settings:Settings,controls:Controls,onStatus:(state:Readout)=>void,onLoad:(text:string)=>void,onError:(message:string)=>void,sound?:FlightSound){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.info.autoReset=false;
  renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1;renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.12,2600),fog=new T.FogExp2(0xffffff,.0015);scene.fog=fog;
  const ambient=new T.HemisphereLight(0xffffff,0xffffff,1.5);scene.add(ambient);
  // A small lamp on the viewer's side keeps the animal's back readable against a bright sky.
  const companion=new T.PointLight(0xffd9ae,1,15,2);scene.add(companion);
  const sun=new T.DirectionalLight(0xffffff,3.4);setShadow(sun);scene.add(sun,sun.target);
  let assets:Awaited<ReturnType<typeof loadAssets>>;
  try{assets=await loadAssets(onLoad);}catch(error){renderer.dispose();throw error;}
  const sky=createSky(assets.panorama),surroundings=createSurroundings(renderer);scene.add(sky.dome);
  const time={value:0},world=createWorld(scene,assets,time),waterfalls=createWater(scene,{grain:world.grain,views:sky.views,moon:sky.moon},time),glider=createGlider(assets.squirrel);bodyShade(glider.group);scene.add(glider.group);
  glider.group.scale.setScalar(GLIDER_SCALE);

  // Sparse, world-space pollen makes foreground light visible without a fullscreen glow overlay.
  const rng=random(276),positions=new Float32Array(160*3),seeds=new Float32Array(160);
  for(let i=0;i<160;i++){positions.set([(rng()-.5)*50,65+rng()*35,30+rng()*65],i*3);seeds[i]=rng();}
  const dustGeometry=new T.BufferGeometry();dustGeometry.setAttribute('position',new T.BufferAttribute(positions,3));dustGeometry.setAttribute('seed',new T.BufferAttribute(seeds,1));
  scene.add(new T.Points(dustGeometry,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:time,uNight:mood.uNight},
    vertexShader:`attribute float seed;uniform float uTime;uniform float uNight;varying float vAlpha;void main(){vec3 p=position;p.x+=sin(uTime*.14+seed*16.)*3.;p.y+=sin(uTime*.25+seed*53.)*1.4;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(45./-mv.z,1.,4.);vAlpha=(.18+seed*.35)*(1.-uNight*.75);}`,
    fragmentShader:`varying float vAlpha;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.91,.62,(1.-smoothstep(.1,1.,r))*vAlpha);}`
  })));
  const birdGeo=new T.BufferGeometry();birdGeo.setAttribute('position',new T.Float32BufferAttribute([-.8,0,0,0,0,-.1,0,.12,.25,0,0,-.1,.8,0,0,0,.12,.25],3));
  // Distant birds follow individual arcs and alternate glides and wing strokes.
  // One clock uniform replaces eighteen matrix uploads per frame.
  const birds=new T.InstancedMesh(birdGeo,new T.ShaderMaterial({
    uniforms:{clock:time,uNight:mood.uNight},side:T.DoubleSide,
    vertexShader:`uniform float clock;
      void main(){
        float id=float(gl_InstanceID),a=clock*.036+id*.72;
        vec3 p=position;
        float glide=smoothstep(.15,.8,sin(clock*.73+id*2.1));
        p.y+=abs(p.x)*(.12+.37*glide*sin(clock*9.+id*2.4));
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        p+=vec3(-25.+cos(a)*65.,80.+sin(a*1.4+id)*8.,-160.+sin(a)*60.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float uNight;
      void main(){
        gl_FragColor=vec4(mix(vec3(.62,.44,.33),vec3(.17,.12,.27),uNight),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }),18);
  birds.boundingSphere=new T.Sphere(new T.Vector3(-25,80,-160),67);
  scene.add(birds);
  const gust=createGust(time);scene.add(gust.leaves);

  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  const composer=new EffectComposer(renderer,target);smoothEdges(composer,4);composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),.13,.55,1.3);composer.addPass(bloom);composer.addPass(new OutputPass());
  const path=new T.CatmullRomCurve3(ROUTE.map(p=>new T.Vector3(...p)),false,'centripetal');
  path.arcLengthDivisions=ROUTE_DIVISIONS;path.updateArcLengths();const routeSpeed=path.getLength()/GLIDE_DURATION,totalDuration=CLIMB_DURATION+GLIDE_DURATION;
  const tour:TourPoint[]=Array.from({length:401},(_,i)=>{const p=path.getPointAt(i/400),h=path.getTangentAt(i/400);return {x:p.x,y:p.y,z:p.z,t:i/400,yaw:Math.atan2(-h.x,-h.z)};}),landings=findLandings(world.walkObstacles);
  const position=new T.Vector3(PERCH.x,PERCH.y,PERCH.z),heading=new T.Vector3(0,0,-1),next=new T.Vector3(),side=new T.Vector3(),look=new T.Vector3(),desiredCamera=new T.Vector3(),desiredLook=new T.Vector3(),keyDirection=DAY_LIGHT.keyDirection.clone(),lights={key:sun,fill:ambient,fog,scene,keyDirection};
  let flight=0,mode:FlightMode='perched',frameCount=0,raf=0,last=0,disposed=false,active=true,yaw=.29,pitch=.20,distance=10.7,bank=0,uiTime=0;
  let glide=createGlideState(),airy=0,slip=0,tilt=0;const air=floating(0,0),ahead=new T.Vector3(),before=new T.Vector3(),velocity=new T.Vector3();
  let landing:LandingPlan|null=null,landingElapsed=0,arrival:LandingPose|null=null,rest:ReturnType<typeof standing>|null=null,swing=0;
  /** Flight away from the tour, either up to it again or down with a key held. */
  let open:OpenFlight|null=null,openTime=0,quiet=0,low=0,spent=false;
  /** The leap from the grass: where from, which way, and how long ago. */
  let spring:{from:T.Vector3;way:number}|null=null,wantsUp=false,goal:TourPoint=tour[0]!;
  /** What is left of a former place, heading or view after one kind of flight has taken over from another. */
  const leftover=new T.Vector3();let joining=false,clearing=0,veer=0,viewLag=0,sinceLook=9;
  const motion:GliderMotion={...STILL},onGrass=(point:T.Vector3,lift:number):void=>{point.y=renderedTerrainHeight(point.x,point.z)+SOLE+lift;};
  // Rest along the bough so both pairs of paws have bark beneath them.
  const branchYaw=Math.atan2(PERCH.x-CLIMB_BASE.x,PERCH.z-CLIMB_BASE.z);
  let walk=createWalkState(branchYaw),groundCameraYaw=0;
  const departureStart={...PERCH},departureFacing=new T.Quaternion(),authoredFacing=new T.Quaternion();
  // Where less motion is asked for, nothing moves until the visitor does. The light turns on its own clock, so it changes all the same.
  const stillness=matchMedia('(prefers-reduced-motion:reduce)');let still=stillness.matches;
  let night=0,nightGoal=0,nightClock=0,nightView:Promise<void>|null=null;
  function applyNight(){const t=night*night*(3-2*night);setMood(t,lights);companion.intensity=T.MathUtils.lerp(16,52,t);scene.environment=t>.5?surroundings.night:surroundings.day;scene.environmentIntensity*=Math.abs(t*2-1);}
  let watch:{eye:T.Vector3;target:T.Vector3}|null=null;
  let width=0,height=0,ready=false;
  const pointers=new Map<number,{x:number;y:number}>();let pinch=0;
  const eventAbort=new AbortController(),signal=eventAbort.signal;
  // A fall is loudest where it meets the water.
  const falls=FALL_SITES.map(site=>{const profile=fallProfile(site);return {width:site.width,point:new T.Vector3(profile.x,SEA.level+3,profile.impactZ)};});
  const ear=new T.Vector3(),toFall=new T.Vector3();
  function readout():Readout{
    const speed=mode==='journey'?flight<CLIMB_DURATION?3:routeSpeed:mode==='landing'||mode==='rising'?spring?0:Math.hypot(velocity.x,velocity.z):walk.speed;
    return {mode,canLand:mode==='journey'?flight>=CLIMB_DURATION+1.2:mode==='rising'&&open!==null&&heightAbove(position)>TREETOPS*.75,speed:Math.round(speed*settings.speed)};
  }
  function resize(){
    const w=Math.round(canvas.clientWidth),h=Math.round(canvas.clientHeight);const ratio=Math.min(devicePixelRatio,1.6);
    if(w<1||h<1||w===width&&h===height&&ratio===renderer.getPixelRatio())return;
    width=w;height=h;renderer.setDrawingBufferSize(w,h,ratio);composer.setSize(canvas.width,canvas.height);camera.aspect=w/h;camera.fov=w/h<.85?67:57;camera.updateProjectionMatrix();pointScale.value=canvas.height*.5/Math.tan(camera.fov*Math.PI/360);invalidate();
  }
  function frame(now:number){
    raf=0;if(disposed||!active||document.hidden)return;
    const dt=last&&!still?Math.min((now-last)/1000,.05):0;last=now;time.value+=dt;
    if(night!==nightGoal){
      const step=stillness.matches?1:nightClock?Math.min((now-nightClock)/1000,.05)/DUSK_FADE:0;nightClock=now;
      night=nightGoal>night?Math.min(nightGoal,night+step):Math.max(nightGoal,night-step);applyNight();if(night===nightGoal)nightClock=0;
    }
    const {side:right,ahead:forward,tapped}=controls.move(),[turnLeft,turnUp]=controls.look(dt),steering=right!==0||forward!==0;
    if(turnLeft||turnUp){yaw+=turnLeft;pitch=clamp(pitch-turnUp,-.28,.9);sinceLook=0;}else sinceLook+=dt;
    // In the air the view swings back behind a turning squirrel, unless the visitor is looking around.
    if(right&&sinceLook>1.5&&mode!=='perched'&&mode!=='grounded')yaw=T.MathUtils.damp(yaw,.10,.9,dt);
    viewLag*=Math.exp(-dt*1.2);
    let departure:ReturnType<typeof departurePosition>|null=null;
    before.copy(position);
    if(mode==='journey'){
      flight=Math.min(totalDuration,flight+dt*settings.speed);const t=Math.max(0,(flight-CLIMB_DURATION)/GLIDE_DURATION);
      path.getPointAt(t,position);path.getPointAt(Math.min(1,t+.004),next);heading.copy(next).sub(position).normalize();
      if(flight<CLIMB_DURATION){departure=departurePosition(flight,departureStart);position.set(departure.x,departure.y,departure.z);heading.set(0,0,-1);}
      if(t>.998)heading.set(0,0,-1);
      side.set(-heading.z,0,heading.x).normalize();
      const airborne=flight>=CLIMB_DURATION,step=airborne?dt*settings.speed:0;
      if(airborne){
        if(tapped)nudgeGlide(glide,right,forward);
        advanceGlide(glide,tapped?0:right,tapped?0:forward,dt);
        // Steering fades out on the way home, so the tour still ends on the old bough.
        const free=1-smooth(.93,.985,t),shift=glide.steer*free,height=glide.lift*free,at=(seconds:number):T.Vector3=>path.getPointAt(Math.min(1,t+seconds/GLIDE_DURATION),ahead).addScaledVector(side,shift);
        position.addScaledVector(side,shift);position.y+=height;
        if(t<.95)position.y+=clearGround(glide,seconds=>{at(seconds);return terrainHeight(ahead.x,ahead.z);},seconds=>at(seconds).y+height,step)*(1-smooth(.90,.95,t));
        if(joining){leftover.copy(before).addScaledVector(velocity,step).sub(position);joining=false;}
        position.add(leftover);leftover.multiplyScalar(Math.exp(-dt*1.6));veer*=Math.exp(-dt*2.2);heading.applyAxisAngle(UP,veer);
        if(step>0)velocity.copy(position).sub(before).divideScalar(step);
      }
      // Lean into the way the glide is really sliding, not into the key.
      bank=T.MathUtils.damp(bank,airborne?-glide.steerSpeed*.036:0,5,dt);
      if(flight>=totalDuration){mode='perched';leftover.set(0,0,0);veer=0;flight=0;glide=createGlideState();walk=createWalkState(branchYaw);groundCameraYaw=0;position.set(PERCH.x,PERCH.y,PERCH.z);}
    }else if(mode==='landing'){
      const step=dt*settings.speed;
      // A key takes the squirrel off the planned way in while there is still height to use it.
      if(!steering)spent=false;
      if(landing&&steering&&!spent&&landing.touchdown-landingElapsed>2.8&&heightAbove(position)>13){
        open={yaw:Math.atan2(-heading.x,-heading.z),turn:swing,speed:Math.hypot(velocity.x,velocity.z)||routeSpeed,climb:velocity.y};landing=null;arrival=null;quiet=0;low=0;
      }
      if(open){
        advanceOpen(open,position,wishDown(open,position,right,forward),step);aloft(open);swing=open.turn;
        quiet=steering?0:quiet+dt;low=heightAbove(position)<TREETOPS+4?low+dt:0;
        // Let go, or reach the treetops, and the nearest gap between the trees takes over.
        if(quiet>.28&&Math.abs(open.turn)<.30||low>2.2){if(step>0)velocity.copy(position).sub(before).divideScalar(step);spent=low>2.2;open=null;approach();}
        bank=T.MathUtils.damp(bank,clamp(swing*.55,-.5,.5),4,dt);
      }else if(landing){
        landingElapsed=Math.min(landing.duration,landingElapsed+step);
        const t=landingElapsed/landing.duration,facing=Math.atan2(-heading.x,-heading.z);landingPosition(landing,t,position);landingPosition(landing,Math.min(1,t+.003),next);
        next.sub(position);if(next.lengthSq()>1e-6)heading.lerp(next.normalize(),1-Math.exp(-dt*5)).normalize();
        arrival=landingPose(landing,landingElapsed);
        // Roll with the curve of the approach, then level the wings to brake.
        const turned=Math.atan2(-heading.x,-heading.z)-facing;swing=T.MathUtils.damp(swing,dt>0?Math.atan2(Math.sin(turned),Math.cos(turned))/dt:0,5,dt);
        bank=T.MathUtils.damp(bank,clamp(swing*.62,-.42,.42)*(1-arrival.flare)*arrival.spread,4,dt);
        // The planned way ends level. The last hops settle onto the ground as it really lies here.
        if(arrival.ground>0){rest=standing(position.x,position.z,Math.atan2(-heading.x,-heading.z));position.y=T.MathUtils.lerp(position.y,rest.y,arrival.ground);}
        if(step>0)velocity.copy(position).sub(before).divideScalar(step);
        if(t===1){
          mode='grounded';heading.y=0;heading.normalize();walk={...createWalkState(Math.atan2(-heading.x,-heading.z)),phase:arrival.phase,gait:arrival.gait,push:arrival.push,bounding:1,stride:HOP_STRIDE,dirX:heading.x,dirZ:heading.z};
          arrival=null;rest=null;groundCameraYaw=walk.yaw+viewLag;viewLag=0;wantsUp=false;
        }
      }
    }else if(mode==='rising'){
      const step=dt*settings.speed;openTime+=step;
      if(spring&&openTime<SPRING_TIME){
        const leap=springFrom(openTime);position.set(spring.from.x-Math.sin(spring.way)*leap.along,spring.from.y+leap.up,spring.from.z-Math.cos(spring.way)*leap.along);heading.set(-Math.sin(spring.way),0,-Math.cos(spring.way));
      }else{
        open??={yaw:spring?.way??walk.yaw,turn:0,...SPRUNG};
        advanceOpen(open,position,wishUp(open,position,right,forward,spring?openTime-SPRING_TIME:9,goal),step);aloft(open);
        quiet=steering?0:quiet+dt;
        if(quiet>.4&&openTime>3){
          goal=joinAt(position,open.yaw,tour);const on=joined(position,open,tour);
          if(on){
            mode='journey';flight=CLIMB_DURATION+on.t*GLIDE_DURATION;glide=createGlideState();glide.steer=on.side;glide.lift=on.height;glide.steerSpeed=-Math.sin(on.veer)*open.speed;
            path.getTangentAt(on.t,next);glide.liftSpeed=clamp(open.climb-next.y*routeSpeed,-6,6);veer=on.veer;joining=true;spring=null;open=null;
          }
        }
        if(step>0)velocity.copy(position).sub(before).divideScalar(step);
      }
      bank=T.MathUtils.damp(bank,clamp((open?.turn??0)*.55,-.5,.5),4,dt);
    }else{
      advanceWalk(walk,position,wantsUp?0:forward,wantsUp?0:right,groundCameraYaw+yaw,dt>0?(tapped?.075:dt*settings.speed):0,mode==='perched',world.walkObstacles,controls.fast);
      heading.set(-Math.sin(walk.yaw),0,-Math.cos(walk.yaw));bank=T.MathUtils.damp(bank,0,8,dt);
      // The hop in progress ends first, so that the leap starts from four standing feet.
      if(wantsUp&&!walk.hopping&&walk.gait<.12)leap();
    }
    const flying=mode==='journey'||mode==='landing'||mode==='rising',sprung=mode==='rising'&&spring?springFrom(openTime):null;
    const walking=mode==='perched'||mode==='grounded',touchdown=arrival?.ground??0;
    glider.group.position.copy(position);glider.group.rotation.set(Math.asin(clamp(heading.y,-1,1))*.55,Math.atan2(-heading.x,-heading.z),0,'YXZ');
    if(departure){
      departureOrientation(flight,authoredFacing);
      glider.group.quaternion.copy(departureFacing).slerp(authoredFacing,smooth(0,.7,flight));
    }else if(mode==='perched'||mode==='grounded')glider.group.rotation.set(walk.pitch,walk.yaw,walk.roll,'YXZ');
    // Nose and shoulders turn into the slide and the climb that steering really makes.
    slip=T.MathUtils.damp(slip,mode==='journey'?glide.steerSpeed*.030:0,5,dt);tilt=T.MathUtils.damp(tilt,mode==='journey'?glide.liftSpeed*.034:0,5,dt);
    if(flying&&!departure){glider.group.rotation.y-=slip;glider.group.rotation.x+=tilt;}
    if(arrival)glider.group.rotation.x*=(1-arrival.flare)*(1-touchdown);
    if(rest){glider.group.rotation.x+=rest.pitch*touchdown;glider.group.rotation.z+=rest.roll*touchdown;}
    if(sprung&&openTime<1.3){authoredFacing.copy(glider.group.quaternion);glider.group.quaternion.copy(departureFacing).slerp(authoredFacing,smooth(.20,1.25,openTime));}
    // The squirrel floats about its path while the view keeps to the path, so the drifting can be seen.
    airy=T.MathUtils.damp(airy,mode==='journey'?smooth(CLIMB_DURATION-.2,CLIMB_DURATION+2.2,flight)*(stillness.matches?.35:1):mode==='landing'?(landing?calmFor(landing.touchdown-landingElapsed):1)*(stillness.matches?.3:.85):mode==='rising'?(spring?smooth(1.4,3.2,openTime):1)*(stillness.matches?.3:.9):0,4,dt);
    if(flying)floating(time.value,airy,air);else Object.assign(air,{side:0,up:0,roll:0,pitch:0,buoy:0});
    if(airy>0&&flying){glider.group.position.x-=heading.z*air.side;glider.group.position.z+=heading.x*air.side;glider.group.position.y+=air.up;glider.group.rotation.x+=air.pitch;}
    const spread=departure?departure.spread:arrival?arrival.spread:sprung?sprung.spread:flying?1:0;
    const restLift=mode==='perched'?.29*(1-walk.gait):departure?.tailLift??sprung?.tailLift??0;
    Object.assign(motion,STILL);motion.buoy=air.buoy;
    if(walking){motion.push=walk.push;motion.lean=walk.lean;motion.turn=walk.turn;motion.aim=walk.aim;motion.stride=walk.stride;motion.bounding=walk.bounding;}
    else if(arrival){motion.push=arrival.push;motion.flare=arrival.flare;motion.sink=arrival.sink;motion.hind=arrival.hind;motion.front=arrival.front;motion.arms=arrival.arms;motion.legs=arrival.legs;}
    else if(departure)departureMotion(departure,motion);
    else if(sprung){motion.leap=sprung.leap;motion.hold=openTime<.95?onGrass:null;}
    const footing=mode==='grounded'||arrival?.near?renderedTerrainHeight:mode==='perched'?runBranchTop:undefined;
    const gait=departure?.gait??arrival?.gait??(walking?walk.gait:0),hopping=walking||arrival!==null,hops=hopping?arrival?.phase??walk.phase:0;
    glider.update(time.value,spread,bank+air.roll,gait,departure?.climbing??0,hopping?hops*(motion.stride||HOP_STRIDE):departure?.travel??0,departure?.ground??sprung?.ground??(walking?1:touchdown),departure?.launch??sprung?.launch??0,restLift,hopping,footing,motion);
    const cameraClimb=departure?smooth(1.4,2.4,flight)*(1-smooth(RELEASE_AT,CLIMB_DURATION+1,flight)):mode==='journey'?1-smooth(RELEASE_AT,CLIMB_DURATION+1,flight):0;
    const headingYaw=Math.atan2(-heading.x,-heading.z),cameraYaw=(walking?groundCameraYaw:headingYaw+viewLag)+yaw+cameraClimb*1.03;
    desiredCamera.set(Math.sin(cameraYaw)*distance,Math.sin(pitch)*distance+1.05,Math.cos(cameraYaw)*distance).add(position);
    desiredCamera.y=Math.max(desiredCamera.y,terrainHeight(desiredCamera.x,desiredCamera.z)+1.3);
    // A hump behind the squirrel lifts the view, so that it never hides the paws.
    if(mode!=='perched'&&mode!=='journey'){
      const feet=position.y-.45;
      for(let u=.18;u<.95;u+=.11){const rise=terrainHeight(T.MathUtils.lerp(position.x,desiredCamera.x,u),T.MathUtils.lerp(position.z,desiredCamera.z,u))+.25-feet;if(rise>0)desiredCamera.y=Math.max(desiredCamera.y,Math.min(feet+rise/u,position.y+distance*.85));}
    }
    // Coming down between the trees, the view passes over a crown rather than through it.
    if(mode==='landing'&&landing)desiredCamera.y=Math.max(desiredCamera.y,overTrees(landing,desiredCamera.x,desiredCamera.z,world.walkObstacles));
    desiredLook.copy(position).addScaledVector(heading,mode==='grounded'?1.6:mode==='landing'?T.MathUtils.lerp(4.3,1.6,touchdown):sprung?T.MathUtils.lerp(1.6,4.3,smooth(.4,2,openTime)):4.3);desiredLook.y+=mode==='grounded'?.55:sprung?T.MathUtils.lerp(.55,1.15,smooth(.4,2,openTime)):flying?1.15:.45;
    if(mode==='perched'){
      desiredLook.x=position.x;desiredLook.z=position.z-5.1;
      // Lift the resting silhouette above the title as the viewport narrows.
      desiredLook.y-=1.85*(1-smooth(.55,1.2,camera.aspect));
    }
    if(cameraClimb){desiredLook.x=T.MathUtils.lerp(desiredLook.x,position.x,cameraClimb);desiredLook.z=T.MathUtils.lerp(desiredLook.z,position.z,cameraClimb);desiredLook.y=T.MathUtils.lerp(desiredLook.y,position.y+1.2,cameraClimb);}
    if(frameCount===0){camera.position.copy(desiredCamera);look.copy(desiredLook);}else{const factor=still?1:1-Math.exp(-Math.max(dt,.001)*5);camera.position.lerp(desiredCamera,factor);look.lerp(desiredLook,factor);}
    camera.lookAt(look);if(watch){camera.position.copy(watch.eye);camera.lookAt(watch.target);}
    sound?.update(!still,()=>{
      ear.setFromMatrixColumn(camera.matrixWorld,0);
      return {time:time.value,mode,night:nightGoal===1,speed:readout().speed,airborne:mode==='landing'?!landing||landingElapsed<landing.touchdown:mode==='rising'?!spring||openTime>=SPRING_TIME:mode==='journey'&&flight>=ALOFT_AT,bank,
        steps:footfalls(departure?START_PHASE+departure.travel/BOUND_STRIDE:arrival?.phase??walk.phase,walking?walk.bounding:1),bark:mode==='perched'||mode==='journey',falls:falls.map(fall=>{
          toFall.copy(fall.point).sub(camera.position);const distance=toFall.length();
          return {distance,width:fall.width,side:toFall.dot(ear)/distance};
        })};
    });
    companion.position.copy(position).lerp(camera.position,.46);companion.position.y+=1.6;
    // Its shadow keeps its strength at the paws and loses it with height.
    const rise=mode==='journey'?smooth(RELEASE_AT,RELEASE_AT+1.4,flight):mode==='landing'?1-touchdown:mode==='rising'?spring?smooth(SPRING_TIME,SPRING_TIME+1.4,openTime):1:0;
    liftShadow(rise,rise>0?shadowFall(glider.group.position,keyDirection,(x,z)=>Math.max(terrainHeight(x,z),SEA.level)):0,dt);followShadow(sun,glider.group.position,keyDirection);
    pressPlants(glider.group);clearing=T.MathUtils.damp(clearing,mode==='grounded'||(mode==='landing'||mode==='rising')&&heightAbove(position)<30?1:0,2.5,dt);clearView(clearing);world.update(time.value);world.updateView(camera.position);
    renderer.info.reset();composer.render();frameCount++;
    if(now-uiTime>180||still){onStatus(readout());uiTime=now;}
    if(!still||night!==nightGoal)raf=requestAnimationFrame(frame);
  }
  function invalidate(){if(ready&&!disposed&&active&&!document.hidden&&!raf)raf=requestAnimationFrame(frame);}
  function aloft(flightNow:OpenFlight){const length=Math.hypot(flightNow.speed,flightNow.climb);heading.set(-Math.sin(flightNow.yaw)*flightNow.speed/length,flightNow.climb/length,-Math.cos(flightNow.yaw)*flightNow.speed/length);}
  function wake(){if(!still)return;still=false;last=0;invalidate();}
  function depart(){
    if(mode!=='perched')return false;Object.assign(departureStart,position);departureFacing.copy(glider.group.quaternion);mode='journey';controls.release();landing=null;arrival=null;flight=0;glide=createGlideState();leftover.set(0,0,0);veer=0;viewLag=0;
    yaw=.10;pitch=.20;distance=9.5;wake();onStatus(readout());invalidate();return true;
  }
  /** From four standing feet, towards the open sky. */
  function leap(){
    wantsUp=false;const way=openWay(position,walk.yaw,world.walkObstacles);spring={from:position.clone(),way};departureFacing.copy(glider.group.quaternion);goal=joinAt(position,way,tour);
    // The view keeps its direction and then swings round behind the squirrel.
    const lag=groundCameraYaw+yaw-.10-way;viewLag=Math.atan2(Math.sin(lag),Math.cos(lag));yaw=.10;
    mode='rising';open=null;openTime=0;quiet=0;landing=null;arrival=null;velocity.set(0,0,0);gust.blow(position);onStatus(readout());
  }
  /** Up again: from the grass with a leap, or out of a landing that has not reached the trees. */
  function rise(){
    if(mode==='grounded'){wantsUp=true;wake();return true;}
    if(mode!=='landing'||heightAbove(position)<13||landing&&landing.touchdown-landingElapsed<2.8)return false;
    open??={yaw:Math.atan2(-heading.x,-heading.z),turn:swing,speed:Math.hypot(velocity.x,velocity.z)||routeSpeed,climb:velocity.y};
    mode='rising';spring=null;landing=null;arrival=null;openTime=0;quiet=0;goal=joinAt(position,open.yaw,tour);onStatus(readout());return true;
  }
  /** Leave with the speed the glide really has, steering included, so nothing jerks when the landing takes over. */
  function approach(){landing=landNearest(position,velocity.lengthSq()>1?velocity:heading.clone().multiplyScalar(routeSpeed),world.walkObstacles,landings);landingElapsed=0;arrival=landingPose(landing,0);}
  function land(){
    if(!readout().canLand)return false;
    open=null;spring=null;approach();swing=0;mode='landing';glide=createGlideState();leftover.set(0,0,0);veer=0;spent=false;
    // The clock runs on: starting it afresh would hold the squirrel still in mid-air for one frame.
    wake();onStatus(readout());invalidate();return true;
  }
  /** Resolves once the light has begun to change; the dusk painting loads the first time it is needed. */
  async function setNight(value:boolean,immediate=false):Promise<void>{
    if(value){
      nightView??=loadNightView().then(map=>{if(disposed){map.dispose();return;}const spare=sky.views.uNightView.value;sky.views.uNightView.value=prepareView(map);renderer.initTexture(map);spare.dispose();});
      try{await nightView;}catch(error){nightView=null;throw error;}
    }
    if(disposed||settings.night!==value)return;
    nightGoal=value?1:0;nightClock=0;if(immediate){night=nightGoal;applyNight();}invalidate();
  }
  canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);pinch=0;},{signal});
  canvas.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);if(!old)return;const dx=e.clientX-old.x,dy=e.clientY-old.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){const [a,b]=[...pointers.values()];const d=Math.hypot(a!.x-b!.x,a!.y-b!.y);if(pinch>0)distance=clamp(distance*pinch/d,5,30);pinch=d;}
    else{yaw-=dx*.004;pitch=clamp(pitch+dy*.003,-.28,.9);sinceLook=0;}invalidate();
  },{signal});
  const release=(e:PointerEvent)=>{pointers.delete(e.pointerId);pinch=0;};
  canvas.addEventListener('pointerup',release,{signal});canvas.addEventListener('pointercancel',release,{signal});canvas.addEventListener('lostpointercapture',release,{signal});
  canvas.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.001),5,30);invalidate();},{passive:false,signal});
  const letGo=()=>{controls.release();pointers.clear();pinch=0;};
  addEventListener('blur',letGo,{signal});
  document.addEventListener('visibilitychange',()=>{letGo();last=0;if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else invalidate();},{signal});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;if(raf)cancelAnimationFrame(raf);raf=0;onError('The graphics connection was interrupted. Reload to return to the valley.');},{signal});
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
  onLoad('Letting the light in…');resize();applyNight();if(settings.night)await setNight(true,true).catch(()=>{settings.night=false;});
  // Prepare programs before removing the loading state; first interaction cannot trigger a shader-compilation wall.
  glider.group.position.copy(position);camera.position.set(3,84,75);camera.lookAt(0,79,50);
  landNearest(LAUNCH,{x:0,y:-1,z:-routeSpeed},world.walkObstacles,landings);
  await warm(renderer,scene,camera,composer.renderTarget2);composer.render();frameCount=0;ready=true;invalidate();
  function dispose(){
    if(disposed)return;disposed=true;eventAbort.abort();resizeObserver.disconnect();if(raf)cancelAnimationFrame(raf);raf=0;
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
    scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.LineSegments){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});
    for(const m of materials){for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);m.dispose();}
    for(const value of [...Object.values(assets),assets.local.flowers,sky.views.uDayView.value,sky.views.uNightView.value,mood.uGlow.value])if(value instanceof T.Texture)textures.add(value);
    for(const model of Object.values(assets.local.models))model.traverse(o=>{if(o instanceof T.Mesh)geometries.add(o.geometry);});
    world.dispose();surroundings.dispose();
    textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());waterfalls.dispose();glider.dispose();composer.passes.forEach(p=>p.dispose());composer.dispose();renderer.dispose();
  }
  return {depart,rise,land,wake,setNight,invalidate,dispose,
    /** Development only: join the guided flight at a given second, or watch from a fixed place. */
    seek(at:number,eye?:[number,number,number],target?:[number,number,number]){watch=eye&&target?{eye:new T.Vector3(...eye),target:new T.Vector3(...target)}:null;Object.assign(departureStart,PERCH);landing=null;arrival=null;open=null;spring=null;leftover.set(0,0,0);veer=0;viewLag=0;still=false;mode='journey';flight=at;glide=createGlideState();velocity.set(0,0,0);yaw=.10;pitch=.20;distance=9.5;frameCount=0;invalidate();},
    setActive(value:boolean){active=value;controls.release();last=0;if(!value&&raf){cancelAnimationFrame(raf);raf=0;}if(value)invalidate();},
    async snapshot():Promise<Blob>{composer.render();return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('The image could not be saved.')),'image/png'));},
    diagnostics(){return {ready,frame:frameCount,time:time.value,pending:raf!==0,mode,flying:mode!=='perched'&&mode!=='grounded',flight,open:open?{...open}:null,openTime,yaw,pitch,landings:landings.length,above:heightAbove(position),steer:glide.steer,lift:glide.lift,shown:glider.group.position.toArray(),walking:{...walk},landing:landing?{elapsed:landingElapsed,duration:landing.duration,name:landing.name,target:landing.end}:null,clearance:position.y-terrainHeight(position.x,position.z),position:position.toArray(),camera:camera.position.toArray(),obstacles:world.walkObstacles,night,trees:world.trees,lanterns:world.lanterns,grove:world.groveCounts(),flowers:world.flowerCounts(),localScenery:world.localCounts(),waterfalls:waterfalls.count,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,canvas:[canvas.width,canvas.height]};}
  };
}
