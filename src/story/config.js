import {CHECKPOINT_DEFINITIONS} from '../core/checkpoints.js';
export const PROLOGUE = {
 version: 1,
 timing: { pullback: 3.7, tutorial: 5, teamMessage: 4.5, stand: 1.1, phoneDelay: 40, pickup: .9, message: 3.3, silence: 1.6, putdown: .8, monologue: 3.4, fade: .9, travel: 1.8, teamLine: 5, equipment: 1.6, turn: 1.5, use: 2 },
 teamMessages: ['我找到大热点了，你快来，我们现在就去拍摄。','现在警察刚走，今晚我们就把素材拍完，这次的视频一定会大爆'],
 phoneMessages: [
 { sender: '妻子', text: 'Jack，你什么时候能把钱打过来？' },
 { sender: '妻子', text: '孩子这个月学校又要买学习资料，还有之前没交的费用。' },
 { sender: '妻子', text: '你那边到底怎么样了？' },
 { sender: '房东', text: '房租已经逾期了，请尽快把欠款处理一下。' },
 { sender: '房东', text: '我不能一直等下去。' }
 ],
 teamDialogue: [
 ['团队负责人','终于来了。看到那栋房子了吗？最近网上到处都是关于它的视频。'],
 ['团队成员','今晚把素材拍完，设备都准备好了。'],
 ['主角','就我一个人进去？'],
 ['团队负责人','观众喜欢第一人称拍摄，这样才有代入感。我们会在外面跟你保持联系。'],
 ['团队成员','摄像机和无线电都准备好了。有什么情况就联系我们。'],
 ['团队负责人','这次要是火了，之前欠的钱基本都能解决。'],
 ['团队负责人','好好拍，别再让我们失望了。']
 ],
 documents: {
 record: {title:'郊外旧宅附近数名年轻人失踪',text:'本地新闻 / 事件追踪\n\n近日，数名年轻人在前往郊外一栋废弃住宅附近后失去联系。警方正在调查，失踪原因尚未查明。\n\n警方提醒：作案人员可能仍在附近，请无关人员不要靠近该区域。\n\n网上关于这栋住宅的传言持续发酵。'},
 bill: {title:'逾期账单',text:'待缴费用\n\n房租：已逾期\n生活费用：待结清\n\n请尽快处理欠款。'}
 },
 assets: { models: { rental:null, exterior:null, teamLead:null, teamMember:null, phone:null, camera:null, radio:null }, audio:{ notification:null, ring:null, water:null, flush:null, door:null } }
};
export const CHECKPOINTS = Object.values(CHECKPOINT_DEFINITIONS).map(v=>v.key);
export function newProgress() { return {scene:'rental',stage:'pullback',checkpoint:null,phoneElapsed:0,phoneRinging:false,interactions:[],storyEvents:[],equipment:[],readInfo:[],inspectionRecords:{},toiletUses:0,objective:{id:null,progress:{}},phone:{signal:true,messages:[]},inventory:{pickedUp:[],backpack:[]},playerState:{health:null,weapon:null,ammo:null},otherworld:null,monsters:null,ritual:{items:[],progress:null}}; }
