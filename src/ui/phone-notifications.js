// Driven by the story timeline so notification motion also freezes on pause.
export class PhoneNotifications {
 constructor(viewport){
  viewport.replaceChildren();
  this.list=document.createElement('div');
  this.list.className='notification-list';viewport.append(this.list);
  this.items=[];
 }
 append(message){
  const previous=[...this.list.children].map(row=>({row,top:row.offsetTop+this.list.offsetTop}));
  const row=document.createElement('section');row.className='message';
  const who=document.createElement('strong');who.textContent=message.sender;
  const text=document.createElement('p');text.textContent=message.text;
  row.append(who,text);this.list.append(row);
  this.items=previous.map(({row,top})=>({row,delta:top-row.offsetTop-this.list.offsetTop,fresh:false}));
  this.items.push({row,delta:row.offsetHeight+8,fresh:true});
  this.update(0);
 }
 update(seconds){
  const t=Math.min(1,Math.max(0,seconds/.6));
  const ease=1-Math.pow(1-t,4);
  const reduce=document.body.classList.contains('reduce-effects')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const {row,delta,fresh} of this.items){
   row.style.transform=reduce?'none':`translateY(${delta*(1-ease)}px)`;
   row.style.opacity=reduce?'1':fresh?String(Math.min(1,t*3)): '1';
  }
 }
}
