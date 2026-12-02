import {InteractionHighlight} from './highlight.js';
import { ItemInspectionSystem } from './item-inspection-system.js';
import { PROLOGUE } from '../story/config.js';
export class InteractionSystem {
    constructor(game) {
        this.game = game; this.highlight=new InteractionHighlight(); this.inspection = new ItemInspectionSystem(game, { onEnd: reason => this.finishReading(reason), onViewChange: () => this.showInspection() }); this.inspector = this.inspection.inspector; this.drag = null;
        game.canvas.addEventListener('pointerdown', e => { if (!this.canInspect()) return; if (e.button === 2) { this.inspection.resetView(); e.preventDefault(); return; } if (!this.textReading && e.button === 0) { this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; game.canvas.setPointerCapture(e.pointerId); e.preventDefault(); } });
        game.canvas.addEventListener('pointermove', e => { if (!this.drag || !this.canInspect()) return; this.inspection.rotate(e.clientX - this.drag.x, e.clientY - this.drag.y); this.drag.x = e.clientX; this.drag.y = e.clientY; });
        const end = e => { if (this.drag?.id === e.pointerId) this.stopDrag(); }; game.canvas.addEventListener('pointerup', end); game.canvas.addEventListener('pointercancel', end);
        game.canvas.addEventListener('wheel', e => { if (this.canInspect() && !this.textReading) { e.preventDefault(); this.inspection.zoom(Math.exp(-e.deltaY * .001)); } }, { passive: false });
        window.addEventListener('keydown', e => {
            if (!this.canInspect() || game.input?.capture || e.altKey || e.ctrlKey || e.metaKey) return;
            const keys = { ArrowLeft: () => this.inspection.rotate(-12, 0), ArrowRight: () => this.inspection.rotate(12, 0), ArrowUp: () => this.inspection.rotate(0, -12), ArrowDown: () => this.inspection.rotate(0, 12), Equal: () => this.inspection.zoom(1.1), Minus: () => this.inspection.zoom(1 / 1.1), KeyR: () => { if (!e.repeat) this.inspection.toggleReading(); } };
            if (keys[e.code]) { e.preventDefault(); e.stopImmediatePropagation(); keys[e.code](); }
        }, true);
        window.addEventListener('blur', () => this.stopDrag());
    }
    get textReading() { return this.inspection.mode === 'reading'; }
    stopDrag() { if (this.drag && this.game.canvas.hasPointerCapture(this.drag.id)) this.game.canvas.releasePointerCapture(this.drag.id); this.drag = null; }
    canInspect() { return this.inspector.state === 'holding' && !this.game.paused && !document.hidden && !this.game.gate.reasons.has('settings'); }
    bindWorld(world) { this.highlight.clear();this.inspection.bindWorld(world); }
    update(dt) { this.inspection.update(dt);this.highlight.update(this.game); }
    render(renderer) { this.inspection.render(renderer); }
    cancelInspection(reason = 'scene_change') {
        this.inspection.cancel(reason); this.stopDrag(); if (this.game.gate.reasons.has('reading')) { this.game.ui.hide(); this.game.gate.unlock('reading'); } this.game.readingId = null;
    }
    prompt(object) {
        if (!object) return ''; const g = this.game, id = object.userData.id;
        this.inspection.discover(id);
        if (id === 'phone' && g.state.phoneRinging && g.state.stage === 'rental_free') return object.userData.label;
        const item = this.inspection.items.get(id); return item ? (g.recording ? '放下摄像机后检视' : `检视${item.name}`) : object.userData.label || '';
    }
    registerItem(config) { return this.inspection.register(config); }
    beginItem(id) {
        if (!this.inspection.begin(id)) { if (this.game.recording) this.game.ui.speak('先放下摄像机再查看物品。', 2); return false; }
        if (this.inspection.active) { this.game.readingId = id; this.showInspection(); } return true;
    }

    use() {
        const g = this.game; if (!g.gate.act) return; if (g.state.stage === 'seated_ready') { g.story.stand(); return; } if (g.gate.mode !== 'free') return; const obj = g.player.target(g.world); if (!obj) return; const id = obj.userData.id;
        if (id === 'phone' && g.state.scene === 'rental') { if (g.state.phoneRinging && g.state.stage === 'rental_free') g.story.phone(); else if (this.inspection.items.has(id)) this.beginItem(id); else g.ui.speak('暂时没有新的消息。', 2); return; }
        if (this.inspection.items.has(id) && id !== 'computer') { if (PROLOGUE.documents[id]) this.document(id); else this.beginItem(id); return; }
        if (g.state.scene === 'house') { this.house(obj); return; }

        if (id.endsWith('Door')) { if (!g.world.toggleDoor(id, g.camera.position)) g.ui.speak('往后站一点，再开关门。', 2); else g.audio.play('door'); return; }
        if (PROLOGUE.documents[id]) { this.document(id); return; }
        if (id === 'phone') { if (g.state.phoneRinging && g.state.stage === 'rental_free') g.story.phone(); else g.ui.speak('暂时没有新的消息。', 2); return; }
        if (id === 'rentalExit') { if (g.state.stage === 'phone_done') g.story.travel(); else g.ui.speak('先看看有没有新的消息。', 2); return; }
        if (id === 'houseEntrance') { if (g.state.stage === 'equipped') g.story.enterHouse(); return; }
        if (id === 'toilet' || id === 'sink') { g.story.livingAction(id); return; }
        if (id === 'computer') { g.story.sitAtComputer(); return; }
    }
    house(obj) {
        const g = this.game, id = obj.userData.id;
        if (obj.userData.offering) { g.survival.escape.insert(obj.userData.offering); return; }
        if (obj.userData.hidingSpot) { g.survival.space.enterCloset(obj.userData.hidingSpot); return; }
        if (obj.userData.spawnId) { g.survival.pickup(obj.userData.spawnId); return; }
        if (obj.userData.door) { if (g.world.toggleDoor(id, g.camera.position)) g.audio.play('door'); return; }
        if (id === 'houseExit') { g.houseStory.exit(); return; }
        if (id.endsWith('Toilet')) { const lines = ['……居然忘了这里没水，我不该在这里上厕所的。', '不能再在这里上厕所了，真的很臭。', '这个房子里没水，我还是忍一忍吧。']; const n = g.state.toiletUses || 0; if (n >= 2) { g.ui.speak(lines[2], 5); return; } g.setCameraMode(false); const fade = document.querySelector('#fade'); g.story.sequence([{ duration: .3, update: t => fade.style.opacity = t }, { duration: 1.6, start: () => g.audio.play('restroom') }, { duration: .4, update: t => fade.style.opacity = 1 - t }], () => { g.state.toiletUses = n + 1; g.ui.speak(lines[n], 5); g.save('house_entered'); }); return; }
        if (id.endsWith('Sink')) { g.ui.speak('没有水。', 3); return; }
        if (id === 'lightSwitch') { g.ui.speak('这里已经断电了。', 3); return; }
        if (obj.userData.description) g.ui.speak(obj.userData.description, 5);
    }
    closeDocument() {
        if (this.inspection.active) { const reading = this.textReading; if (this.inspection.escape() && !reading) { this.game.ui.hide(); this.stopDrag(); } return; } this.finishReading();
    }
    finishReading(reason = 'returned') { const g = this.game; g.ui.hide(); g.readingId = null; g.gate.unlock('reading'); g.input?.keys.clear(); this.stopDrag(); if (!['scene_change', 'cancelled'].includes(reason) && g.session && !g.paused && !g.menuVisible) g.requestPointer(); }
    // Backwards-compatible entry point; a registered item's configuration wins.
    inspectItem(object, options = {}) {
        const id = options.id || object.userData.id || `runtime-${object.uuid}`;
        if (!this.inspection.items.has(id)) this.registerItem({ ...options, id, model: object, name: options.title || object.userData.label || '物品', rotation: options.rotation || object.userData.inspection?.rotation || [0, 0, 0] });
        if (this.inspection.items.get(id).model !== object) return false;
        return this.beginItem(id);
    }
    showInspection() {
        const g = this.game, item = this.inspection.active; if (!item || this.inspector.state === 'returning') return;
        const hints = this.textReading ? 'R / Esc 返回检视' : `${item.allowRotation ? '左键拖动旋转 · ' : ''}滚轮拉近 / 拉远 · 右键复位${item.allowReading ? ' · R 阅读' : ''} · Esc 放回`;
        g.ui.show(`<section class="inspection-toolbar" aria-label="物品检视"><strong id="inspection-title"></strong><span>${hints}</span><div class="inspection-buttons">${item.allowRotation ? '<button id="inspect-left" aria-label="向左旋转">↶</button><button id="inspect-right" aria-label="向右旋转">↷</button>' : ''}<button id="inspect-out" aria-label="拉远">－</button><button id="inspect-in" aria-label="拉近">＋</button><button id="inspect-reset">复位</button>${item.allowReading ? `<button id="inspect-read" aria-expanded="${this.textReading}">${this.textReading ? '返回物品' : '文字阅读'}</button>` : ''}<button id="close-read">放回原位</button></div></section><article id="inspection-text" class="paper ${item.type === 'document' && item.id === 'record' ? 'newspaper' : ''}" ${this.textReading ? '' : 'hidden'}><h2></h2><p></p>${item.backText ? '<h3>背面文字</h3><p id="inspection-back-text"></p>' : ''}</article>`, 'inspection');
        document.querySelector('#inspection-title').textContent = item.name; document.querySelector('#inspection-text h2').textContent = item.title || item.name; document.querySelector('#inspection-text p').textContent = item.text;
        if(item.emphasis?.length){const paragraph=document.querySelector('#inspection-text p');paragraph.replaceChildren();let rest=item.text;while(rest){let match=null,index=rest.length;for(const phrase of item.emphasis){const at=rest.indexOf(phrase);if(at>=0&&at<index){index=at;match=phrase;}}if(!match){paragraph.append(document.createTextNode(rest));break;}paragraph.append(document.createTextNode(rest.slice(0,index)));const mark=document.createElement('span');mark.style.color='#a12a20';mark.textContent=match;paragraph.append(mark);rest=rest.slice(index+match.length);}}
        const back = document.querySelector('#inspection-back-text'); if (back) back.textContent = item.backText;
        g.ui.on('inspect-read', () => this.inspection.toggleReading()); g.ui.on('inspect-reset', () => this.inspection.resetView()); g.ui.on('inspect-in', () => this.inspection.zoom(1.12)); g.ui.on('inspect-out', () => this.inspection.zoom(1 / 1.12));
        g.ui.on('inspect-left', () => this.inspection.rotate(-24, 0)); g.ui.on('inspect-right', () => this.inspection.rotate(24, 0)); g.ui.on('close-read', () => { if (this.inspection.close()) { g.ui.hide(); this.stopDrag(); } });
    }
    resumeDocument() { if (this.inspection.active) { if (this.inspector.state === 'returning') this.game.ui.hide(); else this.showInspection(); } else this.document(this.game.readingId); }
    document(id) {
        const g = this.game, doc = PROLOGUE.documents[id]; if (!doc || this.inspector.active) return; let opened = false;
        if (this.inspection.items.has(id)) opened = this.beginItem(id);
        else { g.readingId = id; g.gate.lock('reading'); g.releasePointer(); g.input.keys.clear(); g.ui.show(`<article class="paper ${id === 'record' ? 'newspaper' : ''}"><h2>${doc.title}</h2><p>${doc.text.replaceAll('\n', '<br>')}</p><button id="close-read">Esc · 放下</button></article>`, 'reading'); g.ui.on('close-read', () => this.closeDocument()); opened = true; }
        // Preserve the original trigger: these flags were written on document open,
        // not after an inferred or newly introduced reading-completion event.
        if (opened && g.state) { g.state.interactions = [...new Set([...g.state.interactions, id])]; g.state.readInfo = [...new Set([...g.state.readInfo, id])]; }
    }
}
