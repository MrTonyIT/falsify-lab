import test from 'node:test';
import assert from 'node:assert/strict';
import { smokeProblem,validate } from '../fixtures/sum-problem.js';
import { testValidator,permutation,tree } from '../src/validators.js';
import { stratifiedSplit,qualityAudit,corpusIdentity } from '../src/corpus.js';
import { extractSource,extractSamples,CodeforcesClient } from '../src/acquisition.js';

test('HTML imports preserve encoded code and wrapped sample lines and reject ambiguous structure', () => {
  assert.equal(extractSource('<pre class="src" id="program-source-text"><span>a &lt; b</span><br>print(&quot;&amp;lt;&quot;)</pre>'),
    'a < b\nprint("&lt;")');
  const input = '<div class="example input"><div class="title">Input</div><pre><div>2</div>\n<div></div>\n<div><span>3</span> 4</div></pre></div>';
  const output = '<div class="output"><pre>7</pre></div>';
  assert.deepEqual(extractSamples(input + output), [{ input: '2\n\n3 4', output: '7' }]);
  for (const markup of [output + input, input + input + output, input]) assert.throws(() => extractSamples(markup));
  assert.throws(() => extractSource('<pre id="program-source-text"><table></table></pre>'));
});
import { validateProblem } from '../src/domain.js';
import { lineChecker } from '../src/checkers.js';
test('fixture validator enforces aggregate, range and format constraints',async()=>{await testValidator(smokeProblem());assert.equal(validate(Buffer.from('1\n1\n0\nEXTRA')).ok,false);});
test('corpus entries require source, distinct authors and a supported output contract', () => {
  const fixture = smokeProblem();
  const corpus = { ...fixture, oracleSource: 'corpus' };
  assert.throws(() => validateProblem(corpus), /named authors/);
  corpus.references = fixture.references.map((ref, i) => ({
    ...ref, author: 'author-' + i, verdict: 'ACCEPTED',
  }));
  assert.equal(validateProblem(corpus), corpus);
  assert.throws(() => validateProblem({ ...corpus, checkerName: 'float' }), /Float tolerance/);
  assert.throws(() => validateProblem({ ...corpus, checker: lineChecker }), /profile/);
  assert.throws(() => validateProblem({ ...corpus, exclusions: ['multiple valid answers'] }), /Unsupported/);
  corpus.references[1].code = corpus.references[0].code.replaceAll('\n', '\r\n') + '\r\n';
  assert.throws(() => validateProblem(corpus), /distinct reference sources/);
});
test('structural validator helpers reject cycles and duplicates',()=>{assert(permutation([3,1,2],3));assert(!permutation([1,1],2));assert(tree([[1,2],[2,3]],3));assert(!tree([[1,2],[2,1]],3));});
test('split reproducible, stratified and disjoint; sample gate cannot be skipped',()=>{const pool=Array.from({length:25},(_,i)=>({id:i,passedTestCount:i+1,samplePassed:true}));const a=stratifiedSplit(pool);assert.equal(a.dev.length,15);assert.equal(a.heldOut.length,10);assert.deepEqual(a,stratifiedSplit(pool));assert(!a.dev.some(s=>a.heldOut.some(t=>t.id===s.id)));assert.throws(()=>stratifiedSplit(pool.map(s=>({...s,samplePassed:false}))));});
test('sample filtering actually executes each target and detects failure',async()=>{let count=0;const p=smokeProblem();const result=await qualityAudit(p,{prepare:async()=>({expected:Buffer.from('3')}),judge:async(p,t)=>{count++;return {verdict:t.split==='dev'?'survived':'kill'};}});assert.equal(count,2);assert.equal(result.rejected.length,1);assert.equal(result.accepted.length,1);assert(corpusIdentity([p]).startsWith('sha256:'));});
test('HTML source and sample parsing; unknown pages fail closed',()=>{assert.equal(extractSource('<pre id="program-source-text">print(&quot;&lt;&quot;)\n</pre>'),'print("<")\n');assert.deepEqual(extractSamples('<div class="input"><pre>1<br>2</pre></div><div class="output"><pre>3</pre></div>'),[{input:'1\n2',output:'3'}]);assert.throws(()=>extractSource('challenge'));assert.throws(()=>new CodeforcesClient('private',{intervalMs:1}));assert.throws(()=>new CodeforcesClient('private').get('/contest/1/hacks'));});
