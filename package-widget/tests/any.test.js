// node any.test.js widget.js : other shops, dates, expiry. Invented mail only.
const vm=require('vm'),fs=require('fs');const src=fs.readFileSync(process.argv[2],'utf8');const DAY=864e5,NOW=Date.parse('2027-01-05T10:00:00Z');
let pass=0,fail=0;const ok=(n,c,x)=>{c?pass++:(fail++,console.log('FAIL',n,x===undefined?'':JSON.stringify(x)))};
const iso=d=>new Date(NOW-d*DAY).toISOString();
function make(main,rest,bodies,ask,onSearch){const g={console,Intl,Date,JSON,Math,store:{},asks:[],gets:[],calls:0};
 const N=(type)=>(...a)=>({type,a});for(const k of ['VStack','HStack','ZStack','Text','Icon','Button','Link','List','Header','Spacer','Circle','Capsule'])g[k]=N(k);
 g.storage={get:(k,d)=>k in g.store?JSON.parse(g.store[k]):d,set:(k,v)=>{g.store[k]=JSON.stringify(v)}};
 g.connector={call:async(t,i)=>{g.calls++;if(t==='search_threads'){const other=i.query.includes('-from:amazon');if(onSearch)onSearch(other);return{data:{threads:(other?g.rest:g.main)}}}g.gets.push(i.threadId);if(g.tooBig&&i.messageFormat==='FULL_CONTENT')throw new Error('over 256 KB');const b=bodies[i.threadId];const th=[...g.main,...g.rest].find(x=>x.id===i.threadId);return{data:{messages:th.messages.map(m=>({...m,plaintextBody:b||'',...(i.messageFormat==='FULL_CONTENT'&&g.html?{htmlBody:g.html[i.threadId]}:{})}))}}}};
 g.main=main;g.rest=rest;g.claude={ask:async(p,o)=>{g.asks.push([p,o]);return ask(p,o)}};
 vm.createContext(g);vm.runInContext(src.replace(/^widget = /m,'globalThis.widget = ')+'\n;globalThis.api={dateOf,arriving,contents,kindsOf,shown,plain,focusOf,open,isLive,checked,late,grouped,siteOf,SITES,textOf,partsIn}',g);
 const ctx={state:JSON.parse(JSON.stringify(g.widget.initialState)),family:'medium',width:342,height:162,now:NOW,locale:'en-US',timeZone:'Asia/Jerusalem',settings:{showCompleted:true}};return{g,ctx}}
const T=(id,d,sender,subject)=>({id,messages:[{id,date:iso(d),sender,subject}]});
const J=o=>JSON.stringify(o);
(async()=>{
 const parse=p=>p.split('\nMAIL ').slice(1);
 const brain=p=>J(parse(p).map((m,i)=>{const n=i+1;
  if(/Order X1 paid/.test(m))return{n,order:true,shop:'NutsBolts',courier:false,number:'X1',stage:0,done:false,issue:false,by:'',items:['Denso Oil Filter 90915'],icons:['Car']};
  if(/Order X1 shipped/.test(m))return{n,order:true,shop:'NutsBolts',courier:false,number:'X1',stage:1,done:false,issue:false,by:'2027-01-07',time:'14:00-21:00',items:[],icons:[]};
  if(/חבילה/.test(m))return{n,order:true,shop:'AliExpress',courier:true,number:'RN1',stage:4,items:[],icons:[]};
  if(/הזמנה/.test(m))return{n,order:true,shop:'חנות הכל',courier:false,number:'77',stage:5,items:['מנורת שולחן'],icons:['Home'],by:'2027-01-06'};
  return{n,order:false}}));
 let {g,ctx}=make([],[T('a',4,'x@nuts.example','Order X1 paid'),T('b',1,'x@nuts.example','Order X1 shipped'),T('c',1,'p@post.example','חבילה'),T('d',2,'s@il.example','הזמנה 77'),T('e',1,'r@rest.example','table order')],{a:'see https://x.example/?otp=12345 now'},brain);
 await g.widget.load(ctx);let P=ctx.state.packs;
 ok('two shops',P.length===2,P.map(p=>p.shop));ok('soonest first',P[0].shop==='חנות הכל',P.map(p=>p.shop));
 const nb=P.find(p=>p.shop==='NutsBolts');ok('joined stage',nb.stage===1,nb);ok('item kept',nb.items[0]==='Denso Oil Filter 90915',nb.items);ok('icon',g.api.kindsOf(nb)[0][0]==='car');
 ok('date+time',g.api.dateOf(ctx,nb)==='Arrives Thu, Jan 7, 14:00-21:00',g.api.dateOf(ctx,nb));ok('tomorrow',g.api.dateOf(ctx,P[0])==='Arrives tomorrow',g.api.dateOf(ctx,P[0]));
 ok('no link tokens sent',!g.asks.some(a=>/otp|https/.test(a[0])));ok('limit 8',g.calls<=8,g.calls);
 const n=g.asks.length;await g.widget.load(ctx);ok('asked once',g.asks.length===n,g.asks.length);
 // bad answers, then no endless asking; main search still shows
 let b=make([T('m',1,'shipment-tracking@amazon.com','Shipped 4 items: Automotive')],[T('a',1,'x@y.example','Order paid')],{m:'x\nArriving Thursday\nOrder #\n111-1111111-1111111'},()=>'sorry');
 for(let i=0;i<6;i++)await b.g.widget.load(b.ctx);ok('2 tries at most',b.g.asks.length===2,b.g.asks.length);ok('amazon stays',b.ctx.state.packs.length===1);ok('amazon day',b.g.api.dateOf(b.ctx,b.ctx.state.packs[0])==='Arrives Thu, Jan 7',b.g.api.dateOf(b.ctx,b.ctx.state.packs[0]));ok('amazon text',b.g.api.contents(b.ctx.state.packs[0],27)==='4 items: Automotive');
 ok('amazon link',b.g.api.open(b.ctx.state.packs[0])==='https://www.amazon.com/your-orders/order-details?orderID=111-1111111-1111111');ok('unknown shop: a search for it, never the artifact',g.api.open(nb)==='https://www.google.com/search?q=NutsBolts');
 {const o=x=>g.api.open({shop:'X',order:'',...x});ok('shop site by sender',o({shop:'אילסר',order:'1234',site:g.api.siteOf('orders@ilsar.com')})==='https://ilsar.com/my-account/view-order/1234/'&&o({shop:'אילסר',site:'ilsar.com'})==='https://ilsar.com/');ok('no look-alike sender',g.api.siteOf('a@ilsar.com.evil.example')===''&&g.api.siteOf('a@notilsar.com')==='');
 ok('lists of orders',o({shop:'Amazon'}).endsWith('/order-history')&&o({shop:'AliExpress'}).endsWith('/order/index.html'));
 const hosts=JSON.parse(require('fs').readFileSync(require('path').join(require('path').dirname(process.argv[2]),'widget.json'),'utf8')).hosts;const U=[...Object.values(g.api.SITES),o({}),o({shop:'Amazon'}),o({shop:'AliExpress'}),o({shop:'YoshiParts',order:'Y1'})];ok('each host is allowed',U.every(u=>hosts.includes(new URL(u).host)),U);}
 let l=make([T('1',3,'transaction@notice.aliexpress.com','Package AB001234567 is out for delivery')],[],{'1':'[x](https://www.aliexpress.com/a?b=1&o_ids=1111111111111111&c=2)\n| | Desk Lamp x1 | | . |'},()=>'[]');await l.g.widget.load(l.ctx);ok('ali link',l.g.api.open(l.ctx.state.packs[0]).endsWith('orderId=1111111111111111'));
 let f=make([T('m',1,'shipment-tracking@amazon.com','Shipped 1 item: Books')],[T('a',1,'x@y.example','Order paid')],{},()=>{throw new Error('busy')});await f.g.widget.load(f.ctx);ok('ask down',f.ctx.state.packs.length===1);
 // many mails fill up over loads
 const many=Array.from({length:20},(_,i)=>T('k'+i,i/2,'s'+i+'@x.example','Order K'+i));let m=make([],many,{},p=>J(parse(p).map((x,i)=>({n:i+1,order:true,shop:'S',number:/Order (K\d+)/.exec(x)[1],stage:1,items:['Thing'],icons:[]}))));
 for(let i=0;i<4;i++){const c=m.g.calls;await m.g.widget.load(m.ctx);ok('calls',m.g.calls-c<=8,m.g.calls-c)}ok('all 20',m.ctx.state.packs.length===20,m.ctx.state.packs.length);
 // delivered: a day
 const del=d=>make([T('m',d,'order-update@amazon.com','Delivered 1 item: Books')],[],{},()=>'[]');
 let y=del(0.9);await y.g.widget.load(y.ctx);ok('kept 22h',y.g.api.shown(y.ctx).length===1);y.ctx.now+=0.2*DAY;ok('gone after a day, no load',y.g.api.shown(y.ctx).length===0);ok('timeline has it',y.g.widget.timeline({...y.ctx,now:NOW}).some(e=>Math.abs(e.at-(NOW+0.1*DAY))<5000));
 // swallow bug
 let z=make([T('1',12,'shipment-tracking@amazon.com','Shipped 1 item: Books'),T('2',10,'order-update@amazon.com','Delivered 1 item: Books'),T('3',1,'shipment-tracking@amazon.com','Shipped 1 item: Books')],[],{},()=>'[]');await z.g.widget.load(z.ctx);ok('new one is on its way',z.ctx.state.packs.length===1&&!z.ctx.state.packs[0].done,z.ctx.state.packs);
 // arriving forms
 const at=Date.parse('2026-12-29T09:13:41Z'),d=x=>{const v=g.api.arriving(x,at,'Asia/Jerusalem');return v?new Date(v).toISOString().slice(0,10):0};
 for(const[x,e]of[['Arriving Thursday','2026-12-31'],['Arriving tomorrow','2026-12-30'],['Arriving today','2026-12-29'],['Arriving January 5','2027-01-05'],['Arriving Monday, January 4','2027-01-04'],['Arriving January 5 - January 9','2027-01-09'],['Arriving Jan 5 - 9','2027-01-09'],['nothing',0]])ok(x,d(x)===e,d(x));
 // focus comes back
 let q=make([T('1',3,'transaction@notice.aliexpress.com','Package AB001234567 is out for delivery'),T('2',3,'transaction@notice.aliexpress.com','Package AB001234568: in your country/region')],[],{},()=>'[]');await q.g.widget.load(q.ctx);q.g.widget.actions.turn(q.ctx,{by:1});ok('turned',q.g.api.focusOf(q.ctx,q.g.api.shown(q.ctx))===1);q.ctx.now+=11*6e4;ok('back to first',q.g.api.focusOf(q.ctx,q.g.api.shown(q.ctx))===0);
 let o=make([T('m',3,'shipment-tracking@amazon.com','Shipped 1 item: Books')],[T('b',1,'x@nuts.example','Order X1 shipped')],{m:'Arriving Wednesday\nOrder #\n111-1111111-1111111'},p=>J([{n:1,order:true,shop:'NutsBolts',number:'X1',stage:1,by:'2027-01-12',items:['Bolt'],icons:[]}]));await o.g.widget.load(o.ctx);ok('day read in this load sorts',o.ctx.state.packs[0].shop==='Amazon',o.ctx.state.packs.map(p=>p.shop));
 // part deliveries
 const A=(l)=>make(l.map(([d,s],i)=>T('p'+i,d,'shipment-tracking@amazon.com',s)),[],{},()=>'[]');
 let p1=A([[3,'Shipped 4 items: Automotive'],[1.5,'Delivered 3 items: Automotive']]);await p1.g.widget.load(p1.ctx);ok('rest still coming',p1.ctx.state.packs.length===1&&!p1.ctx.state.packs[0].done&&p1.g.api.contents(p1.ctx.state.packs[0],40)==='1 item: Automotive',p1.ctx.state.packs);
 let p2=A([[3,'Shipped 2 items: Books, Toys'],[0.5,'Delivered 1 item: Toys']]);await p2.g.widget.load(p2.ctx);ok('part by name',p2.ctx.state.packs.length===1&&!p2.ctx.state.packs[0].done);
 let p3=A([[3,'Shipped 1 item: Books'],[2,'Shipped 4 items: Automotive'],[0.5,'Delivered 4 items: Automotive']]);await p3.g.widget.load(p3.ctx);ok('other one untouched',p3.ctx.state.packs.map(x=>x.done).join()==='false,true',p3.ctx.state.packs.map(x=>[x.key,x.done]));
 // mails of the same second: the nearer stage holds, in any order
 for(const rev of[0,1]){const l=[T('1',3,'transaction@notice.aliexpress.com','Package AB001234567 is ready for pickup'),T('2',3,'transaction@notice.aliexpress.com','Package AB001234567: with local carrier')];let w=make(rev?l.reverse():l,[],{},()=>'[]');await w.g.widget.load(w.ctx);await w.g.widget.load(w.ctx);ok('pickup holds',w.ctx.state.packs[0].stage===7)}
 // 2 pages and other shops: 2 searches at most, both are read, the older page is kept
 {const big=Array.from({length:70},(_,i)=>T('z'+i,i/4,'transaction@notice.aliexpress.com','Package AB00'+String(1000000+(i<60?i%6:i))+(': in your country/region')));let w=make([],[T('a',1,'x@nuts.example','Order X1 shipped')],{},brain);let n=0;
 w.g.connector.call=async(t,i)=>{if(t==='search_threads'){n++;if(i.query.includes('-from:amazon'))return{data:{threads:w.g.rest}};const f=+(i.pageToken||0);return{data:{threads:big.slice(f,f+50),...(f+50<big.length?{nextPageToken:String(f+50)}:{})}}}return{data:{messages:w.g.rest[0].messages.map(m=>({...m,plaintextBody:'x'}))}}};
 for(let k=0;k<4;k++){n=0;await w.g.widget.load(w.ctx);ok('2 searches',n<=2,n);w.ctx.now+=30*6e4}ok('16 + the other shop',w.ctx.state.packs.length===17,w.ctx.state.packs.length);}
 // AliExpress sends no "delivered" for some: the completed order closes the package
 {const A='transaction@notice.aliexpress.com',O='1111111111111111',O2='2222222222222222',body=o=>'[x](https://www.aliexpress.com/a?b=1&o_ids='+o+'&c=2)\n| | Desk Lamp x1 | | . |';
 const go=async(orders,done,o={})=>{const w=make([T('1',o.age||30,A,'Package AP00000000000001 has an update'),...done.map(([x,d,s],i)=>T('d'+i,d,A,'Order '+x+': '+(s||'how did it go?')))],[],{'1':body(orders)},()=>'[]');const q=[];const was=w.g.connector.call;w.g.connector.call=async(t,i)=>{const r=await was(t,i);if(t!=='search_threads')return r;q.push(i.query);return{data:{threads:(r.data.threads||[]).filter(h=>h.messages.every(m=>{const n=(m.subject.match(/^Order (\d+)/)||[])[1];return !n||i.query.includes('subject:'+n)}))}}};await w.g.widget.load(w.ctx);w.ctx.now+=18e5;await w.g.widget.load(w.ctx);return{w,q,p:w.ctx.state.packs}};
 let a=await go(O,[[O,12]]);ok('completed order gone',a.p.length===0,a.p);for(let k=0;k<4;k++){a.w.ctx.now+=18e5;await a.w.g.widget.load(a.w.ctx);ok('does not come back',a.w.ctx.state.packs.length===0,a.w.ctx.state.packs)}ok('asked by number',a.q.some(x=>x.includes('subject:'+O)));
 a=await go(O,[[O,0.3]]);ok('completed today: delivered',a.p.length===1&&a.p[0].done);a.w.ctx.now+=18e5;await a.w.g.widget.load(a.w.ctx);ok('still delivered',a.w.ctx.state.packs[0].done);a.w.ctx.now+=864e5;await a.w.g.widget.load(a.w.ctx);ok('and gone a day later',a.w.ctx.state.packs.length===0);
 a=await go(O,[[O2,12]]);ok('another order closes nothing',a.p.length===1&&!a.p[0].done);
 a=await go(O,[[O,12,'awaiting confirmation']]);ok('awaiting confirmation is no proof',a.p.length===1&&!a.p[0].done);
 a=await go(O+','+O2,[[O,12]]);ok('2 orders, 1 completed: stays',a.p.length===1&&!a.p[0].done,a.p);
 a=await go(O+'%2C'+O2,[[O,12],[O2,11]]);ok('2 orders, both completed: gone',a.p.length===0,a.p);
 const old=make([T('1',30,A,'Package AP00000000000001 has an update'),T('d',12,A,'Order '+O+': how did it go?')],[],{},()=>'[]');old.ctx.state={packs:[{key:'AP00000000000001',shop:'AliExpress',done:false,stage:1,at:old.ctx.now-30*864e5,since:old.ctx.now-30*864e5,items:['Lamp'],order:O,mail:'1'}],at:1,focus:null,focusAt:0};await old.g.widget.load(old.ctx);ok('a list saved by the last version: gone at the first load',old.ctx.state.packs.length===0,old.ctx.state.packs);
 const live=old.g.api.isLive,P=(shop,d)=>live({shop,stage:1,done:false,at:old.ctx.now-d*864e5},old.ctx.now);ok('small shop 3 weeks',P('Nuts',20)&&!P('Nuts',22)&&P('AliExpress',40));ok('AMZON courier',old.g.api.checked({n:1,order:true,shop:'AMZON',courier:true,number:'1'},{th:'x'})===null);}
 // the day is over and no mail says that it came: the person ticks it off
 {const S='shipment-tracking@amazon.com',ord='111-2222222-3333333',B='Arriving tomorrow\nOrder # '+ord;let w=make([T('1',3,S,'Shipped 4 items: Automotive')],[],{'1':B},()=>'[]');const C=w.ctx,L=()=>w.g.widget.load(C);await L();let p=C.state.packs[0];
 ok('late',p&&w.g.api.late(p,C.now),p);const key=p.key;const A=w.g.widget.actions;A.arrived(C,{key,value:true});ok('ticked',C.state.packs[0].done&&C.state.packs[0].hand);C.now+=18e5;await L();ok('tick holds after a load',C.state.packs[0].done);
 A.arrived(C,{key,value:false});ok('undone',!C.state.packs[0].done);await L();ok('undo holds',!C.state.packs[0].done);A.arrived(C,{key,value:true});
 C.now+=864e5+6e4;await L();ok('gone a day later',C.state.packs.length===0,C.state.packs);await L();ok('stays gone',C.state.packs.length===0);
 const n=C.now,g=w.g.api.grouped,ev=(at,done)=>({key:'amazon 4 items: automotive',shop:'Amazon',opens:!done,done,stage:1,at,since:at,mail:'m'+at,left:4,count:'4 items',items:['Automotive']}),k0='amazon 4 items: automotive #'+(n-9*864e5);
 const all=Object.values(g([ev(n-9*864e5),ev(n-2*864e5),ev(n,true)],{[k0]:n-5*864e5}));ok('a new delivery goes to the new package',all.length===2&&all.find(x=>x.key!==k0).done&&!all.find(x=>x.key===k0).done,all);
 const P=(d,o={})=>w.g.api.late({shop:'Amazon',stage:1,by:n-d*864e5,at:n,...o},n);ok('not late before its day',!P(-1)&&P(0.1)&&!P(1,{stage:7})&&!P(1,{done:true}));
 const q=d=>w.g.api.isLive({shop:'Amazon',stage:1,by:n-d*864e5,at:n-9*864e5},n);ok('3 days to answer',q(2.9)&&!q(3.1));}
 {// The items stand only in the HTML of the mail.
  const HTML='<html><head><style>p{}</style></head><body><!--[if mso]><p>x</p><![endif]--><div style="display:none">Paid</div><p>Order <b>X1</b> paid. We&#39;re on it.</p><table><tr><td><p>Bracket Assy., Left</p><p>Brand Acme</p><p>Number 12345-ABC-000</p><table><tr><td><p>2 pc</p></td><td>$9.00</td></tr></table></td></tr><tr><td><p>Cap &amp; Seal</p><p>Brand Acme</p><p>Number 99887X1</p><p>1 pc</p></td></tr></table></body></html>';
  const want=['2× Bracket Assy., Left 12345-ABC-000','Cap & Seal 99887X1'];
  const none=p=>J([{n:1,order:true,shop:'NutsBolts',number:'X1',stage:0,items:[],icons:['Car']}]);
  const box=()=>{const x=make([],[T('h1',1,'a@nuts.example','Order X1 paid')],{h1:'Order X1 paid'},none);x.g.html={h1:HTML};return x};
  let x=box();await x.g.widget.load(x.ctx);ok('parts with their numbers',J(x.ctx.state.packs[0].items)===J(want),x.ctx.state.packs[0]);
  ok('Claude gets the words of the HTML',/Bracket Assy., Left Brand Acme/.test(x.g.asks[0][0])&&!/<|mso|display/.test(x.g.asks[0][0]));
  ok('number shows in medium',x.g.api.contents({items:[want[1]]},42)===want[1]);
  const asks=x.g.asks.length;await x.g.widget.load(x.ctx);ok('read once',x.g.asks.length===asks);
  // An order that an older version kept with no items is read once more, and stays in view meanwhile.
  x=box();x.g.html={h1:HTML};x.g.store.mails1=J({h1:{n:0,from:'a@nuts.example',at:NOW-DAY,th:'h1',r:{order:'X1',key:'X1',shop:'NutsBolts',done:false,issue:false,stage:0,by:0,time:'',items:[],icons:['Car']}}});
  await x.g.widget.load(x.ctx);ok('old order is read again',x.ctx.state.packs.length===1&&J(x.ctx.state.packs[0].items)===J(want),x.ctx.state.packs);
  // Nothing in the HTML either: not again and again.
  x=box();x.g.html={};await x.g.widget.load(x.ctx);const k=x.g.asks.length;await x.g.widget.load(x.ctx);await x.g.widget.load(x.ctx);ok('no items: no endless reading',x.g.asks.length===k,x.g.asks.length);
  // Too large with its HTML: the plain text at the next load.
  x=box();x.g.tooBig=true;await x.g.widget.load(x.ctx);await x.g.widget.load(x.ctx);ok('too large: plain text',x.ctx.state.packs.length===1,x.ctx.state.packs);}
 console.log(pass+' passed, '+fail+' failed')})().catch(e=>{console.log(e);process.exit(1)});
