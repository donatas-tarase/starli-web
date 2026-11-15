import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { ReadingMeter } from '../labs/dd-reading-state.mjs';

function fixture() {
  const events = [];
  const meter = new ReadingMeter((name, data) => events.push({ name, ...data }));
  meter.start(0);
  return { meter, events, names: () => events.map(x => x.name) };
}
function advance(meter, from, to) {
  for (let time = from + 1000; time <= to; time += 1000) meter.tick(time);
}

test('a tab left open without an interaction earns no active reading time', () => {
  const {meter, names} = fixture();
  meter.setActive(0, true);
  advance(meter, 0, 120000);
  assert.equal(meter.activeMs, 0);
  assert.deepEqual(names(), ['dd_article_view']);
});
test('idle cutoff counts exactly 30 seconds, pauses, and resumes after input', () => {
  const {meter, names} = fixture();
  meter.setActive(0, true); meter.input(0);
  advance(meter, 0, 60000);
  assert.equal(meter.activeMs, 30000);
  meter.input(60000); advance(meter, 60000, 90000);
  assert.equal(meter.activeMs, 60000);
  assert.equal(names().filter(x => x === 'dd_read_30s').length, 1);
  assert.ok(names().includes('dd_read_60s'));
});
test('hidden, unfocused or off-article time cannot accumulate', () => {
  const {meter} = fixture();
  meter.input(0); meter.setActive(0, true);
  advance(meter, 0, 5000); meter.setActive(5000, false);
  advance(meter, 5000, 20000);
  assert.equal(meter.activeMs, 5000);
  meter.setActive(20000, true); advance(meter, 20000, 25000);
  assert.equal(meter.activeMs, 10000);
});
test('browser sleep and delayed timers cannot become reading time', () => {
  const {meter} = fixture();
  meter.input(0); meter.setActive(0, true); meter.tick(1000); meter.tick(121000);
  assert.equal(meter.activeMs, 1000);
});
test('depth is bounded and milestones need input; engagement needs time AND depth', () => {
  const {meter, names} = fixture();
  meter.setActive(0, true); meter.scroll(100);
  assert.equal(meter.depth, 0);
  meter.input(0); meter.scroll(NaN); meter.scroll(90); meter.scroll(90); meter.scroll(50);
  assert.equal(names().filter(x => x === 'dd_scroll_90').length, 1);
  assert.ok(!names().includes('dd_engaged_read'));
  advance(meter, 0, 30000);
  assert.equal(names().filter(x => x === 'dd_engaged_read').length, 1);
  meter.scroll(200); assert.equal(meter.depth, 100);
});
test('summary deltas do not double count on flush, hide, app click or restore', () => {
  const {meter, events, names} = fixture();
  meter.input(0); meter.setActive(0, true); advance(meter, 0, 10000);
  meter.flush(10000); meter.flush(10000); meter.click(10000); meter.click(10000);
  advance(meter, 10000, 15000); meter.flush(15000);
  assert.equal(events.reduce((sum,x) => sum + (x.active_read_msec || 0), 0), 15000);
  assert.equal(names().filter(x => x === 'dd_app_click').length, 1);
});

function controller({consent = null, excluded = null, webdriver = false, gpc = false, id = 'G-TEST123', hostname = 'starli.app'} = {}) {
  const listeners = new Map();
  const elements = [];
  function element() {
    return { dataset: {}, hidden: false, children: [], textContent: '',
      addEventListener(name, fn) { this[name] = fn; },
      setAttribute() {}, append(child) { this.children.push(child); },
      querySelector() { return this.child ||= { textContent: '', focus() {} }; },
    };
  }
  const article = {getBoundingClientRect: () => ({top:0,bottom:2000,height:2000}),parentElement:{contains:()=>true}};
  const footer = element();
  const head = element();
  const document = {
    documentElement:{lang:'lt'},visibilityState:'visible',hasFocus:()=>true,cookie:'',head,
    body:{append(el){elements.push(el);}},
    querySelector(selector){return selector==='[data-dd-reading]'?article:selector.startsWith('script')?{dataset:{measurementId:id}}:footer;},
    createElement:element,
    addEventListener(name,fn){listeners.set('document:'+name,fn);},
  };
  const storage = new Map([['starli-dd-analytics-v1',consent],['starli-dd-analytics-excluded',excluded]]);
  const window = {addEventListener(name,fn){listeners.set(name,fn);}};
  const context = vm.createContext({ ReadingMeter,document,window,location:{hostname,pathname:'/lt/blog/digital-product-delivery.html',search:'?email=secret@example.com#private'},
    navigator:{webdriver,globalPrivacyControl:gpc}, URLSearchParams, Date, performance:{now:()=>0},innerHeight:800,
    localStorage:{getItem:key=>storage.get(key),setItem:(key,val)=>storage.set(key,val)},setInterval(){},
  });
  vm.runInContext(readFileSync(new URL('../labs/dd-reading.mjs',import.meta.url),'utf8').replace(/^import .*;\n/,''),context);
  return {head,elements,window,listeners,storage,choose(value){elements[0].click({target:{closest:()=>({dataset:{choice:value}})}});}};
}

test('basic consent: no Google loader or dataLayer before consent or after rejection', () => {
  const f = controller();
  assert.equal(f.head.children.length,0); assert.equal(f.window.dataLayer,undefined);
  f.choose('no'); assert.equal(f.head.children.length,0);
});
test('consenting loads one tag; event payload drops URL queries and referrer', () => {
  const f = controller(); f.choose('yes'); f.choose('yes');
  assert.equal(f.head.children.length,1);
  const calls = f.window.dataLayer.map(args=>Array.from(args));
  const event = calls.find(args=>args[0]==='event');
  assert.equal(event[1],'dd_article_view');
  assert.equal(event[2].article_language,'lt');
  assert.equal(event[2].page_location,'https://starli.app/lt/blog/digital-product-delivery.html');
  assert.equal(event[2].page_referrer,'');
  assert.equal(JSON.stringify(calls).includes('secret@example.com'),false);
  assert.equal(calls.find(args=>args[0]==='config')[2].send_page_view,false);
});
test('withdrawal disables the loaded tag; other tabs also apply withdrawal', () => {
  const f = controller({consent:'yes'}); f.choose('no');
  assert.equal(f.window['ga-disable-G-TEST123'],true);
  const other = controller({consent:'yes'}); other.storage.set('starli-dd-analytics-v1','no');
  other.listeners.get('storage')({key:'starli-dd-analytics-v1'});
  assert.equal(other.window['ga-disable-G-TEST123'],true);
});
test('owner exclusion, automation and privacy signals all prevent loading', () => {
  for (const flags of [{excluded:'yes'},{webdriver:true},{gpc:true}]) {
    const f = controller({consent:'yes',...flags});
    assert.equal(f.head.children.length,0); f.choose('yes'); assert.equal(f.head.children.length,0);
  }
});
test('local preview never loads Google; missing measurement ID fails closed', () => {
  assert.equal(controller({consent:'yes',hostname:'localhost'}).head.children.length,0);
  assert.equal(controller({consent:'yes',id:''}).elements.length,0);
});
