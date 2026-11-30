import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';

// Compose all 3D layers in linear HDR before a single sensor/output chain.
class HeldLayersPass extends Pass {
 constructor(){super();this.needsSwap=false;this.draw=null;}
 render(renderer,writeBuffer,readBuffer){renderer.setRenderTarget(readBuffer);this.draw?.();}
}
export class NightVision {
 constructor(renderer){
  this.renderer=renderer;this.composer=new EffectComposer(renderer);
  this.worldPass=new RenderPass(null,null);this.composer.addPass(this.worldPass);
  this.layersPass=new HeldLayersPass();this.composer.addPass(this.layersPass);this.enabled=true;
  this.sensor=new ShaderPass({uniforms:{tDiffuse:{value:null},amount:{value:0},brightness:{value:1},clock:{value:0},grain:{value:.001},resolution:{value:new THREE.Vector2(1280,800)}},
   vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
   fragmentShader:`uniform sampler2D tDiffuse; uniform float amount; uniform float brightness; uniform float clock; uniform float grain; uniform vec2 resolution; varying vec2 vUv;
    void main(){vec4 source=texture2D(tDiffuse,vUv);float light=dot(source.rgb,vec3(.2126,.7152,.0722));
    float signal=max(light-.002,0.0)*2.3;
    float gain=pow(signal/(.32+signal),1.15);
    float vignette=1.0-.42*smoothstep(.15,.72,distance(vUv,vec2(.5)));
    // Soft shoulder and display-brightness compensation preserve pale wall detail.
    // Dark distance stays dark instead of being lifted by a house-wide floodlight.
    float exposure=1.0/pow(max(brightness,1.0),1.0);
    float noise=fract(sin(dot(floor(vUv*resolution)+floor(clock*18.0),vec2(12.9898,78.233)))*43758.5453)-.5;
    vec3 vision=(vec3(.18,.32,.145)*gain+vec3(.001,.002,.0008)+noise*grain)*vignette*exposure;
    vision=max(vision,vec3(0.0));
    gl_FragColor=vec4(mix(source.rgb,vision,amount),source.a);}`});
  this.composer.addPass(this.sensor);
  this.output=new OutputPass();this.composer.addPass(this.output);
  this.sensorLight=new THREE.AmbientLight(0xffffff,.07);
  // Camera IR illumination has a finite range and no hard cone or visible lamp.
  this.infrared=new THREE.PointLight(0xffffff,8,14,1.8);
  this.heldInfrared=new THREE.PointLight(0xffffff,.22,3,1.8);
  this.infrared.name='night-vision IR';this.heldInfrared.name='held night-vision IR';
 }
 resize(width,height){this.composer.setPixelRatio(this.renderer.getPixelRatio());this.composer.setSize(width,height);this.sensor.uniforms.resolution.value.set(width,height);}
 render(scene,camera,amount,{viewmodels=null,renderOverlay=null,brightness=1,reducedEffects=true}={}){
  amount=this.enabled?THREE.MathUtils.clamp(amount,0,1):0;
  if(this.sensorLight.parent!==scene)scene.add(this.sensorLight);
  this.sensorLight.visible=amount>0;this.sensorLight.intensity=.07*amount;
  if(this.infrared.parent!==scene)scene.add(this.infrared);
  this.infrared.position.copy(camera.position);this.infrared.visible=amount>0;this.infrared.intensity=8*amount;
  if(viewmodels?.scene&&this.heldInfrared.parent!==viewmodels.scene)viewmodels.scene.add(this.heldInfrared);
  this.heldInfrared.visible=amount>0;this.heldInfrared.intensity=.22*amount;
  viewmodels?.syncLighting(scene,camera);
  const draw=()=>{viewmodels?.render(this.renderer);renderOverlay?.(this.renderer);};
  if(amount<=0){this.renderer.render(scene,camera);draw();return;}
  this.worldPass.scene=scene;this.worldPass.camera=camera;
  this.layersPass.draw=draw;
  this.sensor.uniforms.amount.value=THREE.MathUtils.smoothstep(amount,0,1);
  this.sensor.uniforms.brightness.value=brightness;
  this.sensor.uniforms.clock.value=reducedEffects ? 0 : performance.now()/1000;
  this.sensor.uniforms.grain.value=reducedEffects ? .0015 : .004;
  try{this.composer.render();}finally{this.layersPass.draw=null;}
 }
 dispose(){this.composer.dispose();this.sensor.dispose();this.output.dispose();this.sensorLight.removeFromParent();this.infrared.removeFromParent();this.heldInfrared.removeFromParent();}
}
