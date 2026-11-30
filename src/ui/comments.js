export const COMMENT_GROUPS = [
 {tone:'negative',weight:6,lines:['又是这种走廊，最近几期都差不多。','以前的探险更有意思。','标题很吓人，点进来什么也没有。','这次的反应是不是有点刻意了？','看完了，还是没等到标题里的东西。','老粉了，希望能找回以前的感觉。','剪辑太碎了，好多地方看不清。','又是熟悉的音效，已经猜到下一步了。','这个地方别的频道上周就拍过了。','最近更新越来越敷衍了。','每次都说最恐怖的一期……','不如以前那个废弃旅馆系列。','有些镜头能不能别一直晃？','广告比探险内容还长。','感觉只是普通的旧房子。','看了十分钟还没进去。','求点新内容吧，真的看腻了。','这播放量怎么越来越低了？']},
 {tone:'neutral',weight:2,lines:['有人知道这是在哪里拍的吗？','下次可以带个备用灯。','这个地方白天是什么样的？','耳机党路过，音量先调小。','什么时候更新下一期？','背景里的门是开着的吗？','建议把完整路线放出来。','这栋楼是不是以前出现过？']},
 {tone:'positive',weight:3,lines:['还是喜欢你的第一人称视角。','坚持更新，老观众一直在。','这个镜头的氛围挺好的。','辛苦了，拍摄注意安全。','从旅馆那期关注到现在。','这期的环境声音很有代入感。','别太在意播放量，慢慢来。','深夜刷到，陪我加班了。']}
];
const names=['晚风','北岸','路灯下','空白磁带','小岛','旧照片','周末再说','蓝色耳机','路过的观众','木木','慢半拍','夜航','橘子汽水','山间来信','没有昵称','纸飞机','长夜','阿远','路人甲','睡不着的人'];
export class CommentFeed {
 constructor(random=Math.random){this.random=random;this.elapsed=0;this.next=this.nextInterval();this.active=[];this.recent=[];this.serial=0;}
 // Each notification waits independently for a random interval between 1 and 8 seconds.
 nextInterval(){const u=Math.max(0,Math.min(1-Number.EPSILON,this.random()));return 1+u*7;}
 update(dt,{spawn=true}={}){this.elapsed+=dt;this.active=this.active.filter(x=>this.elapsed-x.at<7);if(!spawn||this.elapsed<this.next)return;const roll=this.random()*11;const group=roll<6?COMMENT_GROUPS[0]:roll<8?COMMENT_GROUPS[1]:COMMENT_GROUPS[2];const candidates=group.lines.filter(x=>!this.recent.includes(x));const pool=candidates.length?candidates:group.lines;const line=pool[Math.floor(this.random()*pool.length)];this.recent.push(line);if(this.recent.length>18)this.recent.shift();this.active.push({id:++this.serial,at:this.elapsed,kind:this.random()<.28?'like':'comment',likeTarget:this.random()<.7?'视频':'评论',name:names[Math.floor(this.random()*names.length)]+String(10+Math.floor(this.random()*89)),text:line,tone:group.tone,video:Math.floor(this.random()*3)});this.active=this.active.slice(-2);this.next=this.elapsed+this.nextInterval();}
}
