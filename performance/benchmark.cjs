const {buildLocalSummary,inputs,mobile,service,local,history}=require("./fixtures.cjs");
const {performance}=require("node:perf_hooks");
const assert=require("node:assert/strict");
const results={node:process.version};

async function measure(fn,n=9) {
  await fn();
  global.gc?.();
  const samples=[];
  const first=process.cpuUsage();
  let heap=0;
  for(let i=0;i<n;i++) {
    const start=performance.now();
    await fn();
    samples.push(performance.now()-start);
    heap=Math.max(heap,process.memoryUsage().heapUsed);
  }
  const cpu=process.cpuUsage(first);
  return {median_ms:samples.sort((a,b)=>a-b)[n>>1],cpu_ms:(cpu.system+cpu.user)/n/1000,sampled_heap:heap};
}

async function main() {
  for (const [n,r] of [[100,15],[20000,300]]) {
    const {rules,events}=inputs(n,r);
    for(const [i,rule] of rules.entries())rule.active=!!(i%5);
    const cal=mobile();
    const label=String(n);
    results["homeLocal"+label]=await measure(()=>buildLocalSummary(rules,events));
    results["month"+label]=await measure(()=>{cal.reset();cal.view(rules,events,12);});
    const visits=cal.evaluations();
    results["select30_"+label]=await measure(()=>{
      for(let i=1;i<=30;i++) cal.view(rules,events,i);
    },7);
    results["month"+label].evaluations=visits/10;
    const server=service(n);
    try {
      for (const name of ["home","weekly-summary"]) {
        const request=()=>server.request(name);
        const stats=await measure(request);
        const {status,calls,rows}=await request();
        assert.equal(status,200);
        results[name+label]={...stats,queries:calls,result_rows:rows};
      }
    } finally {server.close();}
    const store=local({rules,events});
    results["storage"+label]=await measure(()=>store.events());
    const load=async ()=>{
      store.reads.length=0;
      const [summary,active]=await store.load("self");
      assert.equal(summary.status,"fulfilled");
      assert.equal(active.status,"fulfilled");
    };
    results["load"+label]={...await measure(load),read_count:store.reads.length};
    const log=history(n);
    try{
      const time=await measure(()=>log.request(),5);
      const {body,columns}=await log.request();
      assert.equal(body.items.length,n);
      results["history"+label]={...time,db_values:columns};
    }finally{log.close();}
  }
  console.log(JSON.stringify(results));
}
void main();
