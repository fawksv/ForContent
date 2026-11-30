export class PhoneMessaging {
 constructor(){this.online=true;this.messages=[];}
 setOnline(value){this.online=!!value;}
 receive(message){const row={...message,status:'received'};this.messages.push(row);return row;}
 send(message){const row={...message,status:this.online?'sent':'failed',failure:this.online?null:'NO_SIGNAL'};this.messages.push(row);return row;}
}
