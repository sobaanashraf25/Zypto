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
    "url": "index.html",
    "revision": "a78c162435248522bfec17a413617a71"
  }, {
    "url": "icon.svg",
    "revision": "4a0c7f3ddb61e6ef06dcac3b15839911"
  }, {
    "url": "icon-maskable.svg",
    "revision": "033b3d5848f40b6cbc04c30361c2a1bf"
  }, {
    "url": "assets/web-Crmxz2oa.js",
    "revision": null
  }, {
    "url": "assets/web-CnKBriBM.js",
    "revision": null
  }, {
    "url": "assets/web-C6_ZTDvS.js",
    "revision": null
  }, {
    "url": "assets/web-B3npMU1A.js",
    "revision": null
  }, {
    "url": "assets/trash-2-DAdbu0XW.js",
    "revision": null
  }, {
    "url": "assets/shield-Qq5SytsD.js",
    "revision": null
  }, {
    "url": "assets/send-DKsuELAY.js",
    "revision": null
  }, {
    "url": "assets/package-CA9KPAmo.js",
    "revision": null
  }, {
    "url": "assets/index.esm-M9K4RYgR.js",
    "revision": null
  }, {
    "url": "assets/index-uqWa5VFy.js",
    "revision": null
  }, {
    "url": "assets/index-Cgsj8fYn.css",
    "revision": null
  }, {
    "url": "assets/imgbbService-x4sdcUwP.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-B3KAgcnL.js",
    "revision": null
  }, {
    "url": "assets/Terms-DTXO9z1z.js",
    "revision": null
  }, {
    "url": "assets/Support-CBmq9CjR.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-DzOKi4ZP.js",
    "revision": null
  }, {
    "url": "assets/Settings-C49Zirg9.js",
    "revision": null
  }, {
    "url": "assets/Reviews-B-u_Dg44.js",
    "revision": null
  }, {
    "url": "assets/Notifications-BzBlvRij.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-vntnOTgE.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-Byx_DqKA.js",
    "revision": null
  }, {
    "url": "assets/Favorites-BJF2fbx4.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-BpyhBK6v.js",
    "revision": null
  }, {
    "url": "assets/Developer-D_P5TuJI.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-DkTEfNWz.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-DM40vGxx.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-B2H-p5UX.js",
    "revision": null
  }, {
    "url": "assets/Contact-BPrIvBTZ.js",
    "revision": null
  }, {
    "url": "assets/Admin-CpG49rSa.js",
    "revision": null
  }, {
    "url": "assets/About-BaQ-j31J.js",
    "revision": null
  }, {
    "url": "icon-maskable.svg",
    "revision": "033b3d5848f40b6cbc04c30361c2a1bf"
  }, {
    "url": "icon.svg",
    "revision": "4a0c7f3ddb61e6ef06dcac3b15839911"
  }, {
    "url": "manifest.webmanifest",
    "revision": "f87e500e42e8c1c75174c9193ff8c172"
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
