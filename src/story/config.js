export const PROLOGUE = {
 version: 1,
 timing: { pullback: 3.7, tutorial: 5, teamMessage: 2.2, stand: 1.1, phoneDelay: 40, pickup: .9, message: 3.3, silence: 1.6, putdown: .8, monologue: 3.4, fade: .9, travel: 1.8, teamLine: 5, equipment: 1.6, turn: 1.5, use: 2 },
 teamMessages: ['我们接到一个大单。','具体情况见面再说。','赶紧过来，其他人都已经准备好了。'],
 phoneMessages: [
 { sender: '妻子', text: '你什么时候能把钱打过来？' },
 { sender: '妻子', text: '孩子这个月学校又要买学习资料，还有之前没交的费用。' },
 { sender: '妻子', text: '你那边到底怎么样了？' },
 { sender: '房东', text: '房租已经逾期了，请尽快把欠款处理一下。' },
 { sender: '房东', text: '我不能一直等下去。' }
 ],
 teamDialogue: [
 ['团队负责人','终于来了。看到那栋房子了吗？最近网上到处都是关于它的视频。'],
 ['团队成员','我们拿到了赞助。这次准备做一期三天的凶宅调查视频。'],
 ['主角','三天？就我一个人进去？'],
 ['团队负责人','观众喜欢第一人称拍摄，这样才有代入感。我们会在外面跟你保持联系。'],
 ['团队成员','摄像机和无线电都准备好了。有什么情况就联系我们。'],
 ['团队负责人','这次要是火了，之前欠的钱基本都能解决。'],
 ['团队负责人','好好拍，别再让我们失望了。']
 ],
 documents: {
 record: {title:'就诊记录',text:'既往就诊记录\n\n长期失眠、焦虑，工作压力较大。曾接受专业治疗，建议按预约复诊。\n\n具体诊断未在此页注明。'},
 bill: {title:'逾期账单',text:'待缴费用\n\n房租：已逾期\n生活费用：待结清\n\n请尽快处理欠款。'}
 },
 assets: { models: { rental:null, exterior:null, teamLead:null, teamMember:null, phone:null, camera:null, flashlight:null, radio:null }, audio:{ notification:null, ring:null, water:null, flush:null, door:null } }
};
export const CHECKPOINTS = ['seated','phone_done','exterior_arrival','equipped','day1','day1_finished','day1_outside','day1_reviewed','day1_complete'];
export function newProgress() { return {scene:'rental',stage:'pullback',checkpoint:null,phoneElapsed:0,phoneRinging:false,interactions:[],storyEvents:[],equipment:[],readInfo:[],dayData:null,resumePoint:null,legacy:{day:0,remainingTime:300,footageScore:0,perceptionLoad:20,visitedAreas:[],triggeredEvents:[],capturedEvents:[],storyFlags:[]}}; }

