/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-ca84f546'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "zypto-logo.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "zypto-logo-dark.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "30d53e8d3585b228a611274c312de16e"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "pwa-192x192.png",
    "revision": "1febe9b8f7008674c78c8507a100caff"
  }, {
    "url": "index.html",
    "revision": "c11ab92b7fbe03be9e35be76ba396819"
  }, {
    "url": "favicon.ico",
    "revision": "9a7e3768a8fd33c6fed5431590c3f85d"
  }, {
    "url": "favicon-32x32.png",
    "revision": "57905d6064a75289767d5a4837eac0bf"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a22317d250cb075d71b14c3fc604162e"
  }, {
    "url": "assets/web-be_6ITN_.js",
    "revision": null
  }, {
    "url": "assets/web-DXzIaHHC.js",
    "revision": null
  }, {
    "url": "assets/web-Cz3PNLcq.js",
    "revision": null
  }, {
    "url": "assets/web-B8Yp-IE2.js",
    "revision": null
  }, {
    "url": "assets/upload-AJtplzBx.js",
    "revision": null
  }, {
    "url": "assets/trash-2-fYDvFEV2.js",
    "revision": null
  }, {
    "url": "assets/shield-CTHizELX.js",
    "revision": null
  }, {
    "url": "assets/send-D-uQIgVv.js",
    "revision": null
  }, {
    "url": "assets/index.esm-BKd4vq6M.js",
    "revision": null
  }, {
    "url": "assets/index-u-ocstHk.js",
    "revision": null
  }, {
    "url": "assets/index-FE1ldvtH.css",
    "revision": null
  }, {
    "url": "assets/imgbbService-Blzl55IE.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-5xuxyNRV.js",
    "revision": null
  }, {
    "url": "assets/Terms-DRvY-Hxn.js",
    "revision": null
  }, {
    "url": "assets/Support-Bc5ue09M.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-JMrKqKrv.js",
    "revision": null
  }, {
    "url": "assets/Settings-4d6k4wPt.js",
    "revision": null
  }, {
    "url": "assets/Reviews-GkXjevnY.js",
    "revision": null
  }, {
    "url": "assets/Notifications-447ehH_a.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-DAT9-Ieu.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-CiEu6LmX.js",
    "revision": null
  }, {
    "url": "assets/Favorites-BbNEbwcD.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-B1MgE81A.js",
    "revision": null
  }, {
    "url": "assets/Developer-DKAZtSMR.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-f_z0xK2m.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-dpKCSeM2.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-DXiHmANP.js",
    "revision": null
  }, {
    "url": "assets/Contact-CYBohKqW.js",
    "revision": null
  }, {
    "url": "assets/Admin-p27ZA1Et.js",
    "revision": null
  }, {
    "url": "assets/About-uqldttti.js",
    "revision": null
  }, {
    "url": "assets/aistudio/1798649942258_a33010d4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/1798647403559_f3914514.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "a22317d250cb075d71b14c3fc604162e"
  }, {
    "url": "favicon-32x32.png",
    "revision": "57905d6064a75289767d5a4837eac0bf"
  }, {
    "url": "favicon.ico",
    "revision": "9a7e3768a8fd33c6fed5431590c3f85d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "1febe9b8f7008674c78c8507a100caff"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "30d53e8d3585b228a611274c312de16e"
  }, {
    "url": "zypto-logo-dark.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "zypto-logo.png",
    "revision": "d3a29012ba187849405ae20033e649bb"
  }, {
    "url": "manifest.webmanifest",
    "revision": "279ef714c1f6ef612dd86ebcd01c1aca"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/sitemap\.xml$/, /^\/robots\.txt$/]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
