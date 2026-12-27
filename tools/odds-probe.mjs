import fs from 'node:fs';
fs.mkdirSync('probe',{recursive:true});
const UA={'User-Agent':'PodiumPicks/1.0 (https://github.com/johnlbabineau-cmd/podium-picks-2027)',Accept:'application/json'};
const log=[];const get=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(40000)});if(r.ok)return await r.json();log.push(r.status+' '+u.slice(0,160));if(r.status===404||r.status===403)return null}catch(e){log.push('ERR '+e.message+' '+u.slice(0,120))}await new Promise(k=>setTimeout(k,1500*(i+1)))}return null};
const RE=/\bf1\b|formula ?(1|one)|grand prix|nascar|daytona|indy ?car|indy(anapolis)? ?500|le mans|\bwrc\b|rally|\bwec\b|endurance|\bimsa\b|rolex 24|supercars|bathurst|n.rburgring|\bspa 24|24 hours|motorsport|motogp|constructor/i;
const K='https://api.elections.kalshi.com/trade-api/v2';
const all=await get(K+'/series?category=Sports');const series=(all?.series||[]);const pick=series.filter(s=>RE.test(s.title+' '+s.ticker+' '+(s.tags||[]).join(' ')));
fs.writeFileSync('probe/kalshi-series.json',JSON.stringify({total:series.length,pick:pick.map(s=>[s.ticker,s.title,s.tags])},null,0));
const kev=[];for(const s of pick){let cursor='';for(let p=0;p<3;p++){const e=await get(`${K}/events?series_ticker=${s.ticker}&status=open&with_nested_markets=true&limit=100${cursor?'&cursor='+cursor:''}`);for(const x of e?.events||[])kev.push(x);cursor=e?.cursor;if(!cursor)break}await new Promise(k=>setTimeout(k,120))}
fs.writeFileSync('probe/kalshi-events.json',JSON.stringify(kev));
const P='https://gamma-api.polymarket.com';const pev=new Map();
for(const t of ['formula1','f1','nascar','indycar','motorsports','racing','wrc','le-mans','daytona-500','daytona','motogp'])for(let o=0;o<300;o+=100){const e=await get(`${P}/events?closed=false&active=true&limit=100&offset=${o}&tag_slug=${t}`);if(!Array.isArray(e)||!e.length)break;e.forEach(x=>pev.set(x.id,x));if(e.length<100)break}
for(const q of ['f1 2027','formula 1 champion','constructors champion','nascar 2027','nascar cup champion','daytona 500','indy 500','le mans','rally championship','imsa','wec','daytona 24','bathurst','supercars championship','nurburgring','spa 24','monaco grand prix']){const r=await get(`${P}/public-search?q=${encodeURIComponent(q)}&limit_per_type=20&events_status=active`);for(const x of r?.events||[])if(RE.test(x.title))pev.set(x.id,x)}
fs.writeFileSync('probe/poly-events.json',JSON.stringify([...pev.values()]));
fs.writeFileSync('probe/log.txt',log.join('\n')+'\n');
