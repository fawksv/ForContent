import * as THREE from 'three';
import {UI_FONT} from './typography.js';
import { CommentFeed } from './comments.js';
import { createThumbnail } from './thumbnails.js';
export class Dashboard {
    constructor() { this.canvas = document.createElement('canvas'); this.canvas.width = 3200; this.canvas.height = 1800; this.ctx = this.canvas.getContext('2d'); this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8; this.thumbnails = [0, 1, 2].map(createThumbnail); this.feed = new CommentFeed(); this.time = 0; this.refresh = 0; this.refreshCount = 0; this.reset(); }
    reset() { this.messages = []; this.notification = false; this.chatOpen = false; this.cursorProgress = 0; this.feed = new CommentFeed(); this.draw(); }
    addMessage(text) { this.messages.push(text); this.draw(); }
    update(dt) { this.time += dt; this.feed.update(dt, { spawn: !this.chatOpen && !this.notification }); this.refresh += dt; if (this.refresh > 1 / 12) { this.refresh = 0; this.refreshCount = Math.floor(this.time / 4); this.draw(); } }
    draw() {
        const c = this.ctx; c.setTransform(2, 0, 0, 2, 0, 0); const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); }; const text = (t, x, y, size = 20, color = '#292a30', weight = 'normal') => { c.fillStyle = color; c.font = `${weight} ${size}px ${UI_FONT}`; c.fillText(t, x, y); };
        rect(0, 0, 1600, 900, '#f6f6f7'); rect(0, 0, 1600, 76, '#fff'); rect(0, 75, 1600, 1, '#ddd'); rect(0, 76, 470, 824, '#fff'); rect(470, 76, 1, 824, '#ddd');
        rect(38, 25, 38, 27, '#e63232'); text('▶', 47, 46, 20, '#fff'); text('FRAME', 90, 47, 27, '#222', 'bold'); text('STUDIO', 195, 47, 17, '#777'); rect(600, 20, 540, 37, '#f3f3f4'); text('⌕  搜索频道内容', 620, 45, 16, '#999'); text('创建  ＋', 1400, 47, 17);
        rect(58, 120, 85, 85, '#f3c449'); text('FC', 77, 175, 30, '#fff', 'bold'); text('你的频道', 58, 238, 16, '#888'); text('恐怖探险频道', 58, 272, 25, '#222', 'bold'); text('设置', 60, 835, 18, '#888');
        text('频道数据分析', 560, 136, 30, '#222', 'bold'); text('过去 28 天', 1370, 135, 17, '#777'); text('最近的表现低于往常。', 535, 177, 18, '#777');
        [['视频观看次数', (12408 + this.refreshCount * 3).toLocaleString(), '↓ 82.6%'], ['订阅人数', '86,219', '↓ 2,146'], ['估算收入', '$ 43.18', '↓ 91.2%']].forEach((a, i) => { const x = 535 + i * 337; rect(x, 211, 316, 139, '#fff'); text(a[0], x + 24, 247, 17, '#777'); text(a[1], x + 24, 295, 34, '#222', 'bold'); text(a[2] + '  与上一周期相比', x + 24, 326, 14, '#c24037'); });
        rect(535, 379, 990, 240, '#fff'); text('观看次数', 560, 414, 18, '#555'); for (let i = 0; i < 4; i++)rect(560, 446 + i * 42, 935, 1, '#ececee'); c.beginPath();[25, 40, 34, 72, 61, 89, 81, 115, 111, 130, 125, 137, 140, 146, 144, 151].forEach((v, i) => { const x = 560 + i * 62, y = 438 + v; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.strokeStyle = '#e74343'; c.lineWidth = 3; c.stroke(); text('28 天前', 560, 610, 13, '#999'); text('今天', 1450, 610, 13, '#999');
        text('最新内容', 535, 651, 23, '#222', 'bold');['废弃旅馆 · 深夜调查', '旧住宅 · 一个人的走廊', '回访 · 门后的凶杀案'].forEach((t, i) => { const x = 535 + i * 337; rect(x, 666, 316, 225, '#fff'); c.drawImage(this.thumbnails[i], x, 666, 316, 178); rect(x + 263, 817, 45, 21, '#000b'); text(['24:48', '23:16', '16:08'][i], x + 267, 833, 12, '#fff'); text(t, x + 10, 866, 18, '#252930', 'bold'); text(`${1204 - i * 237 + this.refreshCount} 次观看`, x + 10, 886, 13, '#777'); text('↓ 低于平常', x + 220, 886, 13, '#c14a42'); });
        text('曾经的热门：废弃旅馆初访 · 128万次观看', 770, 651, 15, '#8c6c22');
        this.feed.active.forEach((item, i) => { const age = this.feed.elapsed - item.at, fade = Math.min(1, age / .35, (7 - age) / .5), isLike = item.kind === 'like'; c.save(); c.globalAlpha = Math.max(0, fade); const x = 1100 + (1 - Math.min(1, age / .35)) * 24, y = 94 + i * 124; c.shadowColor = '#18325226'; c.shadowBlur = 18; rect(x, y, 390, 112, '#fff'); c.shadowBlur = 0; rect(x, y, 3, 112, isLike ? '#daa951' : '#538ac9'); rect(x + 14, y + 14, 25, 25, isLike ? '#fff4dd' : '#e5effb'); text(isLike ? '♥' : '评', x + 19, y + 32, 15, isLike ? '#c48f32' : '#427ebc'); text(isLike ? `你的${item.likeTarget}收到新点赞` : '你的视频收到新评论', x + 50, y + 24, 14, '#25354c', 'bold'); text(item.name + ' · 刚刚', x + 50, y + 44, 12, '#8b929e'); text(['废弃旅馆 · 深夜调查', '旧住宅 · 一个人的走廊', '回访 · 门后的凶杀案'][item.video], x + 16, y + 64, 12, '#8b929e'); const content = isLike ? `赞了你的${item.likeTarget}。` : item.text; let line = '', yy = y + 85; c.font = `15px ${UI_FONT}`; for (const ch of content) { if (c.measureText(line + ch).width > 358) { text(line, x + 16, yy, 15, '#333d4a'); line = ''; yy += 19; } line += ch; } text(line, x + 16, yy, 15, '#333d4a'); c.restore(); });

        if (this.notification) { rect(1100, 730, 465, 132, '#fff'); rect(1100, 730, 5, 132, '#e74343'); text('●  团队负责人', 1128, 769, 20, '#292b35', 'bold'); text('你收到了一条新消息', 1128, 811, 17, '#666'); text('点击查看', 1430, 841, 14, '#b43e3e'); }
        if (this.chatOpen) {
            const x = 115, y = 105, w = 1370, h = 690;
            const rounded = (rx, ry, rw, rh, radius, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(rx, ry, rw, rh, radius); c.fill(); };
            c.save(); c.shadowColor = '#203e6640'; c.shadowBlur = 35;
            rounded(x - 8, y - 8, w + 16, h + 16, 30, '#347ed0');
            c.shadowBlur = 0; rounded(x, y, w, h, 24, '#fff');
            // Clip the sidebar and header to the same rounded window silhouette.
            c.save(); c.beginPath(); c.roundRect(x, y, w, h, 24); c.clip();
            rect(x, y, w, h, '#edf2f8');rect(x, y, 280, h, '#dce7f5'); rect(x, y, 280, 75, '#c8daef');rect(x+278,y,2,h,'#88a5c9');rect(x,y+74,280,2,'#88a5c9');
            text('拍摄工作组', x + 25, y + 47, 27, '#254b77', 'bold');
            rounded(x+16,y+88,248,38,9,'#f6f9fe');text('⌕  搜索联系人', x+29,y+114,18,'#506d91');
            const contacts = [
                { name: '团队负责人', avatar: '团', preview: '现在警察刚走，今晚…', color: '#4e91dc', online: true },
                { name: '现场统筹', avatar: '现', preview: '收到，等你们消息。', color: '#739f94', online: true },
                { name: '后期剪辑', avatar: '剪', preview: '素材记得备份一份。', color: '#9a8ec3', online: false },
                { name: '设备协作', avatar: '设', preview: '备用电池检查好了。', color: '#c09b6d', online: true }
            ];
            contacts.forEach((contact, i) => {
                const cy = y + 143 + i * 103;
                if (i === 0){rounded(x+12,cy,256,89,10,'#b2cff0');rect(x+12,cy+14,4,61,'#2670c2');}else rect(x+26,cy+91,228,1,'#b1c4dc');
                rounded(x + 25, cy + 18, 40, 40, 13, contact.color);
                text(contact.avatar, x + 34, cy + 47, 23, '#fff', 'bold');
                c.beginPath(); c.arc(x + 63, cy + 56, 5, 0, Math.PI * 2); c.fillStyle = contact.online ? '#5ca98b' : '#a9b6c5'; c.fill();
                text(contact.name, x + 79, cy + 34, 21, i === 0 ? '#2469ad' : '#49647f', 'bold');
                text(contact.preview, x + 79, cy + 62, 14, '#526b87');
            });
            text('FRAME CHAT', x + 25, y + h - 25, 15, '#8ba4be');
            rect(x + 280, y, w - 280, 78, '#f9fbff'); rect(x + 280, y + 76, w - 280, 2, '#8ca8cb');
            text('团队负责人', x + 312, y + 47, 28, '#244b78', 'bold');
            text('工作消息   ···', x + w - 176, y + 47, 18, '#47678d');
            rect(x+500,y+106,260,1,'#b3c5dc');rect(x+852,y+106,260,1,'#b3c5dc');text('今天', x + 790, y + 113, 17, '#526b89');
            let messageY = y + 150;
            this.messages.forEach(message => {
                const avatarX = x + 311, bubbleX = x + 374, maxTextWidth = w - 374 - 65;
                rounded(avatarX, messageY, 44, 44, 14, '#4e91dc');
                text('团', avatarX + 10, messageY + 31, 25, '#fff', 'bold');
                text('团队负责人', bubbleX, messageY + 20, 20, '#4475a6', 'bold');
                text('刚刚', bubbleX + 150, messageY + 20, 14, '#91a0b2');
                c.font = '30px Microsoft YaHei';
                const lines = []; let line = '';
                for (const ch of message) {
                    if (line && c.measureText(line + ch).width > maxTextWidth) { lines.push(line); line = ''; }
                    line += ch;
                }
                if (line) lines.push(line);
                const bubbleWidth = Math.max(75, ...lines.map(value => c.measureText(value).width)) + 40;
                const bubbleHeight = lines.length * 42 + 22;
                rounded(bubbleX-2,messageY+32,bubbleWidth+4,bubbleHeight+4,13,'#91accd');rounded(bubbleX, messageY + 34, bubbleWidth, bubbleHeight, 11, '#d9e8fa');
                lines.forEach((value, i) => text(value, bubbleX + 20, messageY + 34 + 40 + i * 42, 30, '#142e4b'));
                messageY += 34 + bubbleHeight + 32;
            });
            rect(x+280,y+h-150,w-280,2,'#8ca8cb');rect(x+280,y+h-148,w-280,148,'#e4edf8');rounded(x+300,y+h-130,w-320,112,10,'#8da9cd');rounded(x+302,y+h-128,w-324,108,8,'#fff');text('☺   ＋   ▧   ⋯',x+323,y+h-99,23,'#526e91');text('发送消息给 团队负责人',x+324,y+h-56,20,'#637c9b');rounded(x+w-113,y+h-60,80,32,6,'#347bc7');text('发送',x+w-93,y+h-37,19,'#fff');
            c.restore(); c.restore();
        }


        if (this.notification || this.chatOpen) { const t = this.cursorProgress, x = 870 + (1410 - 870) * t, y = 490 + (800 - 490) * t; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 25); c.lineTo(7, 19); c.lineTo(13, 31); c.lineTo(18, 28); c.lineTo(12, 17); c.lineTo(23, 17); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#222'; c.lineWidth = 2; c.stroke(); c.restore(); }
        if (!this.reducedEffects) { const dim = .022 + .018 * (1 + Math.sin(this.time * 2.1)) + .018 * (1 + Math.sin(this.time * 4.7)); rect(0, 0, 1600, 900, `rgba(12,18,29,${dim})`); } this.texture.needsUpdate = true;
    }
    dispose() { this.texture.dispose(); }
}
