// No user data, credentials, app startup or network. Use the mobile workspace's TS compiler.
const {createRequire} = require("node:module");
const {compileFunction} = require("node:vm");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {DatabaseSync} = require("node:sqlite");
const root = path.join(__dirname, "..");
const ts = createRequire(path.join(root,"apps/mobile/package.json"))("typescript");
const source = name => readFileSync(path.join(root,name),"utf8");

function compile(code, bindings={}) {
  const transpiled = ts.transpileModule(code,{reportDiagnostics:true,compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX
  }});
  assert.equal(transpiled.diagnostics?.length,0);
  const exports={};
  compileFunction(transpiled.outputText,["exports",...Object.keys(bindings)])(exports,...Object.values(bindings));
  return exports;
}

function section(file,start,end) {
  const from=file.indexOf(start);
  const to=file.indexOf(end,from+start.length);
  assert.ok(from>=0 && to>from, "source boundary "+start);
  return file.slice(from,to);
}

const rulesModule=compile(source("apps/mobile/lib/rules.ts"));
const calendar=source("apps/mobile/app/(home)/calendar.tsx");
const home=source("apps/mobile/app/(home)/index.tsx");
const {buildLocalSummary}=compile(section(home,"function safeNum","function MeterBar")+"\nexport {buildLocalSummary}",
  {getWeekLabel:()=>"week",t:key=>key});
const renderPart=section(calendar,"function pad2","function isFutureDate") +
  "\nexport function render(rules,events,calYear,calMonth,selectedDay,useMemo,isRuleActiveOnDate){\n"+
  section(calendar,"const daysInMonth =","function renderRecordedEventCard").replace("const daysInMonth =","const now=new Date(); const daysInMonth =")+
  "\nreturn {recordedDates,thisMonthStats,selectedDayRules,selectedDayEvents,selectedDayRoutineEventMap,selectedDayDisplayedEvents};\n}";
const {render}=compile(renderPart,{getDaysInMonth:(y,m)=>new Date(y,m+1,0).getDate(),getFirstDayOfMonth:()=>0});

function mobile() {
  let cursor=0, evaluations=0;
  const values=[];
  function useMemo(fn, deps) {
    const i=cursor++;
    const previous=values[i];
    if (previous && previous.deps.length===deps.length && deps.every((d,j)=>Object.is(d,previous.deps[j]))) return previous.value;
    const value=fn();
    values[i]={value,deps};
    return value;
  }
  const active=(...args)=>{evaluations++;return rulesModule.isRuleActiveOnDate(...args);};
  return {
    reset(){values.length=0;},
    evaluations:()=>evaluations,
    view(rules,events,day,year=2026,month=8) {
      cursor=0;
      return render(rules,events,year,month,day,useMemo,active);
    }
  };
}

function inputs(n,ruleCount) {
  const rules=Array.from({length:ruleCount},(_,i)=>({
    id:"r"+i,title:"Rule "+i,mode:i%3===0?"adhoc":"routine",point_value:i%7,
    start_date:"2026-03-15",recurrence_type:i%2===0?"weekly":"daily",days_of_week:[0,3,6],
    objective:"毎日",thank_you_threshold:5,nobishiro_threshold:3
  }));
  const events=Array.from({length:n},(_,i)=>({
    id:"e"+i,rule_id:"r"+(i%(ruleCount+2)),
    occurred_on:i%4 ? "2026-"+(i%5===1?"10":"09")+"-"+String(1+(i%30)).padStart(2,"0") : null,
    created_at:new Date(Date.UTC(2026,8,1+(i%30),18,12)).toISOString()
  }));
  return {rules,events};
}

const routes={};
const start=new Date("2026-09-06T15:00:00Z");
const end=new Date("2026-09-13T14:59:59.999Z");
const {summaryRoutes}=compile(source("apps/api/src/routes/hono/summary.ts"),{
  require(name){
    if(name.endsWith("error-codes.js"))return {makeError:code=>({code})};
    if(name.endsWith("rule-compat.js"))return {fetchRulesCompat:(db,id,options)=>db.rules(id,options)};
    if(name.endsWith("week-key.js"))return {getWeekKey:()=>"fixture",weekKeyToRange:()=>({start,end})};
    throw Error("unexpected dependency");
  }
});
summaryRoutes({get(pattern,handler){routes[pattern.split("/").pop()]=handler;}});

// Execute the actual handlers with their ORM operations mapped to an in-memory SQLite fixture.
function service(n,{partner=true,member=true,oneReporter=false}={}) {
  const db=new DatabaseSync(":memory:");
  db.exec("CREATE TABLE events(coupleId TEXT,ruleId TEXT,status TEXT,reporterUserId TEXT,createdAt INTEGER);"+
    "CREATE TABLE points(coupleId TEXT,userId TEXT,weekKey TEXT,pointKind TEXT,points INTEGER);"+
    "CREATE TABLE repairs(coupleId TEXT,status TEXT,createdAt INTEGER);");
  const event=db.prepare("INSERT INTO events VALUES (?,?,?,?,?)");
  const ledger=db.prepare("INSERT INTO points VALUES (?,?,?,?,?)");
  const repair=db.prepare("INSERT INTO repairs VALUES (?,?,?)");
  const rules=Array.from({length:12},(_,i)=>({id:"r"+i,title:"R"+i,mode:"routine",daysOfWeek:"[0,1,3,7]",pointValue:5}));
  const days=+start+123;
  db.exec("BEGIN");
  for(let i=0;i<n;i++) {
    event.run("pair","r"+(i%12),["approved","rejected","pending","approved","expired","other"][i%6],
      oneReporter?"self":i%2?"other":"self",i%2?+start:+end);
    ledger.run("pair",i%3?"self":"other","fixture",i%2?"thank_you":"nobishiro",(i%7)-2);
    if(i%5===0) repair.run("pair",i%2?"open":"completed",days);
  }
  for(const [id,t] of [["else",days],["pair",+start-1],["pair",+end+1]]) {
    event.run(id,"r0","approved","foreign",t);
    repair.run(id,"completed",t);
    ledger.run(id,"self","old","thank_you",999999);
  }
  ledger.run("else","self","fixture","thank_you",999999);
  db.exec("COMMIT");
  const meter={calls:0,rows:0};
  const query=(sql,params=[])=>{
    meter.calls++;
    const data=db.prepare(sql).all(...params);
    meter.rows+=data.length;
    return data;
  };
  const range=where=>{
    assert.equal(where.coupleId,"pair");
    assert.equal(+where.createdAt.gte,+start);
    assert.equal(+where.createdAt.lte,+end);
    return [where.coupleId,+where.createdAt.gte,+where.createdAt.lte];
  };
  function grouped(table,{where,by,_count}) {
    assert.equal(_count._all,true);
    assert.deepEqual(by,table==="repairs"?["status"]:where.status==="approved"?["ruleId"]:["ruleId","status","reporterUserId"]);
    let sql="SELECT "+by.join(",")+", count(*) AS n FROM "+table+" WHERE coupleId=? AND createdAt BETWEEN ? AND ?";
    const params=range(where);
    if (where.status?.in){
      assert.deepEqual(where.status.in,["approved","rejected","expired"]);
      sql+=" AND status IN (?,?,?)";params.push(...where.status.in);
    }else if (where.status){sql+=" AND status=?";params.push(where.status);}
    return query(sql+" GROUP BY "+by.join(","),params).map(({n,...v})=>({...v,_count:{_all:n}}));
  }
  const prisma={
    membership:{findFirst({where}) {
      meter.calls++;
      assert.equal(where.coupleId,"pair");assert.equal(where.leftAt,null);
      if(typeof where.userId==="string"){
        assert.equal(where.userId,"self");
        return member?{userId:"self",displayName:"A"}:null;
      }
      assert.equal(where.userId.not,"self");
      return partner?{userId:"other",displayName:"B"}:null;
    }},
    rules(id,options){meter.calls++;assert.equal(id,"pair");return options?.includeArchived?rules:rules.slice(0,10);},
    pointLedger:{
      aggregate({where}) {
        assert.equal(where.coupleId,"pair");
        const params=[where.coupleId,where.weekKey,where.pointKind];
        const suffix=where.userId?" AND userId=?":"";
        if(where.userId)params.push(where.userId);
        return {_sum:query("SELECT SUM(points) AS points FROM points WHERE coupleId=? AND weekKey=? AND pointKind=?"+suffix,params)[0]};
      },
      groupBy({where,by,_sum}) {
        assert.equal(where.coupleId,"pair");assert.equal(_sum.points,true);
        assert.deepEqual(where.pointKind.in,["thank_you","nobishiro"]);
        assert.deepEqual(by,where.userId?["userId","pointKind"]:["pointKind"]);
        const params=[where.coupleId,where.weekKey,...where.pointKind.in];
        let sql="SELECT "+by.join(",")+",SUM(points) AS total FROM points WHERE coupleId=? AND weekKey=? AND pointKind IN (?,?)";
        if(where.userId){
          assert.deepEqual(where.userId.in,partner?["self","other"]:["self"]);
          sql+=" AND userId IN ("+where.userId.in.map(()=>"?").join(",")+")";
          params.push(...where.userId.in);
        }
        return query(sql+" GROUP BY "+by.join(","),params).map(({total,...v})=>({...v,_sum:{points:total}}));
      }
    },
    ruleEvent:{
      count({where}){return query("SELECT count(*) AS n FROM events WHERE coupleId=? AND status=?",[where.coupleId,where.status])[0].n;},
      findMany({where}){
        const params=range(where);
        if(where.status)params.push(where.status);
        return query("SELECT "+(where.status?"ruleId":"ruleId,status,reporterUserId")+" FROM events WHERE coupleId=? AND createdAt BETWEEN ? AND ?"+(where.status?" AND status=?":""),params);
      },
      groupBy:args=>grouped("events",args)
    },
    repairAction:{
      count({where}){return query("SELECT count(*) AS n FROM repairs WHERE coupleId=? AND status=?",[where.coupleId,where.status])[0].n;},
      findMany({where}){return query("SELECT * FROM repairs WHERE coupleId=? AND createdAt BETWEEN ? AND ?",range(where));},
      groupBy:args=>grouped("repairs",args)
    }
  };
  return {
    close:()=>db.close(),
    async request(name) {
      meter.calls=0;meter.rows=0;
      const response=await routes[name]({req:{param:()=>"pair",query:()=>undefined},
        get:key=>key==="prisma"?prisma:"self",json:(body,status=200)=>({body,status})});
      return {...response,...meter};
    }
  };
}

// Load the actual read functions and the complete Promise.allSettled block.
const firstSource=home.match(/const (?:summary|rules)Source =/)[0];
const {readHome}=compile("export async function readHome(userId,coupleId,remote,{getLocalRules,getLocalEvents}){\n"+
  "const {getHomeSummary,getRules,getRewards,getSeenRewardUnlocks}=remote;\n"+
  section(home,firstSource,"const issues: string[]")+
  "return [summaryResult,rulesResult,rewardsResult,seenUnlocksResult];\n}",
  {buildLocalSummary});

function local({rules,events},fail="",invalid="") {
  const rows={rules:JSON.stringify(rules),events:invalid || JSON.stringify(events)};
  const reads=[];
  const read=async key=>{
    reads.push(key);
    const name=key.split("_")[2];
    assert.ok(Object.hasOwn(rows,name));
    if(name===fail)throw Error("unavailable");
    return rows[name];
  };
  const remote={
    getHomeSummary:async id=>({id}),getRules:async ()=>({items:rules}),
    getRewards:async ()=>[],getSeenRewardUnlocks:async ()=>[]
  };
  const storage=compile(source("apps/mobile/lib/local-mode.ts"),{
    require(name){assert.equal(name,"expo-secure-store");return {getItemAsync:read};}
  });
  return {
    reads,
    load(userId=null,coupleId=null){return readHome(userId,coupleId,remote,storage);},
    events(userId=null){return storage.getLocalEvents(userId);}
  };
}

const eventSource=source("apps/api/src/routes/hono/events.ts");
let listEvents;
compile(section(eventSource,"function formatDateOnlyUTC","type PointKind")+
  section(eventSource,"app.get('/couples/:couple_id/events'","app.post('/events/:event_id/approve'"),
  {app:{get(_,fn){listEvents=fn;}},makeError:code=>({code})});

function history(n) {
  const db=new DatabaseSync(":memory:");
  db.exec("CREATE TABLE events(id TEXT,ruleId TEXT,status TEXT,reportType TEXT,note TEXT,memo TEXT,createdAt INTEGER,"+
    "coupleId TEXT,reporterUserId TEXT,expiresAt INTEGER,reviewedAt INTEGER);"+
    "CREATE TABLE actions(note TEXT,occurrenceDate INTEGER,actionType TEXT,ruleId TEXT,id TEXT,createdAt INTEGER);BEGIN");
  const add=db.prepare("INSERT INTO events VALUES(?,?,?,'self',?,?,?,?,?,?,?)");
  const link=db.prepare("INSERT INTO actions VALUES(?,?,?,?,?,?)");
  for(let i=0;i<n;i++) {
    const time=+start+i*1000;
    add.run("e"+i,"r"+(i%12),i%2?"approved":"pending",null,"memo"+i,time,"pair","self",time+99,time);
    if(i%3)link.run("event:e"+i,+start,"recorded","r"+(i%12),"a"+i,time);
    else link.run("event:e"+i,+start,"skipped","r"+(i%12),"a"+i,time);
  }
  add.run("outside","r0","approved",null,null,+end,"else","self",+end,+end);
  link.run("other",+end,"recorded","r0","b",+end);
  db.exec("COMMIT");
  let columns=0,calls=0;
  const rows=(table,select,clause,params)=>{
    calls++;
    const fields=select?Object.keys(select).filter(k=>select[k]).join(","):"*";
    assert.match(fields,/^[A-Za-z,]+$|^\*$/);
    const data=db.prepare("SELECT "+fields+" FROM "+table+" WHERE "+clause).all(...params);
    columns+=data.length*Object.keys(data[0]??{}).length;
    for(const row of data)for(const name of ["createdAt","occurrenceDate","reviewedAt","expiresAt"])
      if(Object.hasOwn(row,name))row[name]=new Date(row[name]);
    return data;
  };
  return {close:()=>db.close(),async request(status,member=true){
    columns=0;calls=0;
    const prisma={
      membership:{findFirst({where}){
        calls++;
        assert.deepEqual(where,{coupleId:"pair",userId:"self",leftAt:null});
        return member?{userId:"self"}:null;
      }},
      ruleEvent:{findMany({where,orderBy,select}){
        assert.deepEqual(where,{coupleId:"pair",...(status && {status})});
        assert.deepEqual(orderBy,{createdAt:"desc"});
        return rows("events",select,"coupleId=?"+(where.status?" AND status=?":"")+" ORDER BY createdAt DESC",
          where.status?[where.coupleId,where.status]:[where.coupleId]);
      }},
      ruleOccurrenceAction:{findMany({where,select}){
        const ids=where.ruleId.in;
        assert.equal(ids.length,new Set(ids).size);
        assert.equal(where.actionType,"recorded");
        return rows("actions",select,"actionType=? AND ruleId IN ("+ids.map(()=>"?").join(",")+")",
          [where.actionType,...ids]);
      }}
    };
    const response=await listEvents({req:{param:()=>"pair",query:()=>status},
      get:key=>key==="prisma"?prisma:"self",json:(body,status=200)=>({body,status})});
    return {...response,columns,calls};
  }};
}

module.exports={buildLocalSummary,mobile,inputs,service,local,history};
module.exports.handlers = { ...routes, events: listEvents };
