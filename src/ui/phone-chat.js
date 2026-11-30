// Chat conversations grow downwards; lock-screen notifications use their original renderer.
export class PhoneChat {
 constructor(viewport){viewport.replaceChildren();this.viewport=viewport;this.list=document.createElement('div');this.list.className='chat-list';viewport.append(this.list);}
 append(message){if(this.fresh){this.fresh.style.opacity='1';this.fresh.style.transform='none';}const row=document.createElement('section');row.className='message chat-message'+(message.sender==='我'?' outgoing':'');const sender=document.createElement('strong'),text=document.createElement('p');sender.textContent=message.sender;text.textContent=message.text;row.append(sender,text);this.list.append(row);this.fresh=row;this.update(0);}
 update(seconds){const t=Math.min(1,Math.max(0,seconds/.35)),reduced=document.body.classList.contains('reduce-effects')||matchMedia('(prefers-reduced-motion: reduce)').matches;if(this.fresh){this.fresh.style.opacity=reduced?'1':String(t);this.fresh.style.transform=reduced?'none':`translateY(${8*(1-t)}px)`;}this.viewport.scrollTop=this.viewport.scrollHeight;}
}
