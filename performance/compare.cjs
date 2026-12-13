// Run with the same fixtures copied to the pre-change checkout's performance directory.
const assert=require("node:assert/strict");
const path=require("node:path");
const current=require("./fixtures.cjs");
const previous=require(path.resolve(process.argv[2],"performance","fixtures.cjs"));

async function compare() {
  let cases=0;
  for(const [n,r] of [[0,0],[1,3],[200,17],[789,40],[2048,116]]){
    const {rules,events}=current.inputs(n,r);
    for(let i=0;i<rules.length;i++)rules[i].active=!!(i%4);
    if(r)rules.push({...rules[0],mode:"routine",active:true,point_value:501});
    events.push(...["2026-9-2","bogus","2026-02-28","2026-09-30","2026-10-01",null].map((occurred_on,i)=>({
      id:"special-"+i,occurred_on,created_at:"2026-10-01T01:00:00Z",rule_id:"r0",memo:i?"":null
    })));
    const variants=[previous,current].map(api=>api.mobile());
    for(const [year,month,day] of [[2026,8,null],[2026,8,30],[2026,9,1],[2026,1,28],[2025,8,6],
      ...Array.from({length:30},(_,i)=>[2026,8,i+1])]){
      const [a,b]=variants.map(v=>v.view(rules,events,day,year,month));
      assert.deepEqual(b,a);
      cases++;
    }
    assert.deepEqual(current.buildLocalSummary(rules,events),previous.buildLocalSummary(rules,events));
    const [old,now]=[previous,current].map(api=>api.local({rules,events}));
    assert.deepEqual(await now.events("a"),await old.events("a"));
    const [was,after]=await Promise.all([old.load("a"),now.load("a")]);
    assert.equal(after[0].status,"fulfilled");
    assert.deepEqual(after[0],was[0]);
    assert.deepEqual(after[1].value,was[1].value.filter(r=>r.active));
    cases+=4;
    const servers=[previous,current].map(api=>api.history(n));
    try {
      for (const status of [undefined,"pending","expired","approved"]) {
        const [a,b]=await Promise.all(servers.map(server=>server.request(status)));
        assert.deepEqual(b.body,a.body);
        assert.equal(b.status,a.status);
        cases++;
      }
    } finally {for (const s of servers)s.close();}
  }
  for(const n of [0,1,2,3,7,41,999,4000]){
    for(const opts of [{},{member:false},{oneReporter:true},{partner:false}]){
      const servers=[previous,current].map(api=>api.service(n,opts));
      try {
        for(const route of ["home","weekly-summary"]){
          const [a,b]=await Promise.all(servers.map(server=>server.request(route)));
          assert.deepEqual(b.body,a.body);
          assert.equal(b.status,a.status);
          cases++;
        }
      }finally{for (const s of servers)s.close();}
    }
  }
  console.log("differential cases",cases,process.env.TZ);
}
void compare();
