"use client"

import Script from "next/script"
import { usePathname } from "next/navigation"

const GTM_ID = "GTM-PXWDV2XK"

/**
 * A booking reference opens that customer's receipt, so it must not reach Google. This tells
 * the Google tag to report a cleaned page address, on load and on every in-app page change.
 * It has to run before GTM starts.
 *
 * On in-app page changes Google also reads the previous address by itself, so links to and
 * from a page with a reference do a normal page load instead (the click listener below).
 */
const CLEAN_ADDRESS = `(function(w,d){
w.dataLayer=w.dataLayer||[];
function gtag(){w.dataLayer.push(arguments)}
function clean(u){try{
var x=new URL(u,w.location.href),hit=false;
if(x.host!==w.location.host)return u;
var p=x.pathname.replace(/^(\\/book\\/confirmation)\\/.+/,"$1");
if(p!==x.pathname){x.pathname=p;hit=true}
Array.from(x.searchParams.keys()).forEach(function(k){if(k==="ref"||k==="b"||k.indexOf("razorpay_")===0){x.searchParams.delete(k);hit=true}});
return hit?x.origin+x.pathname+x.search:u.split("#")[0]
}catch(e){return w.location.origin+"/"}}
var last=clean(w.location.href);
var first={page_location:last};
if(d.referrer)first.page_referrer=clean(d.referrer);
gtag("set",first);
function moved(u){var next=clean(new URL(u,w.location.href).href);if(next===last)return;gtag("set",{page_location:next,page_referrer:last});last=next}
["pushState","replaceState"].forEach(function(m){var orig=w.history[m];w.history[m]=function(s,t,u){if(u)moved(u);return orig.apply(this,arguments)}});
w.addEventListener("popstate",function(){moved(w.location.href)});
function secret(u){return clean(u)!==u}
w.addEventListener("click",function(e){
var a=e.target&&e.target.closest&&e.target.closest("a[href]");
if(!a||a.host!==w.location.host)return;
var to=a.href.split("#")[0],here=w.location.href.split("#")[0];
if(to!==here&&(secret(to)||secret(here)))e.stopPropagation()
},true);
})(window,document);`

const LOADER = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`

/** Google Tag Manager on every page except admin. Only on the built site, not in local dev. */
export function GoogleTagManager() {
  const pathname = usePathname()
  if (process.env.NODE_ENV !== "production") return null
  if (pathname === "/admin" || pathname?.startsWith("/admin/")) return null
  return (
    <>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
        />
      </noscript>
      <Script id="gtm" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: `${CLEAN_ADDRESS}\n${LOADER}` }} />
    </>
  )
}
