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
    "url": "pwa-maskable-512x512.png",
    "revision": "60525ef2f88d98edb8e6024f743c093d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "6a30d8a4ef7dec97d531c74cb17e1bac"
  }, {
    "url": "pwa-192x192.png",
    "revision": "43d2a31058d0f5e2e890293ff90d955a"
  }, {
    "url": "index.html",
    "revision": "df00ba800066d9939c25889d91f0a0b0"
  }, {
    "url": "icon.svg",
    "revision": "4a0c7f3ddb61e6ef06dcac3b15839911"
  }, {
    "url": "icon-maskable.svg",
    "revision": "033b3d5848f40b6cbc04c30361c2a1bf"
  }, {
    "url": "favicon.ico",
    "revision": "568eab28e137d3357ca08a13df9a0858"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "434a8be661f9032af85126cd9e5c419b"
  }, {
    "url": "assets/web-ynkDdHTI.js",
    "revision": null
  }, {
    "url": "assets/web-ZFMUu3hG.js",
    "revision": null
  }, {
    "url": "assets/web-LfEzuZQU.js",
    "revision": null
  }, {
    "url": "assets/web-ByjUgFfa.js",
    "revision": null
  }, {
    "url": "assets/upload-CHl7qZZf.js",
    "revision": null
  }, {
    "url": "assets/trash-2-foLTUT10.js",
    "revision": null
  }, {
    "url": "assets/shield-JM3iwSuu.js",
    "revision": null
  }, {
    "url": "assets/send-CMKpoqOR.js",
    "revision": null
  }, {
    "url": "assets/index.esm-B5NbcIFK.js",
    "revision": null
  }, {
    "url": "assets/index-CtdaOxhD.css",
    "revision": null
  }, {
    "url": "assets/index-BId_8PPA.js",
    "revision": null
  }, {
    "url": "assets/imgbbService-Bi1lF6p6.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-CKDXCHjA.js",
    "revision": null
  }, {
    "url": "assets/Terms-BCD4kdTQ.js",
    "revision": null
  }, {
    "url": "assets/Support-CGENqq59.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-DFY_I4fY.js",
    "revision": null
  }, {
    "url": "assets/Settings-CLzLwNXe.js",
    "revision": null
  }, {
    "url": "assets/Reviews-B8khZ0NT.js",
    "revision": null
  }, {
    "url": "assets/Notifications-4Z590H9n.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-DcYzEc19.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-DtjIeahj.js",
    "revision": null
  }, {
    "url": "assets/Favorites-CbhDnHed.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-I18pyu15.js",
    "revision": null
  }, {
    "url": "assets/Developer-m_pkQ90W.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-CrrxkksP.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-CjnMWew5.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-ByTjbZkO.js",
    "revision": null
  }, {
    "url": "assets/Contact-BzYVQY4X.js",
    "revision": null
  }, {
    "url": "assets/Admin-CQt-1l54.js",
    "revision": null
  }, {
    "url": "assets/About-e9uoRWE8.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "434a8be661f9032af85126cd9e5c419b"
  }, {
    "url": "favicon.ico",
    "revision": "568eab28e137d3357ca08a13df9a0858"
  }, {
    "url": "icon-maskable.svg",
    "revision": "033b3d5848f40b6cbc04c30361c2a1bf"
  }, {
    "url": "icon.svg",
    "revision": "4a0c7f3ddb61e6ef06dcac3b15839911"
  }, {
    "url": "pwa-192x192.png",
    "revision": "43d2a31058d0f5e2e890293ff90d955a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "6a30d8a4ef7dec97d531c74cb17e1bac"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "60525ef2f88d98edb8e6024f743c093d"
  }, {
    "url": "manifest.webmanifest",
    "revision": "e1ca0ec29c0c34e8d421be5e5756e42b"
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
