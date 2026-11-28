import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { languageFor } from './languages.js';
import { LIMITS, assert } from './domain.js';

export class InfrastructureError extends Error {}

export function requireCompletedContainer(state, clientExit, stoppedByHost) {
  if (state.Status !== 'exited' || state.Error || !Number.isInteger(state.ExitCode))
    throw new InfrastructureError('Docker did not report a completed container');
  if (!stoppedByHost && clientExit !== state.ExitCode)
    throw new InfrastructureError('Docker client and container exit statuses differ');
}

// The target controls its own stderr. A matching VM diagnostic can only
// downgrade a failed execution to inconclusive, never establish a correctness bug.
export function runtimeFailureFor(language, exitCode, stderr, stderrTruncated = false) {
  if (language === 'java' && exitCode === 1) {
    if (/^(?:Exception in thread "[^"\r\n]*" |Caused by: )java\.lang\.OutOfMemoryError(?:[:\r\n]|$)/m.test(stderr))
      return 'memory';
  } else if ((language === 'javascript' || language === 'typescript') && exitCode === 134) {
    if (/^FATAL ERROR: [^\r\n]{0,180}JavaScript heap out of memory\s*$/m.test(stderr))
      return 'memory';
  } else {
    return null;
  }
  return stderrTruncated ? 'diagnostics_truncated' : null;
}

export function dockerArgs(image,name,limits) {
  assert(typeof image==='string' && image && !image.startsWith('-'),'Invalid sandbox image');
  return ['run','--pull=never','--name',name,'--network=none','--read-only','--tmpfs','/tmp:rw,noexec,nosuid,nodev,size=64m',
    ...(limits.multilang?['--tmpfs','/work:rw,exec,nosuid,nodev,size=256m,uid=65534,gid=65534,mode=0700']:[]),
    '--user','65534:65534','--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit',String(LIMITS.pids),
    '--memory',String(limits.memoryBytes),'--memory-swap',String(limits.memoryBytes),
    '--env','PYTHONHASHSEED=12345','--env','PYTHONDONTWRITEBYTECODE=1','--log-driver=none','--interactive',image,
    'python','-I','/runner.py',String(limits.seconds)];
}
function command(executable,args,{input='',timeout=10000,maxBytes=65536}={}) {
  return new Promise((resolve,reject)=>{
    const p=spawn(executable,args,{windowsHide:true,stdio:['pipe','pipe','pipe']});
    const stdout=[],stderr=[]; let bytes=0, overflow=false;
    const timer=setTimeout(()=>p.kill(),timeout);
    p.on('error',e=>{clearTimeout(timer);reject(new InfrastructureError(e.message));});
    p.stdout.on('data',b=>{bytes+=b.length;if(bytes<=maxBytes)stdout.push(b);else{overflow=true;p.kill();}});
    p.stderr.on('data',b=>{if(stderr.reduce((a,x)=>a+x.length,0)<65536)stderr.push(b);});
    p.stdin.on('error',()=>{}); p.stdin.end(input);
    p.on('close',code=>{clearTimeout(timer);resolve({code,stdout:Buffer.concat(stdout),stderr:Buffer.concat(stderr),overflow});});
  });
}
export class DockerSandbox {
  kind='docker';
  constructor({image='ai-falsifier-python:local',docker='docker'}={}) {this.image=image;this.docker=docker;}
  async check() {
    const r=await command(this.docker,['info','--format','{{.OSType}}']);
    if(r.code!==0 || r.stdout.toString().trim()!=='linux') throw new InfrastructureError('A Linux Docker daemon is required');
    const image=await command(this.docker,['image','inspect',this.image,'--format','{{.Id}}']);
    if(image.code!==0) throw new InfrastructureError('Build sandbox image first');
    return {kind:this.kind,imageId:image.stdout.toString().trim()};
  }
  async run(code,input=Buffer.alloc(0),{role='target',seconds=LIMITS.runSeconds,memoryBytes=LIMITS.memoryBytes,maxBytes=LIMITS.outputBytes,language='python',multilang=false,prepareOnly=false}={}) {
    assert(typeof code==='string','Source required');
    language=languageFor(language).id;
    assert(language==='python' || multilang, 'Non-Python source requires a multi-language sandbox');
    const wallSeconds=seconds+(multilang?20:0);
    const name='falsifier-'+randomUUID();
    const args=dockerArgs(this.image,name,{seconds:wallSeconds,memoryBytes,multilang});
    const payload=JSON.stringify({code,input:Buffer.from(input).toString('base64'),role,seed:LIMITS.seed,language,prepareOnly,runSeconds:seconds});
    let timedOut=false,overflow=false,stderrSize=0,stdoutSize=0,stderrTruncated=false;
    const stdout=[],stderr=[]; let timer;
    try {
      const exit=await new Promise((resolve,reject)=>{
        const p=spawn(this.docker,args,{windowsHide:true,stdio:['pipe','pipe','pipe']});
        let stopping=false;
        const stop=()=>{if(!stopping){stopping=true;command(this.docker,['kill',name]).catch(()=>{}).finally(()=>p.kill());}};
        timer=setTimeout(()=>{timedOut=true;stop();},wallSeconds*1000);
        p.on('error',e=>reject(new InfrastructureError(e.message)));
        p.stdout.on('data',b=>{stdoutSize+=b.length; if(stdoutSize<=maxBytes)stdout.push(b); else{overflow=true;stop();}});
        p.stderr.on('data',b=>{
          const remaining=LIMITS.stderrBytes-stderrSize;
          if (b.length > remaining) stderrTruncated=true;
          if(remaining>0){stderr.push(b.subarray(0,remaining));stderrSize+=Math.min(remaining,b.length);}
        });
        p.stdin.on('error',()=>{});p.stdin.end(payload);p.on('close',resolve);
      });
      clearTimeout(timer);
      const stateResult=await command(this.docker,['inspect','--format','{{json .State}}',name]);
      if(stateResult.code!==0) throw new InfrastructureError('Container state unavailable; no benchmark verdict recorded');
      const state=JSON.parse(stateResult.stdout.toString());
      requireCompletedContainer(state,exit,timedOut || overflow);
      const elapsed=(Date.parse(state.FinishedAt)-Date.parse(state.StartedAt))/1000;
      timedOut ||= elapsed>wallSeconds || [137,142,152].includes(state.ExitCode) && !state.OOMKilled;
      if(multilang && state.ExitCode===88) throw new InfrastructureError('The sandbox launcher or compiler failed');
      const diagnostic=Buffer.concat(stderr).toString('utf8');
      const runtimeFailure=multilang ? runtimeFailureFor(language,state.ExitCode,diagnostic,stderrTruncated) : null;
      const mle=state.OOMKilled || state.ExitCode===86 || runtimeFailure==='memory';
      return {compileFailed:multilang && state.ExitCode===87,stdout:Buffer.concat(stdout),stderr:diagnostic,
        exitCode:state.ExitCode,timedOut,mle,overflow,crashed:state.ExitCode!==0,
        uncertainFailure:runtimeFailure==='diagnostics_truncated'};
    } finally {
      clearTimeout(timer);
      const cleanup=await command(this.docker,['rm','--force',name]);
      if(cleanup.code!==0 && !/No such container/i.test(cleanup.stderr.toString())) throw new InfrastructureError('Container cleanup failed');
    }
  }
}

// Explicit scripted test double: never executes code, never accepted by official preflight.
export class MockSandbox {
  kind='mock';
  constructor(handler) {this.handler=handler;this.calls=[];}
  async run(code,input,options) {this.calls.push({code,input,options});return {stdout:Buffer.alloc(0),stderr:'',exitCode:0,timedOut:false,mle:false,overflow:false,crashed:false,...await this.handler(code,input,options)};}
}
