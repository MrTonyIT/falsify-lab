import assert from "node:assert/strict";
import { assertViewportFits, withBrowserLab } from "./browser-lab.mjs";

await withBrowserLab("web-leetcode", async (page, base) => {
  await page.goto(base);
  await page
    .locator(".sidebar nav")
    .getByRole("button", { name: "LeetCode" })
    .click();
  const problem = page.getByLabel("Practice problem");
  const source = page.getByLabel("Practice solution");
  const status = page.locator(".lc-actions [role=status]");
  async function check(id, code, passed, total) {
    await problem.selectOption(id);
    await source.fill(code);
    await page.getByRole("button", { name: "Run local cases" }).click();
    await page.waitForFunction(
      () =>
        !!document.querySelector(".lc-actions [role=status]")?.textContent ||
        !!document.querySelector(".lc-editor [role=alert]"),
    );
    assert.equal(
      await status.textContent(),
      passed + " / " + total + " local cases passed",
      await page.locator(".lc-practice").innerText(),
    );
  }
  const twoSum = `var twoSum = function(nums,target) {
    for (let i=0; i<nums.length; i++) for (let j=i+1; j<nums.length; j++)
      if (nums[i]+nums[j] === target) return [j,i];
  };`;
  await page.getByRole("button", { name: "Try a debugging example" }).click();
  await page.getByText("7 / 9 local cases passed").waitFor();
  const zeroCase = page
    .locator(".lc-cases article")
    .filter({ hasText: "[[0,5],5]" });
  await zeroCase.getByText("Show a hint").click();
  await zeroCase
    .getByText("Which values does a truthiness check discard?")
    .waitFor();
  await page.getByRole("button", { name: "Search small inputs" }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Counterexample found." })
    .waitFor();
  assert.equal(await page.locator(".lc-cases article").count(), 1);
  assert.deepEqual(await page.locator(".lc-cases dd").allTextContents(), [
    "[[-2,0],-2]",
    "[0,1]",
    "[]",
  ]);
  await page.getByText("Try your own Two Sum input").click();
  await page.getByRole("button", { name: "Check this input" }).click();
  await page.getByText("0 / 1 local cases passed").waitFor();
  await page.getByLabel("Array and target (JSON)").fill("[[1,1,1],2]");
  await page.getByRole("button", { name: "Check this input" }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "exactly one valid pair" })
    .waitFor();
  await check("two-sum", twoSum, 9, 9);
  await page.getByRole("button", { name: "Search small inputs" }).click();
  await page
    .getByText("All inputs in this domain passed. 265 inputs checked")
    .waitFor();
  await check("two-sum", "function twoSum() { return [0,0]; }", 0, 9);
  await source.fill("function twoSum() { throw new Error('No answer'); }");
  await page.getByRole("button", { name: "Search small inputs" }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Search stopped on an execution error." })
    .waitFor();
  assert.equal(
    await page.locator(".lc-cases dd").last().innerText(),
    "No answer",
  );
  await check(
    "reverse-linked-list",
    `function reverseList(head) {
    let result=null;
    for (let node=head; node; node=node.next) result = new ListNode(node.val,result);
    return result;
  }`,
    6,
    6,
  );
  await check(
    "lru-cache",
    `class LRUCache {
    constructor(capacity) { this.capacity=capacity; this.map=new Map(); }
    get(key) {
      if (!this.map.has(key)) return -1;
      const v=this.map.get(key); this.put(key,v); return v;
    }
    put(key,v) {
      this.map.delete(key); this.map.set(key,v);
      if(this.map.size>this.capacity) this.map.delete(this.map.keys().next().value);
    }
  }`,
    4,
    4,
  );
  await check(
    "first-bad-version",
    `var solution = isBadVersion => n => {
    let low=1, high=n;
    while(low < high) {
      const mid=low+Math.floor((high-low)/2);
      if (isBadVersion(mid)) high=mid; else low=mid+1;
    }
    return low;
  };`,
    5,
    5,
  );
  const sql =
    "SELECT a.state, a.city, p.lastName, p.firstName FROM Person p LEFT JOIN Address a ON p.personId=a.personId ORDER BY p.personId DESC";
  await check("combine-two-tables", sql, 5, 5);
  await check(
    "combine-two-tables",
    sql.replace("LEFT JOIN", "INNER JOIN"),
    2,
    5,
  );
  await check("combine-two-tables", sql + "; SELECT 1;", 0, 5);
  await check(
    "combine-two-tables",
    sql.replace("SELECT ", "SELECT DISTINCT "),
    3,
    5,
  );
  await problem.selectOption("custom");
  await page.getByLabel("Function name").fill("combine");
  await page.getByLabel("Arguments (JSON array)").fill("[3,4]");
  await page.getByLabel("Expected result (JSON)").fill('{"x":3,"y":4}');
  await check("custom", "const combine = (x,y) => ({y,x});", 1, 1);
  await check("custom", "function combine() { while (true) {} }", 0, 1);
  await check("custom", "function combine(){ return 0; }", 0, 1);
  await page.getByLabel("Function name").fill("input");
  await check("custom", "const input = (x,y) => ({x,y});", 1, 1);
  await page.getByLabel("Expected result (JSON)").fill("{}");
  await check("custom", "async function input() { return {}; }", 0, 1);
  await page.getByLabel("Arguments (JSON array)").fill("{");
  await page.getByRole("button", { name: "Run local cases" }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "Enter valid JSON" })
    .waitFor();
  await problem.selectOption("two-sum");
  await source.fill(twoSum);
  await page.reload();
  assert.equal(await source.inputValue(), twoSum);
  await page.setViewportSize({ width: 390, height: 844 });
  await assertViewportFits(page, "LeetCode mobile practice");
  await page.getByLabel("Interface language").selectOption("vi");
  await page.getByRole("button", { name: "Chạy kiểm thử" }).click();
  await page.getByText("9 / 9 ca kiểm thử đạt").waitFor();
  console.log(
    "LeetCode browser checks passed: 29 fixed cases, 265 small Two Sum inputs, debugging hints, custom functions, timeout, Vietnamese and mobile.",
  );
});
