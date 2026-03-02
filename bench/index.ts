// bench/index.ts - Компактный детальный бенчмарк

import { CookieParser } from '../src/parser';
import { CookieFormatDetector } from '../src/format-detector';
import { FileExtractor } from '../src/file-extractor';
import { SetCookieParser } from '../src/parsers/setcookie-parser';
import { CookieFactory } from './cookie-factory';

const TEST_CASES = {
  simpleSetCookie: 'session=abc123; Domain=example.com; Path=/; Secure',
  simpleNetscape: 'example.com\tTRUE\t/\tFALSE\t1234567890\tsession\tabc123',
  simpleJson: '{"name":"test","value":"123","domain":"example.com"}',
  complexSetCookie: 'auth=eyJhbGciOiJIUzI1NiIs; Domain=.example.com; Path=/api; Expires=Wed, 21 Oct 2025 07:28:00 GMT; Max-Age=2592000; Secure; HttpOnly; SameSite=Strict; Partitioned',
  largeValue: `data=${'x'.repeat(4000)}; Domain=example.com`,
};

interface BenchResult {
  name: string;
  iterations: number;
  totalMs: number;
  avgUs: number;
  opsPerSec: number;
  throughput?: string;
}

function formatNum(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return n.toFixed(2);
}

function bench(name: string, fn: () => void, iterations: number): BenchResult {
  for (let i = 0; i < Math.min(100, iterations / 10); i++) fn();
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  const totalMs = performance.now() - start;
  return {
    name,
    iterations,
    totalMs,
    avgUs: (totalMs / iterations) * 1000,
    opsPerSec: iterations / (totalMs / 1000),
  };
}

async function run() {
  console.log('🚀 cookie.ts benchmark\n');
  await CookieFormatDetector.wasm();
  
  const results: BenchResult[] = [];
  const fileResults: BenchResult[] = [];
  
  // SINGLE OPERATIONS
  console.log('━'.repeat(70));
  console.log('SINGLE OPERATIONS (100K iterations each)');
  console.log('━'.repeat(70));
  
  results.push(bench('Set-Cookie (simple)', () => CookieParser.parse(TEST_CASES.simpleSetCookie), 100000));
  results.push(bench('Netscape (simple)', () => CookieParser.parse(TEST_CASES.simpleNetscape), 100000));
  results.push(bench('JSON (simple)', () => CookieParser.parse(TEST_CASES.simpleJson), 100000));
  results.push(bench('Set-Cookie (complex)', () => CookieParser.parse(TEST_CASES.complexSetCookie), 100000));
  
  console.log(`\nOperation              Ops/sec    Avg(μs)    Total(ms)  vs baseline`);
  console.log('─'.repeat(70));
  const baseline = results[0].opsPerSec;
  results.forEach((r, i) => {
    const diff = i === 0 ? 'baseline' : `${((r.opsPerSec / baseline - 1) * 100).toFixed(1)}%`;
    console.log(`${r.name.padEnd(22)} ${formatNum(r.opsPerSec).padStart(8)}  ${r.avgUs.toFixed(2).padStart(8)}μs  ${r.totalMs.toFixed(1).padStart(8)}ms  ${diff.padStart(10)}`);
  });
  
  // FILE PARSING
  console.log('\n' + '━'.repeat(70));
  console.log('FILE PARSING');
  console.log('━'.repeat(70));
  
  const smallFile = CookieFactory.generateMixedFile({ totalLines: 100 });
  const mediumFile = CookieFactory.generateMixedFile({ totalLines: 1000 });
  const largeFile = CookieFactory.generateMixedFile({ totalLines: 10000 });
  const xlFile = CookieFactory.generateMixedFile({ totalLines: 100000 });
  
  // Small: 1000 iterations
  const smallStart = performance.now();
  let cookiesParsed = 0;
  for (let i = 0; i < 1000; i++) {
    const res = CookieParser.parse(smallFile);
    cookiesParsed += res.cookies.length;
  }
  const smallMs = performance.now() - smallStart;
  fileResults.push({
    name: 'Small (100 lines)',
    iterations: 1000,
    totalMs: smallMs,
    avgUs: smallMs,
    opsPerSec: 1000 / (smallMs / 1000),
    throughput: `${formatNum(cookiesParsed / (smallMs / 1000))} cookies/s`,
  });
  
  // Medium: 100 iterations
  const medStart = performance.now();
  cookiesParsed = 0;
  for (let i = 0; i < 100; i++) {
    const res = CookieParser.parse(mediumFile);
    cookiesParsed += res.cookies.length;
  }
  const medMs = performance.now() - medStart;
  fileResults.push({
    name: 'Medium (1K lines)',
    iterations: 100,
    totalMs: medMs,
    avgUs: medMs / 100,
    opsPerSec: 100 / (medMs / 1000),
    throughput: `${formatNum(cookiesParsed / (medMs / 1000))} cookies/s`,
  });
  
  // Large: 10 iterations
  const largeStart = performance.now();
  cookiesParsed = 0;
  for (let i = 0; i < 10; i++) {
    const res = CookieParser.parse(largeFile, { chunk: 50000 });
    cookiesParsed += res.cookies.length;
  }
  const largeMs = performance.now() - largeStart;
  fileResults.push({
    name: 'Large (10K lines, chunked)',
    iterations: 10,
    totalMs: largeMs,
    avgUs: largeMs / 10,
    opsPerSec: 10 / (largeMs / 1000),
    throughput: `${formatNum(cookiesParsed / (largeMs / 1000))} cookies/s`,
  });
  
  // XL: 1 iteration
  const xlStart = performance.now();
  const xlRes = CookieParser.parse(xlFile, { chunk: 50000 });
  const xlMs = performance.now() - xlStart;
  fileResults.push({
    name: 'XL (100K lines, chunked)',
    iterations: 1,
    totalMs: xlMs,
    avgUs: xlMs,
    opsPerSec: 1 / (xlMs / 1000),
    throughput: `${formatNum(xlRes.cookies.length / (xlMs / 1000))} cookies/s`,
  });
  
  console.log(`\nFile size              Time(ms)  Ops/sec   Throughput         Cookies`);
  console.log('─'.repeat(70));
  fileResults.forEach(r => {
    const cookieCount = r.name.includes('100K') ? xlRes.cookies.length : 
                       r.name.includes('10K') ? cookiesParsed / 10 :
                       r.name.includes('1K') ? cookiesParsed / 100 : 
                       cookiesParsed / 1000;
    console.log(`${r.name.padEnd(24)} ${r.totalMs.toFixed(1).padStart(8)}  ${formatNum(r.opsPerSec).padStart(8)}  ${(r.throughput || '-').padStart(17)}  ${Math.round(cookieCount).toString().padStart(7)}`);
  });
  
  // STRESS TESTS
  console.log('\n' + '━'.repeat(70));
  console.log('STRESS TESTS');
  console.log('━'.repeat(70));
  
  const stressResults: BenchResult[] = [];
  stressResults.push(bench('Large value (4KB)', () => CookieParser.parse(TEST_CASES.largeValue), 50000));
  
  const jsonArray = JSON.stringify([...Array(10)].map((_, i) => ({ name: `c${i}`, value: `v${i}`, domain: 'example.com' })));
  stressResults.push(bench('JSON array (10 items)', () => CookieParser.parse(jsonArray), 50000));
  
  const jsonArray100 = JSON.stringify([...Array(100)].map((_, i) => ({ name: `c${i}`, value: `v${i}`, domain: 'example.com' })));
  stressResults.push(bench('JSON array (100 items)', () => CookieParser.parse(jsonArray100), 10000));
  
  const mixed50 = CookieFactory.generateMixedFile({ totalLines: 50 });
  stressResults.push(bench('Mixed format (50 lines)', () => CookieParser.parse(mixed50), 5000));
  
  const mixed100 = CookieFactory.generateMixedFile({ totalLines: 100 });
  stressResults.push(bench('Mixed format (100 lines)', () => CookieParser.parse(mixed100), 2000));
  
  stressResults.push(bench('Detector: Set-Cookie', () => CookieFormatDetector.detect(TEST_CASES.simpleSetCookie), 100000));
  stressResults.push(bench('Detector: Netscape', () => CookieFormatDetector.detect(TEST_CASES.simpleNetscape), 100000));
  stressResults.push(bench('Detector: JSON', () => CookieFormatDetector.detect(TEST_CASES.simpleJson), 100000));
  
  console.log(`\nTest                   Ops/sec    Avg(μs)    Total(ms)  Slowdown`);
  console.log('─'.repeat(70));
  stressResults.forEach(r => {
    const slowdown = ((baseline / r.opsPerSec)).toFixed(1) + 'x';
    console.log(`${r.name.padEnd(22)} ${formatNum(r.opsPerSec).padStart(8)}  ${r.avgUs.toFixed(2).padStart(8)}μs  ${r.totalMs.toFixed(1).padStart(8)}ms  ${slowdown.padStart(7)}`);
  });
  
  // COMPONENT BENCHMARK
  console.log('\n' + '━'.repeat(70));
  console.log('COMPONENT TIMING (breakdown)');
  console.log('━'.repeat(70));
  
  const sampleCookie = 'session=abc123; Domain=example.com; Path=/; Secure; HttpOnly; SameSite=Strict';
  const iterations = 100000;
  
  // Extract timing
  const extractStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    FileExtractor.extractCookieLines(sampleCookie);
  }
  const extractMs = performance.now() - extractStart;
  
  // Detect timing  
  const detectStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    CookieFormatDetector.detect(sampleCookie);
  }
  const detectMs = performance.now() - detectStart;
  
  // Parse timing
  const parseStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    SetCookieParser.parse(sampleCookie);
  }
  const parseMs = performance.now() - parseStart;
  
  // Full timing
  const fullStart = performance.now();
  for (let i = 0; i < iterations; i++) {
    CookieParser.parse(sampleCookie);
  }
  const fullMs = performance.now() - fullStart;
  
  console.log(`\nStage                  Time(ms)   % of total   Ops/sec`);
  console.log('─'.repeat(70));
  console.log(`${'FileExtractor'.padEnd(22)} ${extractMs.toFixed(1).padStart(8)}  ${((extractMs/fullMs)*100).toFixed(1).padStart(10)}%  ${formatNum(iterations/(extractMs/1000)).padStart(8)}`);
  console.log(`${'FormatDetector'.padEnd(22)} ${detectMs.toFixed(1).padStart(8)}  ${((detectMs/fullMs)*100).toFixed(1).padStart(10)}%  ${formatNum(iterations/(detectMs/1000)).padStart(8)}`);
  console.log(`${'SetCookieParser'.padEnd(22)} ${parseMs.toFixed(1).padStart(8)}  ${((parseMs/fullMs)*100).toFixed(1).padStart(10)}%  ${formatNum(iterations/(parseMs/1000)).padStart(8)}`);
  console.log('─'.repeat(70));
  console.log(`${'FULL PARSE'.padEnd(22)} ${fullMs.toFixed(1).padStart(8)}  ${'100.0'.padStart(10)}%  ${formatNum(iterations/(fullMs/1000)).padStart(8)}`);
  console.log(`Overhead: ${((fullMs - extractMs - detectMs - parseMs)/fullMs*100).toFixed(1)}%`);
  
  // SUMMARY
  console.log('\n' + '━'.repeat(70));
  console.log('SUMMARY');
  console.log('━'.repeat(70));
  
  const allResults = [...results, ...stressResults.filter(r => !r.name.includes('lines'))];
  const avgOps = allResults.reduce((s, r) => s + r.opsPerSec, 0) / allResults.length;
  const minOps = Math.min(...allResults.map(r => r.opsPerSec));
  const maxOps = Math.max(...allResults.map(r => r.opsPerSec));
  
  console.log(`Avg: ${formatNum(avgOps)}/s | Min: ${formatNum(minOps)}/s | Max: ${formatNum(maxOps)}/s | Range: ${(maxOps/minOps).toFixed(1)}x`);
  console.log('');
}

run().catch(console.error);
export { run };
