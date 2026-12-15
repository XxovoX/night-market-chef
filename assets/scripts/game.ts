export const dishes=['炭火烤串签','小笼包蒸笼','牛油火锅汤勺','手打牛肉丸']
/** 局内招牌套餐。套餐沿用主菜和调料的搭配，不再生成一把脱离原武器的新武器。 */
export const packageNames=['烤串爆香套餐','醋香蒸笼套餐','九宫格沸腾套餐','沙茶弹丸套餐']
export const packageEffects=['满级后扇形烤串会循环散射，命中附带小饼击退','满级后蒸笼变为双环旋转，命中溅射汤汁减速','满级后红油池连成九宫格，持续触发爆香','满级后弹丸第五次弹射会爆出金币并造成范围投喂']
export const packageLore=['淄博小饼卷烤串，趁热一口咬下。','陈醋提鲜，蒸笼汤汁溅开满街香。','重庆九宫格火锅越煮越香，锅气连成一片。','潮汕牛肉丸配沙茶，弹到第五下就爆香。']
export const spices=['孜然辣椒面','陈醋碟','二荆条干辣椒','秘制沙茶酱']
export const effects=['冷却缩短 8%','投喂范围 +12%','投喂量 +12%','暴击 +8% · 弹速 +10%']
export const mods=['炉灶火力','防滑车轮','叫卖大喇叭','招牌稳固']
export const benefits=['投喂量 +5%','移速 +4%','拾取范围 +15%','耐心上限 +15']
export const lore=['山东淄博的小饼卷上烤肉、葱段和蘸料，趁热一口咬下。','江南的蟹黄汤包皮薄汤足，吃时先开小口，慢慢吸汤。','重庆火锅用井字格分开食材，毛肚快烫，牛肉慢煮。','潮汕师傅反复捶打鲜牛肉，做出的肉丸弹韧多汁。']
export const names=['下班打工人','大学生特种兵','打卡拍客','怕辣星人','催单骑手','深夜大胃王','流浪橘猫','毒舌探店博主']
const stats=[[30,75,6,10,2,24],[22,115,5,12,3,22],[65,60,8,20,5,26],[45,85,6,18,4,24],[50,175,12,25,6,25],[420,70,15,100,30,39],[40,90,0,0,0,21],[2800,95,20,0,0,54]]
export const TAU=Math.PI*2
const rand=(n:number)=>Math.random()*n
export type Point={x:number,y:number}
export const dist=(a:Point,b:Point)=>(a.x-b.x)**2+(a.y-b.y)**2
const aim=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)
function move(p:Point,a:number,d:number){p.x+=Math.cos(a)*d;p.y+=Math.sin(a)*d}
class Thing {
 x=0;y=0;kind=0;hp=0;r=0;life=0;age=0;angle=0;wait=0;fire=0;slow=0;next=0;dash=0;hits=new Set<Thing>();label='';color='';power=0;id=0
}
class Pool {
 items:Thing[]=[];free:Thing[]=[];serial=0
 add(kind:number,x:number,y:number,life=999){
 const p=this.free.pop()??new Thing()
 p.id=++this.serial;p.kind=kind;p.x=x;p.y=y;p.life=life;p.hp=p.r=p.age=p.angle=p.wait=p.fire=p.slow=p.next=p.dash=p.power=0;p.hits.clear();p.label=''
 this.items.push(p);return p
 }
 sweep(){let n=0;for(const p of this.items)if(p.life>0)this.items[n++]=p;else this.free.push(p);this.items.length=n}
}
class SpatialGrid{
 cells=new Map<number,Thing[]>();spare:Thing[][]=[]
 rebuild(list:Thing[]){for(const a of this.cells.values()){a.length=0;this.spare.push(a)}this.cells.clear()
 for(const p of list){const k=Math.floor(p.x/120)+Math.floor(p.y/120)*10000;let a=this.cells.get(k);if(!a)this.cells.set(k,a=this.spare.pop()??[]);a.push(p)}}
 around(p:Point,r:number,fn:(e:Thing)=>void){
 const b=r+55
 for(let y=Math.floor((p.y-b)/120);y<=Math.floor((p.y+b)/120);y++)
 for(let x=Math.floor((p.x-b)/120);x<=Math.floor((p.x+b)/120);x++){
 const a=this.cells.get(y*10000+x);if(a)for(const e of a)if(e.life>0&&dist(p,e)<=(r+e.r)**2)fn(e)
 }}
}
export function restore(raw:string|null){
 let data:Record<string,unknown>={};try{const parsed=JSON.parse(raw||'{}');if(parsed&&typeof parsed==='object')data=parsed}catch{}
 const modsData=Array.isArray(data.mods)?data.mods:[]
 const bookData=Array.isArray(data.book)?data.book:[]
 const four=[0,1,2,3]
 const coins=typeof data.coins==='number'&&Number.isSafeInteger(data.coins)&&data.coins>0?data.coins:0
 return {coins,mods:four.map(i=>Math.min(5,Math.max(0,Number(modsData[i])|0))),book:four.map(i=>bookData[i]===true)}
}
export type Save=ReturnType<typeof restore>
export function buy(s:Save,i:number){const cost=(s.mods[i]+1)*100;if(s.mods[i]>=5||s.coins<cost)return false;s.coins-=cost;s.mods[i]++;return true}
export class Game{
 player={x:0,y:0};height=1334;time=0;level=1;xp=0;coins=0;heat=0;fever=0;bursts=0;cat=0;fed=0;hp:number;max:number;gotCat=false
 result='';choices:number[]=[];boxes=0;chest=false;notice='';messageTime=0
 weapons=[1,0,0,0];passives=[0,0,0,0];output=[0,0,0,0];cool=[0,0,0,0]
 guests=new Pool();shots=new Pool();loot=new Pool();texts=new Pool();grid=new SpatialGrid()
 vents:Point[]=[];hot=false;spin=0;spawnIn=0;nextCat=120;wave=0;boss?:Thing;hurt=0
 constructor(public save:Save,public sound=(id:number)=>{},public persist=()=>{}){this.max=this.hp=100+15*save.mods[3]}
 get need(){return 30+10*(this.level-1)}
 get range(){return 1+.12*this.passives[1]}
 get ace(){const i=this.output.indexOf(Math.max(...this.output));return this.weapons[i]>5?packageNames[i]:dishes[i]}
 get title(){
  if(this.result==='夜市销冠'&&this.gotCat)return '猫猫守护神'
  if(this.output[0]+this.output[2]>(this.output[1]+this.output[3])*1.4&&this.fed>=20)return '川渝辣椒终结者'
  if(this.bursts>=3)return '满街爆单王'
  if(this.gotCat)return '橘猫御用厨神'
  if(this.result==='夜市销冠')return '今夜夜市销冠'
  if(this.fed>=120)return '深夜颠勺大师'
  return '夜市新锐摊主'
 }
 say(s:string){this.notice=s;this.messageTime=2.4}
 popup(p:Point,s:string,color='#ffdd68',kind=-1){const t=this.texts.add(kind,p.x,p.y,.75);t.label=s;t.color=color}
 offer(){
 if(this.result||this.choices.length||(!this.boxes&&this.xp<this.need))return
 this.chest=this.boxes>0;if(this.chest)this.boxes--;else{this.xp-=this.need;this.level++}
 const options:number[]=[]
 for(let i=0;i<4;i++){if(this.weapons[i]===5&&this.passives[i])this.choices.push(i+8)
 if(this.weapons[i]<5)options.push(i)
 if(this.passives[i]<3)options.push(i+4)}
 for(let i=12;options.length+this.choices.length<3;i++)options.push(i)
 while(this.choices.length<3)this.choices.push(...options.splice(Math.floor(rand(options.length)),1))
 this.choices.length=3;this.sound(2)
 }
 choose(i:number){if(!this.choices.includes(i))return
 if(i<4)this.weapons[i]++;else if(i<8)this.passives[i-4]++;else if(i<12){this.weapons[i-8]=6;this.save.book[i-8]=true;this.persist();this.say('招牌套餐：'+packageNames[i-8]+'！')}
 else if(i===12)this.hp=Math.min(this.max,this.hp+35);else if(i===13)this.coins+=50;else this.ignite()
 this.choices=[];this.offer()}
 ignite(){this.heat=0;this.fever=8;this.bursts++;this.sound(3);this.say('满街飘香！')}
 finish(reason:string){if(this.result)return;this.result=reason;this.save.coins+=this.coins;this.persist();this.sound(2)}
 spawn(k:number,a=rand(TAU),offset=0){
 const p=this.player,e=this.guests.add(k,p.x,p.y)
 move(e,a,Math.min(410/Math.abs(Math.cos(a)),(this.height/2+40)/Math.abs(Math.sin(a))))
 move(e,a+Math.PI/2,offset)
 e.hp=stats[k][0];e.r=stats[k][5];e.angle=aim(e,p);if(k===4)e.wait=1
 if(k===7){this.boss=e;e.next=8}
 return e}
 schedule(dt:number){
 const t=this.time,at=(s:number)=>t>=s&&t-dt<s
 this.wave=t<60?0:t<150?1:t<240?2:t<330?3:4
 const cap=[35,55,80,110,60][this.wave]
 if(at(90)||at(270)){this.spawn(5);if(t>200)this.spawn(5);this.say('深夜大胃王来了！')}
 if(at(this.nextCat)){this.spawn(6);this.say('喂饱橘猫，帮你捡金币');this.nextCat+=100+rand(40)}
 if(at(180))this.say('网红打卡潮 · 20 秒')
 if(at(330)){this.spawn(7);this.say('500 万粉探店博主来了！')}
 if(Math.floor(t/45)>Math.floor((t-dt)/45)){const a=rand(TAU);this.vents=[a,a+Math.PI].map(angle=>{const v={...this.player};move(v,angle,135+rand(145));return v});this.say('踩井盖加速，辣味更香！')}
 if(t%45>=15)this.vents=[]
 this.hot=this.vents.some(v=>dist(v,this.player)<=78**2)
 this.spawnIn-=dt
 if(this.spawnIn<=0){
 this.spawnIn+=[1.2,.9,.7,.55,1.5][this.wave]*(t>=180&&t<200?.5:1)
 const n=rand(1),k=t<60?n<.8?0:1:n<.32?0:n<.54?1:n<.69?2:n<.84||t<150?3:4
 const a=rand(TAU),count=k===1&&t>=60?3:1
 for(let j=0;j<count&&this.guests.items.length<cap;j++)this.spawn(k,a,j*53)
 }}
 hit(e:Thing,i:number,value:number){
 if(e.life<=0||this.result)return
 const spicy=i===0||i===2,match=spicy&&(e.kind===1||e.kind===5)
 const crit=match||rand(1)<.08*this.passives[3]
 const dmg=value*(crit?2:1)*(spicy&&this.hot?1.5:1)*(1+.12*this.passives[2])*(1+.05*this.save.mods[0])
 this.output[i]+=Math.min(e.hp,dmg);e.hp-=dmg;this.sound(0)
 if(match)this.popup(e,'对味！')
 if(e.hp>0){if(e.kind===3&&spicy&&rand(1)<.35){e.fire=1.5;e.angle=rand(TAU);e.hits.clear()}return}
 e.life=0;this.sound(1)
 if(e.kind===6){this.gotCat=true;this.cat=20;this.say('橘猫帮你收摊啦！');return}
 this.fed++;this.popup(e,this.fed%2?'♥ 真香！':'♥ 绝了！','#ff99ae',e.kind)
 if(e.kind===7){this.finish('夜市销冠');return}
 const drop=this.loot.add(0,e.x-10,e.y);drop.power=stats[e.kind][3]
 this.loot.add(1,e.x+10,e.y).power=stats[e.kind][4]*(this.fever>0?2:1)
 if(e.kind===5)this.loot.add(2,e.x,e.y-32)
 if(this.fever<=0){this.heat+=e.kind===5?15:2;if(this.heat>=100)this.ignite()}
 }
 nearest(p:Point,skip?:Thing){let d=Infinity,target:Thing|undefined
 for(const e of this.guests.items){if(e===skip||e.life<=0)continue;const r=dist(p,e);if(r<d){target=e;d=r}}return target}
 orbit(fn:(p:Point)=>void){const l=this.weapons[1];if(!l)return
 for(let j=0;j<(l===6?10:Math.min(5,l+1));j++){
 const a=(j>=5?-this.spin:this.spin)+TAU*j/Math.min(5,l+1),r=(j>=5?148:92)*this.range
 fn({x:this.player.x+Math.cos(a)*r,y:this.player.y+Math.sin(a)*r})}}
 attack(dt:number){
 const speed=(this.fever>0?1.6:1)/(1-.08*this.passives[0]),p=this.player
 this.spin+=dt*speed*(2+this.weapons[1]*.55)
 this.orbit(o=>this.grid.around(o,23,e=>{if(e.next>this.time&&e.kind!==7||e.power>this.time)return
 e.power=this.time+.28/speed;this.hit(e,1,14)
 if(this.weapons[1]===6)this.grid.around(e,68,b=>{b.slow=2;if(b!==e)this.hit(b,1,8)})}))
 for(let i=0;i<4;i++){
 const l=this.weapons[i],up=l===6
 if(!l||i===1||(this.cool[i]-=dt*speed)>0)continue
 const target=this.nearest(p);if(!target)continue
 this.cool[i]=[up?.38:.9,0,2.6,1.3][i]
 const count=i===0?(up?16:l):i===2&&up?9:1
 for(let j=0;j<count;j++){
 const q=this.shots.add(i,p.x,p.y,i===2?2+l*.45:(i===3?4:1.35)*this.range)
 q.angle=aim(p,target)+(up&&i===0?TAU*j/count:(j-(count-1)/2)*.2)
 q.r=i===2?(65+l*13)*this.range:14*this.range
 if(i===2){const b=up?p:this.guests.items[Math.floor(rand(this.guests.items.length))]
 q.x=b.x+(up?(j%3-1)*215:rand(80)-40);q.y=b.y+(up?(Math.floor(j/3)-1)*215:rand(80)-40)}
 q.hp=i===3?l+2:up?10:Math.ceil(l/2)
 }}
 for(const q of this.shots.items){
 q.life-=dt;q.age+=dt;const i=q.kind,l=this.weapons[i],up=l===6
 if(i===2){if((q.wait-=dt)<=0){q.wait=.4/speed;this.grid.around(q,q.r,e=>this.hit(e,2,up?24:10))}continue}
 move(q,q.angle,dt*(i===3?420+55*l:560)*(1+.1*this.passives[3]))
 this.grid.around(q,q.r,e=>{
 if(q.life<=0||q.hits.has(e)||q.wait>this.time)return
 q.hits.add(e);this.hit(e,i,i===0?18:24*(up?1.15**q.power:1))
 if(i===0&&up)move(e,q.angle,24)
 if(i===3){
 q.power++;if(up&&q.power===5){this.grid.around(q,128,b=>this.hit(b,3,80));this.loot.add(1,q.x,q.y).power=5*(this.fever>0?2:1);this.popup(q,'爆香！')}
 const next=this.nearest(q,e);if(next)q.angle=aim(q,next);else q.angle+=Math.PI
 q.hits.clear();q.hits.add(e);q.wait=this.time+.035}
 if(--q.hp<=0)q.life=0
 })
 }}
 tick(dt:number,x=0,y=0){
 if(this.result||this.choices.length)return
 this.time+=dt;this.fever=Math.max(0,this.fever-dt);this.cat-=dt;this.messageTime-=dt;this.hurt-=dt
 this.schedule(dt)
 const p=this.player,s=215*dt*(1+.04*this.save.mods[1])*(this.hot?1.3:1)*(this.fever?1.2:1)/Math.max(1,Math.hypot(x,y))
 p.x+=x*s;p.y+=y*s
 this.grid.rebuild(this.guests.items)
 let damage=0
 for(const e of this.guests.items){
 if(e.life<=0)continue
 const k=e.kind,d=dist(e,p);e.age+=dt;e.fire-=dt;e.slow-=dt;e.wait-=dt
 if(k===7&&e.age>=e.next){e.next+=8;e.wait=.9;e.dash=.8;e.angle=aim(e,p)
 for(let i=0;i<6;i++)this.spawn(2,i*TAU/6)}
 if(k===2&&!e.next&&d<=220**2){e.next=1;e.wait=2}
 if(e.fire>0){
 move(e,e.angle,dt*340);this.grid.around(e,e.r,b=>{if(e!==b&&!e.hits.has(b)){e.hits.add(b);move(b,aim(e,b),70);this.hit(b,0,12)}})
 }else if(e.wait<=0){
 if(k===4||e.dash>0){move(e,e.angle,dt*(k===4?525:680));e.dash-=dt;if(k===4&&e.age>4.8)e.life=0}
 else {move(e,aim(e,p),dt*stats[k][1]*(e.slow>0?.7:1))
 if(d>1100**2){e.x=p.x;e.y=p.y;move(e,rand(TAU),Math.max(720,this.height*.55))}}
 }
 if(dist(e,p)<(e.r+33)**2)damage=Math.max(damage,stats[k][2])
 }
 if(damage&&this.hurt<=0){this.hp-=damage*.25;this.hurt=.25;if(this.hp<=0){this.hp=0;this.finish('爆单崩溃');return}}
 this.attack(dt)
 for(const q of this.loot.items){
 const d=dist(q,p)
 if(this.cat>0||d<(145*(1+.15*this.save.mods[2]))**2)q.wait=1
 if(!q.wait)continue
 if(d<30**2){if(!q.kind)this.xp+=q.power;else if(q.kind===1)this.coins+=q.power;else this.boxes++;q.life=0}
 else move(q,aim(q,p),Math.min(Math.sqrt(d),dt*(700+Math.sqrt(d)*3)))}
 for(const t of this.texts.items){t.life-=dt;t.y-=dt*80}
 for(const pool of [this.guests,this.shots,this.loot,this.texts])pool.sweep()
 if(this.time>=360)this.finish('到点打烊')
 this.offer()
 }}
