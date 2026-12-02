// Temporary, editable correspondence. No additional story text is inferred.
export const OFFERINGS = Object.freeze([
 {item:'seal_disc',door:'Marco_P005_Madera6_0Door',room:'basement_storage'},
 {item:'seal_stone',door:'Marco_P011_Madera6_0Door',room:'ground_bath'},
 {item:'seal_wood',door:'Marco_P003_Madera6_0Door',room:'ensuite'}
]);
export const ENDINGS = Object.freeze({
 escape:{title:'这个视频一定是爆款',text:'感谢所有制作人员和Jack的共同努力 我们会继续给大家回馈更好的作品'},
 lost:{title:'迷失',text:'我到底是死了还是活着 这里一片漆黑 我好像出不去了'}
});
// Subtitle lines follow the confirmed escape dialogue beats; no voiced audio.
export const ESCAPE_DIALOGUE = [
 {at:8,duration:3,speaker:'团队负责人',text:'Jack？你怎么满头大汗的？',direction:'询问Jack为什么满头大汗'},
 {at:11,duration:3,speaker:'团队成员',text:'快给我们看看，你都录到什么了？',direction:'询问Jack拍到了什么'},
 {at:14,duration:3,speaker:'Jack',text:'里面有鬼……真的有鬼！',direction:'Jack告诉他们房子里面有鬼'},
 {at:17,duration:3,speaker:'团队负责人',text:'你是不是被吓傻了？行了，先离开这里。',direction:'认为Jack被吓傻了'},
 {at:20,duration:4,speaker:'团队成员',text:'你在里面待太久了。现在都凌晨四点多了，警察随时可能回来勘察，赶紧走吧。',direction:'凌晨四点多，警察随时可能回来继续勘察，需要尽快离开'}
];
