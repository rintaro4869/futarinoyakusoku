const {test}=require("node:test");
const assert=require("node:assert/strict");
const {buildLocalSummary,inputs,mobile,service,local,history}=require("./fixtures.cjs");

test("access checks precede aggregation and event reads",async ()=>{
  const s=service(10,{member:false}),log=history(10);
  try {
    for(const result of [await s.request("home"),await s.request("weekly-summary"),await log.request("approved",false)]){
      assert.equal(result.status,403);
      assert.equal(result.calls,1);
      assert.equal(result.body.code,"FORBIDDEN");
    }
  }finally{s.close();log.close();}
});

test("grouped summaries keep date bounds, negative points, archived rules and reporter identity",async ()=>{
  for(const n of [0,1,2,6,9,1200]){
    const server=service(n);
    try {
      const home=await server.request("home"),weekly=await server.request("weekly-summary");
      assert.ok(home.rows<=10 && home.calls<=7);
      assert.ok(weekly.rows<=12 && weekly.calls<=5);
      const points=[0,0,0,0],approved=Array(12).fill(0);
      let pending=0,open=0,completed=0,settled=0,total=0;
      for(let i=0;i<n;i++){
        points[(i%3?0:2)+(i%2?0:1)]+=i%7-2;
        if(i%6===2)pending++;
        if(i%5===0)i%2?open++:completed++;
        if(i%3===0){approved[i%12]++;total++;}
        if([0,1,3,4].includes(i%6))settled++;
      }
      const h=home.body,w=weekly.body;
      assert.deepEqual([h.my_thank_you,h.my_nobishiro,h.partner_thank_you,h.partner_nobishiro],points);
      assert.deepEqual([h.my_name,h.partner_name,h.pending_events,h.open_repairs],["A","B",pending,open]);
      assert.deepEqual(h.rules.map(r=>r.count),approved.slice(0,10));
      assert.deepEqual(h.rules[0].days_of_week,[0,1,3]);
      assert.deepEqual(w.by_rule.map(r=>r.approved_count),approved);
      assert.equal(w.thank_you_total,points[0]+points[2]);
      assert.equal(w.nobishiro_total,points[1]+points[3]);
      assert.equal(w.approval_rate,settled?total/settled:0);
      assert.equal(w.repair_completion_rate,n?completed/(open+completed):0);
      assert.equal(w.bias_alert,false);
    }finally{server.close();}
  }
});

test("missing partner and one-sided activity handle the alert threshold",async ()=>{
  for(const n of [6,7]){
    const s=service(n,{partner:false,oneReporter:true});
    try{
      const {body:h}=await s.request("home");
      assert.deepEqual([h.partner_name,h.partner_thank_you,h.partner_nobishiro],["パートナー",0,0]);
      assert.equal((await s.request("weekly-summary")).body.bias_alert,n===7);
    }finally{s.close();}
  }
});

test("history returns descending authorized records, preserves nullable dates and limits selected columns",async ()=>{
  const s=history(18);
  try {
    const {body,calls,columns}=await s.request("approved");
    assert.equal(calls,3);
    assert.equal(body.items.length,9);
    assert.ok(columns<=9*7+7*2);
    assert.deepEqual(body.items.map(r=>r.id),["e17","e15","e13","e11","e9","e7","e5","e3","e1"]);
    assert.deepEqual(body.items[0],{id:"e17",rule_id:"r5",status:"approved",report_type:"self",
      note:null,memo:"memo17",created_at:"2026-09-06T15:00:17.000Z",occurred_on:"2026-09-06"});
    assert.equal(body.items[1].occurred_on,null);
    const empty=await s.request("expired");
    assert.deepEqual(empty.body.items,[]);
    assert.equal(empty.calls,2);
  }finally{s.close();}
});

test("monthly dots and selection keep the first recorded routine and update on refresh",()=>{
  const {rules}=inputs(0,3);
  const events=["r1","r1","r0","missing"].map((rule_id,i)=>({rule_id,id:String(i),occurred_on:"2026-09-01"}));
  const view=mobile(),r=view.view(rules,events,1);
  assert.deepEqual(r.thisMonthStats,{routineCount:2,adhocCount:2,total:4});
  assert.deepEqual(r.recordedDates[1],{routine:true,adhoc:true});
  assert.equal(r.selectedDayRoutineEventMap.get("r1").id,"0");
  assert.deepEqual(r.selectedDayDisplayedEvents,[events[2]]);
  assert.ok(view.evaluations()<=rules.length);
  const visits=view.evaluations();
  assert.deepEqual(view.view(rules,events,1),r);
  assert.equal(view.evaluations(),visits);
  assert.deepEqual(view.view(rules,events,2).selectedDayEvents,[]);
  assert.deepEqual(view.view(rules,[],1).recordedDates,{});
  assert.deepEqual(view.view(rules,events,null).selectedDayRules,[]);
});

test("calendar falls back to device time for legacy events",()=>{
  const date=new Date("2026-10-01T01:00:00Z");
  const events=[{id:"1",rule_id:"x",created_at:date.toISOString()}];
  assert.deepEqual(mobile().view([],events,date.getDate(),date.getFullYear(),date.getMonth()).selectedDayEvents,events);
});

test("local totals retain first-match and unknown rule behavior",()=>{
  const data=buildLocalSummary([{id:"a",mode:"routine",point_value:3},{id:"a",mode:"adhoc",point_value:8},
    {id:"b",mode:"adhoc",point_value:"not-a-number"}],["a","a","b","c"].map(rule_id=>({rule_id})));
  assert.deepEqual([data.my_nobishiro,data.my_thank_you],[6,10]);
  assert.deepEqual(data.rules.map(r=>r.count),[2,2,1]);
});

test("a single refresh reads both keys once with no cross-account cache",async ()=>{
  const data=inputs(12,3);
  data.rules[1].active=true;
  const s=local(data);
  const [first,second]=await Promise.all([s.load("a"),s.load()]);
  for(const [home,rules] of [first,second]) {
    assert.equal(home.status,"fulfilled");
    assert.deepEqual(rules.value,[data.rules[1]]);
    assert.deepEqual(home.value.rules.map(r=>r.rule_id),["r1"]);
  }
  assert.deepEqual(s.reads.sort(),["fny_local_events_a","fny_local_events_guest","fny_local_rules_a","fny_local_rules_guest"]);
  const [paired]=await s.load("a","pair");
  assert.deepEqual(paired.value,{id:"pair"});
  assert.equal(s.reads.length,4);
});

test("loading failures stay scoped to dependent results",async ()=>{
  const data=inputs(3,3);
  for(const [key,expected] of [["rules","rejected"],["events","fulfilled"]]){
    const results=await local(data,key).load();
    assert.deepEqual(results.map(r=>r.status),["rejected",expected,"fulfilled","fulfilled"]);
  }
});

test("older memos normalize on each parse and invalid JSON remains empty",async ()=>{
  const data=inputs(3,1);
  data.events[1].memo="";data.events[2].memo="kept";
  const s=local(data),events=await s.events();
  assert.deepEqual(events.map(e=>e.memo),[null,"","kept"]);
  events[0].memo="mutated";
  assert.equal((await s.events())[0].memo,null);
  for(const invalid of ["{","{}","null"])assert.deepEqual(await local(data,"",invalid).events(),[]);
});
