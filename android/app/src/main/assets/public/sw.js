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
    "revision": "1d4544bfa5e5619a663d5fdbdf9e2aa6"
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
    "url": "assets/web-DUat_2h3.js",
    "revision": null
  }, {
    "url": "assets/web-Cy-l4NS5.js",
    "revision": null
  }, {
    "url": "assets/web-CZtg2ztY.js",
    "revision": null
  }, {
    "url": "assets/web-BtfowyV_.js",
    "revision": null
  }, {
    "url": "assets/upload-7lNNTF7y.js",
    "revision": null
  }, {
    "url": "assets/trash-2-rN5zpDG8.js",
    "revision": null
  }, {
    "url": "assets/shield-BZBE3po6.js",
    "revision": null
  }, {
    "url": "assets/send-66w2mSbO.js",
    "revision": null
  }, {
    "url": "assets/index.esm-BoQoqm3p.js",
    "revision": null
  }, {
    "url": "assets/index-D2hNytua.js",
    "revision": null
  }, {
    "url": "assets/index-BWRI1XJS.css",
    "revision": null
  }, {
    "url": "assets/bell-ring-a4uT8DkC.js",
    "revision": null
  }, {
    "url": "assets/Terms-DA_ZJyXF.js",
    "revision": null
  }, {
    "url": "assets/Support-C0QnXWCM.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-DsIHz-Sm.js",
    "revision": null
  }, {
    "url": "assets/Settings-C4BxgfkP.js",
    "revision": null
  }, {
    "url": "assets/Reviews-CBzT7ZZl.js",
    "revision": null
  }, {
    "url": "assets/Notifications-Bs-rVHwO.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-BUQSZLX0.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-BCawW1k_.js",
    "revision": null
  }, {
    "url": "assets/Favorites-B87ILSWJ.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-BsyUhRtN.js",
    "revision": null
  }, {
    "url": "assets/Developer-DTLqJsL0.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-DhPZbccj.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-lMKniZQG.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-C0wvsRVq.js",
    "revision": null
  }, {
    "url": "assets/Contact-CYI6MRCp.js",
    "revision": null
  }, {
    "url": "assets/Admin-BeRq_tCz.js",
    "revision": null
  }, {
    "url": "assets/About-CUS7CIhT.js",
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
