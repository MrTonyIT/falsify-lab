import { assert, validateConfig, sha256 } from './domain.js';
export function estimatedCost(usage,pricing) {
  const {tokensIn=0,tokensOut=0,cachedTokens=0}=usage;
  for(const n of [tokensIn,tokensOut,cachedTokens]) assert(Number.isInteger(n)&&n>=0,'Invalid token usage');
  assert(cachedTokens<=tokensIn,'Invalid cached token count');
  return ((tokensIn-cachedTokens)*pricing.input+cachedTokens*pricing.cachedInput+tokensOut*pricing.output)/1e6;
}
export function configIdentity(c) {
  return sha256(JSON.stringify({endpoint:c.endpoint,model:c.model,reasoningEffort:c.reasoningEffort,maxCompletionTokens:c.maxCompletionTokens,temperature:c.temperature??null,pricing:c.pricing}));
}
export class Budget {
  constructor(limit) {this.limit=limit;this.spent=0;}
  reserve(upperBound) {assert(Number.isFinite(upperBound)&&upperBound>=0,'Invalid reservation');assert(this.spent+upperBound<=this.limit,'Cost guard: insufficient remaining budget');}
  charge(cost) {assert(Number.isFinite(cost)&&cost>=0,'Invalid cost');this.spent+=cost;}
}
// Generic Chat-Completions-compatible HTTP adapter. Compatibility is measured, not assumed.
export class HttpLLM {
  kind='live';
  constructor(config,{fetchImpl=fetch,budget=new Budget(config.costLimitUsd),apiKey=process.env.FALSIFIER_API_KEY,runId=null}={}) {
    this.config=validateConfig(config);this.fetch=fetchImpl;this.budget=budget;this.apiKey=apiKey;this.runId=runId;
  }
  async call(prompt) {
    const c=this.config;
    assert(c.endpoint && this.apiKey,'Provider endpoint and FALSIFIER_API_KEY required');
    assert(new URL(c.endpoint).protocol==='https:','Live provider must use HTTPS');
    // Operator verifies this tokenizer-specific bound during compatibility preflight.
    assert(Number.isInteger(c.maxInputTokens) && c.maxInputTokens>=Buffer.byteLength(prompt),'Prompt exceeds conservative input-token reservation');
    const body={model:c.model,messages:[{role:'user',content:prompt}],reasoning_effort:c.reasoningEffort,max_completion_tokens:c.maxCompletionTokens};
    if(c.temperature!==undefined && c.temperature!==null) body.temperature=c.temperature;
    const maxInputPrice = Math.max(c.pricing.input, c.pricing.cachedInput);
    const request = {method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${this.apiKey}`},body:JSON.stringify(body),signal:AbortSignal.timeout(c.apiTimeoutMs??180000)};
    const reservation = this.budget.reserve((c.maxInputTokens*maxInputPrice+c.maxCompletionTokens*c.pricing.output)/1e6, {runId:this.runId,model:c.model});
    const started=Date.now();
    try {
      const response = await this.fetch(c.endpoint, request);
      if (!response.ok) throw new Error(`Provider HTTP ${response.status}; no automatic retries or parameter changes`);
      const data = await response.json();
      const billed = data.usage;
      assert(billed && Number.isInteger(billed.prompt_tokens) && Number.isInteger(billed.completion_tokens),
        'Provider usage missing: stop, reconcile billing before resuming');
      const usage = {
        tokensIn: billed.prompt_tokens,
        tokensOut: billed.completion_tokens,
        cachedTokens: billed.prompt_tokens_details?.cached_tokens ?? 0,
      };
      const costUsd = estimatedCost(usage, c.pricing);
      this.budget.charge(costUsd, reservation);
      const choice = data.choices?.[0];
      return {
        text: typeof choice?.message?.content === 'string' ? choice.message.content : '',
        ...usage, costUsd, latencyMs: Date.now() - started, providerModel: data.model ?? null,
        finishReason: choice?.finish_reason ?? null, requestId: data.id ?? null,
      };
    } finally {
      this.budget.release?.(reservation);
    }
  }
}
export class MockLLM {
  kind='mock';
  constructor(responses) {this.responses=[...responses];this.prompts=[];}
  async call(prompt) {this.prompts.push(prompt);assert(this.responses.length,'Mock responses exhausted');return {text:this.responses.shift(),tokensIn:0,tokensOut:0,cachedTokens:0,costUsd:0,latencyMs:0,providerModel:'mock'};}
}
