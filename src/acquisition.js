import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assert,sha256 } from './domain.js';
import { parse } from 'parse5';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export function decodeHtml(s) {
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(full,v)=>{if(v[0]==='#')return String.fromCodePoint(v[1].toLowerCase()==='x'?parseInt(v.slice(2),16):parseInt(v.slice(1),10));assert(v in named,`Unsupported HTML entity ${v}; use manual import`);return named[v];});
}
function* descendants(root) {
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    yield node;
    const children = node.childNodes ?? [];
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]);
  }
}

function attribute(node, name) {
  return node.attrs?.find((item) => item.name === name)?.value;
}

function inlineText(root) {
  const chunks = [];
  for (const node of descendants(root)) {
    if (node === root || node.nodeName === '#comment') continue;
    if (node.nodeName === '#text') chunks.push(node.value);
    else if (node.tagName === 'br') chunks.push('\n');
    else assert(['span', 'code', 'b', 'em', 'strong', 'i'].includes(node.tagName),
      'Unsupported element in preformatted text; use manual import');
  }
  return chunks.join('');
}

function preText(pre) {
  const rows = pre.childNodes.filter((node) => node.tagName === 'div');
  if (!rows.length) return inlineText(pre);
  assert(pre.childNodes.every((node) => node.tagName === 'div' || node.nodeName === '#comment' ||
    (node.nodeName === '#text' && !node.value.trim())), 'Mixed sample line formats; use manual import');
  return rows.map(inlineText).join('\n');
}

export function extractSource(html) {
  const blocks = [...descendants(parse(html))].filter((node) =>
    node.tagName === 'pre' && attribute(node, 'id') === 'program-source-text');
  assert(blocks.length === 1, 'Expected one source block; use manual import');
  return preText(blocks[0]);
}

export function extractSamples(html) {
  const samples = [];
  for (const section of descendants(parse(html))) {
    if (section.tagName !== 'div') continue;
    const classes = (attribute(section, 'class') ?? '').split(/\s+/);
    const input = classes.includes('input'), output = classes.includes('output');
    if (!input && !output) continue;
    const blocks = [...descendants(section)].filter((node) => node.tagName === 'pre');
    assert(input !== output && blocks.length === 1, 'Ambiguous sample block; use manual import');
    const value = preText(blocks[0]);
    const last = samples.at(-1);
    if (input) {
      assert(!last || 'output' in last, 'Missing sample output; use manual import');
      samples.push({ input: value });
    } else {
      assert(last && !('output' in last), 'Unexpected sample output; use manual import');
      last.output = value;
    }
  }
  assert(samples.length && 'output' in samples.at(-1), 'Incomplete sample pairs; use manual import');
  return samples;
}
export class CodeforcesClient {
  constructor(cacheDirectory,{fetchImpl=fetch,intervalMs=2000}={}) {assert(intervalMs>=2000,'Crawl interval must be at least two seconds');this.directory=cacheDirectory;this.fetch=fetchImpl;this.interval=intervalMs;this.last=0;this.queue=Promise.resolve();}
  get(path) {
    assert(/^\/(api\/contest\.status\?|contest\/\d+\/(submission\/\d+|problem\/[A-Z]\d*)$)/.test(path),'Only metadata, submission and public problem pages allowed');
    const work=async()=>{
      const file=join(this.directory,sha256(path).slice(7)+'.txt');
      try{return await readFile(file,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
      await delay(Math.max(0,this.last+this.interval-Date.now()));this.last=Date.now();
      const r=await this.fetch('https://codeforces.com'+path,{headers:{'User-Agent':'AI-Falsifier-Research/0.1'},signal:AbortSignal.timeout(30000)});
      assert(r.ok,`Codeforces HTTP ${r.status}; stop rather than bypass access controls`);const body=await r.text();
      await mkdir(this.directory,{recursive:true});await writeFile(file,body,'utf8');return body;
    };
    const result=this.queue.then(work);this.queue=result.catch(()=>{});return result;
  }
  async submissions(contestId,index,{pages=1,count=1000,allowRuntimeError=false}={}) {
    assert(Number.isInteger(contestId)&&contestId>0&&/^[A-Z]\d*$/.test(index),'Invalid problem identity');
    const results=[];
    for(let page=0;page<pages;page++) {
      const response=JSON.parse(await this.get(`/api/contest.status?contestId=${contestId}&from=${page*count+1}&count=${count}`));assert(response.status==='OK','Codeforces API failure');
      results.push(...response.result.filter(s=>s.problem.index===index&&/python|pypy/i.test(s.programmingLanguage)&&['ACCEPTED','WRONG_ANSWER',...(allowRuntimeError?['RUNTIME_ERROR']:[])].includes(s.verdict)));
      if(response.result.length<count)break;
    }return results;
  }
  async source(contest,id) {assert(Number.isInteger(contest)&&Number.isInteger(id),'Numeric IDs required');return extractSource(await this.get(`/contest/${contest}/submission/${id}`));}
  async problem(contest,index) {assert(Number.isInteger(contest)&&/^[A-Z]\d*$/.test(index),'Invalid problem');const html=await this.get(`/contest/${contest}/problem/${index}`);return {html,samples:extractSamples(html),statementReviewRequired:true};}
}
