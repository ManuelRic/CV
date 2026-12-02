const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'script.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('physics waits for intro completion and proximity, then loads dependencies in order only once',async()=>{
 const events={},scripts=[],observers=[],section={addEventListener(name,fn){events[name]=fn}},window={siteIsReady:false,IntersectionObserver:true,addEventListener(name,fn){events[name]=fn}};
 const context={window,console,document:{getElementById:()=>section,createElement:()=>({remove(){}}),body:{appendChild(script){scripts.push(script)}}},IntersectionObserver:class{constructor(callback){this.callback=callback;observers.push(this)}observe(){}disconnect(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'performance-loader.js'),'utf8'),context);
 assert.equal(scripts.length,0);assert.equal(observers.length,0);events['site:ready']();assert.equal(observers.length,1);assert.equal(scripts.length,0);
 observers[0].callback([{isIntersecting:true}]);assert.equal(scripts.length,1);assert.match(scripts[0].src,/matter\.min\.js$/);
 window.Matter={};scripts[0].onload();await flush();assert.equal(scripts.length,2);assert.match(scripts[1].src,/skills\.js/);scripts[1].onload();await flush();events.pointerdown();await flush();assert.equal(scripts.length,2);
});

test('off-screen project media does not receive image URLs before intersection',()=>{
 const image={dataset:{src:'example.webp'}},media={querySelectorAll:()=>[image]},callbacks=[];
 const context={document:{querySelectorAll:()=>[media]},runWhenVisible(elements,callback,options){callbacks.push({callback,options})}};
 vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function activateDeferredImages('),source.indexOf('function setupProjectCarousels(')),context);
 context.setupDeferredProjectImages();assert.equal(image.src,undefined);assert.equal(callbacks.length,1);callbacks[0].callback(media);assert.equal(image.src,'example.webp');assert.equal(image.loading,'eager');assert.equal(image.dataset.src,undefined);
});

test('image skeletons wait for deferred image load instead of treating absent src as ready',async()=>{
 const events={},classes=new Set(),image={complete:true,dataset:{},getAttribute:()=>null,addEventListener(name,fn){events[name]=fn},classList:{add(){classes.add('ready')}}};
 const media={classList:{contains:()=>false,add:name=>classes.add(name),remove:name=>classes.delete(name)},querySelectorAll:selector=>selector==='.project-carousel-slide'?[]:[image]};
 const context={document:{querySelectorAll:()=>[media]}};vm.createContext(context);
 const start=source.indexOf('function setupProgressiveImageSkeletons('),end=source.indexOf('\nif (document.readyState',start);vm.runInContext(source.slice(start,end),context);
 context.setupProgressiveImageSkeletons();await flush();assert.equal(classes.has('ready'),false);assert.equal(classes.has('is-image-loading'),true);events.load();await flush();assert.equal(classes.has('ready'),true);assert.equal(classes.has('is-image-loading'),false);
});

test('project images are deferred, first-slide readiness is independent, and only the small startup scripts block DOM ready',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),images=[...html.matchAll(/<img class="project-img[^>]*>/g)];assert.ok(images.length>15);
 for(const [image] of images){assert.match(image,/data-src=/);assert.doesNotMatch(image,/\ssrc=/);assert.match(image,/loading="lazy"/);}
 assert.doesNotMatch(html,/<script[^>]+src="(?:skills\.js|matter-js-master)/);assert.match(html,/<script defer src="script.js/);assert.match(html,/<script defer src="performance-loader.js/);
 assert.match(source,/const carouselImages = Array.from\(slides\[0\]\.querySelectorAll/);assert.doesNotMatch(source,/carouselImages.forEach\(image => \{ image.loading/);
});

