const staged = (id, day, areaId, trigger, effectId, text) => ({ id, type: 'STAGED', minDay: day, maxDay: day, areaId, trigger, loadDelta: 7, footageValue: 10, effectId, text });
export const EVENTS = [
 staged('S01',1,'living','enter','tv','旧电视突然响起一段笑声，随后归于寂静。'),
 staged('S02',1,'corridor','interact','knock','门后响起三下敲击声。耳机里：“对，就拍那扇门。”'),
 staged('S03',1,'bedroom','interact','lamp','床头灯闪了一下。桌上的录音装置还亮着。'),
 staged('S04',2,'storage','interact','figure','柜门打开时，暗处的道具突然移了位置。'),
 staged('S05',2,'stairs','enter','figure','楼梯口有人影一闪而过。耳机里传来压低的笑声。'),
 staged('S06',2,'living','interact','tv','电视里开始播放你昨天的惊呼。团队：“再来一次刚才的反应。”'),
 staged('S07',3,'corridor','interact','knock','门后的撞击比前两天更急。团队：“别退，把镜头稳住。”'),
 staged('S08',3,'storage','interact','figure','柜门被一根细线拉开。你还没看清，耳机就催你继续。'),
 staged('S09',3,'bedroom','interact','lamp','镜子旁的灯熄灭又亮起。有人在通讯里倒数。'),
 {id:'H01',type:'HALLUCINATION',minDay:2,maxDay:2,areaId:'bedroom',trigger:'enter',minLoad:35,loadDelta:3,footageValue:0,effectId:'familiar',text:'那是出租屋里的台灯吗？你移开目光，又看了一眼。'},
 {id:'H02',type:'HALLUCINATION',minDay:2,maxDay:2,areaId:'corridor',trigger:'enter',minLoad:50,loadDelta:3,footageValue:0,effectId:'voice',text:'“早点回来。”家人的声音似乎在门后。手机没有来电。'},
 {id:'H03',type:'HALLUCINATION',minDay:3,maxDay:3,areaId:'stairs',trigger:'enter',minLoad:50,loadDelta:3,footageValue:0,effectId:'space',text:'门的位置，好像和刚才不同。'},
 {id:'H04',type:'HALLUCINATION',minDay:3,maxDay:3,areaId:'bedroom',trigger:'camera',minLoad:65,loadDelta:3,footageValue:0,effectId:'mirror',text:'镜头里没有那个人影。可你明明看见了。'}
];
