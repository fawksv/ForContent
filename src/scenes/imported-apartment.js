import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APARTMENT as layout } from './apartment-layout.js';
import { buildApartmentCollision } from './apartment-collision.js';
import { makeDoor, toggleDoor, updateDoors } from './doors.js';
import { createPaperDocument } from './paper-document.js';
import { PROLOGUE } from '../story/config.js';

const files = { apartment: '/assets/models/apartment.glb', phone: '/assets/models/apple_iphone_18_pro_max_black.glb' };
const buffers = new Map();
async function loadModel(url) {
    if (!buffers.has(url)) buffers.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); }).catch(e => { buffers.delete(url); throw e; }));
    return (await new GLTFLoader().parseAsync(await buffers.get(url), '/assets/models/')).scene;
}
function disposeObject(root) {
    const geometries = new Set(), materials = new Set(), textures = new Set();
    root.traverse(o => { if (o.geometry) geometries.add(o.geometry); for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) { materials.add(m); for (const v of Object.values(m)) if (v?.isTexture) textures.add(v); } });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => { if (!t.userData.external) t.dispose(); });
}
function prepare(root) { root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }
function fitProp(model, width, position, rotation = 0) {
    const holder = new THREE.Group(); holder.add(model); model.rotation.y = rotation;
    const bounds = new THREE.Box3().setFromObject(holder), size = bounds.getSize(new THREE.Vector3());
    model.scale.multiplyScalar(width / size.x); bounds.setFromObject(holder);
    model.position.sub(new THREE.Vector3((bounds.min.x + bounds.max.x) / 2, bounds.min.y, (bounds.min.z + bounds.max.z) / 2));
    holder.position.set(...position); prepare(holder); return holder;
}
function cutBakedDoors(root) {
    const volumes = layout.doorCutouts.map(v => new THREE.Box3(new THREE.Vector3(...v.min), new THREE.Vector3(...v.max)));
    let removed = 0; root.updateMatrixWorld(true);
    root.traverse(o => {
        if (!o.isMesh) return; const g = o.geometry, p = g.attributes.position, idx = g.index, kept = [];
        for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
            const indices = [0, 1, 2].map(k => idx ? idx.getX(i + k) : i + k), vs = indices.map(k => new THREE.Vector3().fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld));
            if (volumes.some(b => vs.every(v => b.containsPoint(v)))) removed++; else kept.push(...indices);
        }
        if (kept.length !== (idx?.count ?? p.count)) { const copy = g.clone(); copy.setIndex(kept); o.geometry = copy; g.dispose(); }
    }); return removed;
}
export function createImportedApartment(dashboard, { loadAssets = true } = {}) {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02040a);
    // Night interior: warm room lamps, weak moonlight and a dark backdrop.
    scene.add(new THREE.HemisphereLight(0x8794a3, 0x211c17, .30));
    const moon = new THREE.DirectionalLight(0xacc9ed, .22); moon.position.set(-1, 9, 3); moon.target.position.set(-7, 0, 8); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: .1, far: 30 }); moon.shadow.normalBias = .025; scene.add(moon, moon.target);
    // One ceiling lamp per room, plus one in the corridor. Living and dining
    // keep their existing positions; output is gently raised from 2.4 to 2.8.
    for (const [id, x, z] of [['bedroom', -11.2, 4.7], ['corridor', -7.4, 8.6], ['living', -2, 5], ['dining', -2, 11], ['bathroom', -7.4, 12]]) {
        const light = new THREE.PointLight(0xffe3be, 2.8, 7, 2);
        light.name = `apartment-light-${id}`;
        light.position.set(x * layout.propScale, 2.6 * layout.propScale, z * layout.propScale);
        scene.add(light);
        const fixture = new THREE.Mesh(
            new THREE.CylinderGeometry(.23 * layout.propScale, .23 * layout.propScale, .075 * layout.propScale, 32),
            new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xffe3be, emissiveIntensity: 1.1, roughness: .65 }),
        );
        fixture.name = `apartment-ceiling-lamp-${id}`;
        fixture.position.set(light.position.x, 2.94 * layout.propScale, light.position.z);
        scene.add(fixture);
    }
    const props = new THREE.Group(), regions = new THREE.Group(); scene.add(props, regions);
    const interactables = [], doors = [], arrows = new Map(), walls = [];
    let disposed = false, collision = null, debugGroup = null, debugVisible = false;
    const region = (id, label, position, size, visual = false) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color: id === 'bill' ? 0xd8c8a8 : 0xe1dbc8, transparent: !visual, opacity: visual ? 1 : 0, depthWrite: visual }));
        mesh.position.set(...position); mesh.userData = { id, label, interactionRegion: true }; regions.add(mesh); interactables.push(mesh); return mesh;
    };
    const inspectables = new Map(), inspectionItems = [];
    for (const [id, a] of Object.entries(layout.anchors)) {
        const target = region(id, a.label, a.position, a.size);
        if (PROLOGUE.documents[id]) {
            const paper = createPaperDocument(id, PROLOGUE.documents[id], { width: id === 'record' ? .29 : .21, height: id === 'record' ? .37 : .297, label: a.label, angle: id === 'record' ? -.045 : .07 }); target.add(paper);
            paper.userData = { id, label: a.label }; inspectables.set(id, paper);
            inspectionItems.push({ id, name: id === 'record' ? '新闻报纸' : '逾期账单', title: PROLOGUE.documents[id].title, type: 'document', model: paper, text: PROLOGUE.documents[id].text, rotation: [Math.PI / 2, 0, 0], interactionRange: 2.6, isStoryClue: id === 'record' });
        }
    }
    const phone = region('phone', '拿起手机', layout.phone, [.12, .025, .23]);
    const phoneArt = new THREE.Group(); phone.add(phoneArt);
    phoneArt.rotation.y = layout.phoneYaw;
    phoneArt.userData = { id: 'phone', label: '看看手机' }; inspectables.set('phone', phoneArt);
    inspectionItems.push({ id: 'phone', name: '手机', type: 'device', model: phoneArt, rotation: [Math.PI / 2, 0, 0], allowReading: false, interactionRange: 2.6, canInspect: game => !game.state.phoneRinging && ['rental_free', 'phone_done'].includes(game.state.stage) });
    const monitor = new THREE.Mesh(new THREE.PlaneGeometry(layout.screen.width, layout.screen.height), new THREE.MeshBasicMaterial({ map: dashboard.texture, toneMapped: false }));
    monitor.position.set(...layout.screen.position); monitor.up.set(...layout.screen.up); monitor.lookAt(monitor.position.clone().add(new THREE.Vector3(...layout.screen.normal))); monitor.userData = { id: 'computer', label: '查看电脑' }; monitor.name = 'laptop-dashboard'; props.add(monitor); interactables.push(monitor);
    const screen = { ...layout.screen, position: new THREE.Vector3(...layout.screen.position), normal: new THREE.Vector3(...layout.screen.normal) };
    // The dashboard owns this texture and survives scene changes.
    dashboard.texture.userData.external = true;
    for (const d of layout.doors) { const door = makeDoor(props, d); door.clearance = (d.glass ? .65 : 1.6) * layout.propScale; if (d.initialOpen) { door.angle = door.target = door.swing; door.pivot.rotation.y = door.base + door.angle; door.pivot.updateMatrixWorld(true); door.box.setFromObject(door.mesh); } if (d.glass) { door.mesh.material.dispose(); door.mesh.material = new THREE.MeshPhysicalMaterial({ color: 0xb8cbd0, roughness: .18, transparent: true, opacity: .32, metalness: .1 }); } doors.push(door); door.pivot.traverse(o => { if (o.isMesh) interactables.push(o); }); }
    for (const [id, pos] of [['phone', [layout.phone[0], 1.5, layout.phone[2]]], ['rentalExit', [-3.55, 2.65, 13.5].map(v => v * layout.propScale)]]) {
        const group = new THREE.Group(), mesh = new THREE.Mesh(new THREE.ConeGeometry(.085, .22, 4), new THREE.MeshBasicMaterial({ color: 0xd7e7a4 })); mesh.rotation.z = Math.PI; group.add(mesh); group.position.set(...pos); group.visible = false; group.traverse(o => o.userData.ignoreRay = true); scene.add(group); arrows.set(id, { group, base: pos[1] });
    }
    const world = {
        kind: 'rental', assetMode: 'imported', scene, walls, interactables, inspectables, inspectionItems, doors, arrows, phone, monitor, screen, seatLabel: '从坐垫上起身', rooms: layout.rooms, spawn: [...layout.spawn], seated: [...layout.seated], stand: [...layout.spawn], assetStatus: 'loading', assetError: null, assetAudit: null,
        getColliders() { return [...walls, ...doors.map(d => d.box)]; },
        blocked(x, z, feet, radius) { return !collision || collision.blocked(x, z, radius); },
        groundHeight(x, z) { return collision?.groundHeight(x, z) ?? null; },
        toggleDoor(id, player) { return toggleDoor(doors, id, player); },
        guide(id) { for (const [key, a] of arrows) a.group.visible = key === id; },
        setScreenTexture(texture) { monitor.material.map = texture; texture.userData.external = true; monitor.material.needsUpdate = true; },
        setDebug(visible) {
            debugVisible = visible; if (!collision) return; if (!debugGroup) {
                debugGroup = new THREE.Group(); debugGroup.name = 'development overlays'; scene.add(debugGroup);
                if (collision) debugGroup.add(new THREE.LineSegments(collision.debugGeometry(), new THREE.LineBasicMaterial({ color: 0x37e4ff, transparent: true, opacity: .4 })));
                for (const d of doors) debugGroup.add(new THREE.Box3Helper(d.box, 0x37e4ff));
                for (const o of interactables) debugGroup.add(new THREE.BoxHelper(o, 0xffd65a));
                for (const a of arrows.values()) debugGroup.add(new THREE.BoxHelper(a.group, 0xff5cb8));
                for (const position of [world.spawn, world.seated]) { const marker = new THREE.AxesHelper(.45); marker.position.set(...position); debugGroup.add(marker); }
                debugGroup.traverse(o => o.userData.ignoreRay = true);
            } debugGroup.visible = visible;
        },
        update(dt, player, time) { updateDoors(doors, dt, player); for (const a of arrows.values()) a.group.position.y = a.base + Math.sin(time * 2.8) * .06; if (debugVisible) debugGroup?.traverse(o => { if (o.type === 'BoxHelper') o.update(); }); },
        dispose() { disposed = true; disposeObject(scene); },
    };
    world.ready = loadAssets ? (async () => {
        const results = await Promise.allSettled(Object.values(files).map(loadModel));
        if (disposed) { for (const r of results) if (r.status === 'fulfilled') disposeObject(r.value); return world; }
        if (results.some(r => r.status === 'rejected')) { for (const r of results) if (r.status === 'fulfilled') disposeObject(r.value); throw new Error(results.filter(r => r.status === 'rejected').map(r => r.reason.message).join('; ')); }
        const [apartment, phoneModel] = results.map(r => r.value);
        apartment.name = 'Home - P3 (source materials)'; apartment.scale.setScalar(layout.scale); apartment.position.set(...layout.offset); prepare(apartment); scene.add(apartment);
        const removedDoorTriangles = cutBakedDoors(apartment);
        collision = buildApartmentCollision(apartment);
        phoneModel.rotation.x = -Math.PI / 2;
        const phoneProp = fitProp(phoneModel, .115 * layout.propScale, [0, -.012 * layout.propScale, 0]); phoneArt.add(phoneProp);
        // The source is an open-top architectural model. A separate ceiling closes
        // the interior without editing the supplied walls, furniture or textures.
        const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(13.5 * layout.propScale, 13.4 * layout.propScale), new THREE.MeshStandardMaterial({ color: 0xe3e0d9, roughness: .95, side: THREE.DoubleSide })); ceiling.rotation.x = Math.PI / 2; ceiling.position.set(-6.55 * layout.propScale, 2.99 * layout.propScale, 7.35 * layout.propScale); ceiling.receiveShadow = true; props.add(ceiling);
        world.assetAudit = { triangles: collision.triangles, collisionCells: collision.boxes.length, removedDoorTriangles, bounds: new THREE.Box3().setFromObject(apartment) };
        world.assetStatus = 'ready'; if (debugVisible) world.setDebug(true); return world;
    })().catch(e => { if (!disposed) { world.assetStatus = 'error'; world.assetError = e.message; console.error('公寓资源加载失败', e); } return world; }) : Promise.resolve(world);
    return world;
}
