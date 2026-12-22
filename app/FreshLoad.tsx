/* While a new version of the site is being put up, a page can arrive naming
 * scripts that are already gone (or not there yet), and what the visitor gets
 * is an empty error screen. Asking for the page again a moment later is all it
 * takes, so this does it for them.
 *
 * It has to be plain inline script: it must be running before, and without, any
 * of the files that may be missing.
 *
 * It never reloads under someone's hands. Once the page is awake (VisitStamp
 * says so) and something has been pressed, chosen or typed, a missing file is
 * left to whoever asked for it. The error screen may still ask, because by then
 * there is nothing left on the page to lose. Three tries a minute at most. */
const watch = `(function(){
var KEY="maruti-fresh",OWN=location.origin+"/_next/static/",waits=[250,2500,6000],busy=false,used=false;
function again(){
  if(busy)return true;
  try{
    var was=JSON.parse(sessionStorage.getItem(KEY)||"null"),now=Date.now(),n=was&&now-was.at<60000?was.n:0;
    if(n>=waits.length)return false;
    sessionStorage.setItem(KEY,JSON.stringify({n:n+1,at:now}));
    busy=true;setTimeout(function(){location.reload()},waits[n]);return true;
  }catch(e){return false}
}
window.__marutiAgain=again;
function missing(){if(!(window.__marutiAwake&&used))again()}
["click","keydown","change","drop"].forEach(function(t){addEventListener(t,function(){used=true},{capture:true,passive:true})});
addEventListener("error",function(e){
  var t=e.target,u=t&&(t.src||t.href);
  if(typeof u==="string"&&(t.tagName==="SCRIPT"||t.tagName==="LINK")&&u.indexOf(OWN)===0)missing();
},true);
addEventListener("unhandledrejection",function(e){
  var m=String(e.reason&&e.reason.message||e.reason);
  if(/dynamically imported module|Importing a module script failed/i.test(m)&&(m.indexOf("http")<0||m.indexOf(OWN)>=0))missing();
});
/* Files asked for before this ran, and ones whose failure is swallowed on the way. */
try{new PerformanceObserver(function(l){l.getEntries().forEach(function(r){if(r.responseStatus>=400&&r.name.indexOf(OWN)===0)missing()})}).observe({type:"resource",buffered:true})}catch(e){}
addEventListener("load",function(){[].forEach.call(document.querySelectorAll("link[rel=stylesheet]"),function(l){if(l.href.indexOf(OWN)===0&&!l.sheet)missing()})});
})()`;

export function FreshLoad() {
  return <script dangerouslySetInnerHTML={{ __html: watch }} />;
}
