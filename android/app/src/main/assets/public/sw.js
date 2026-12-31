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
    "revision": "2f63fbcf2d554dbcfc060920d1fe7bb7"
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
    "url": "assets/web-UlAPv2YA.js",
    "revision": null
  }, {
    "url": "assets/web-PBSINHMb.js",
    "revision": null
  }, {
    "url": "assets/web-DhGa1q7t.js",
    "revision": null
  }, {
    "url": "assets/web-BIIkzMe3.js",
    "revision": null
  }, {
    "url": "assets/upload-WyM_wv0x.js",
    "revision": null
  }, {
    "url": "assets/trash-2-CiIKZ_7p.js",
    "revision": null
  }, {
    "url": "assets/shield-B3eiIaAa.js",
    "revision": null
  }, {
    "url": "assets/send-nA6kDmT2.js",
    "revision": null
  }, {
    "url": "assets/index.esm-C9_ZB7l4.js",
    "revision": null
  }, {
    "url": "assets/index-HqCc4Fjb.css",
    "revision": null
  }, {
    "url": "assets/index-BLVtv3qk.js",
    "revision": null
  }, {
    "url": "assets/imgbbService-CPp1lMLj.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-Cbrmvthw.js",
    "revision": null
  }, {
    "url": "assets/Terms-DXY1-lz7.js",
    "revision": null
  }, {
    "url": "assets/Support-DolzmJNJ.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-B29ISWEl.js",
    "revision": null
  }, {
    "url": "assets/Settings-7KUUZemx.js",
    "revision": null
  }, {
    "url": "assets/Reviews-CGrTGpEh.js",
    "revision": null
  }, {
    "url": "assets/Notifications-EnJdtiUG.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-BIt3hik_.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-CrbmsTsc.js",
    "revision": null
  }, {
    "url": "assets/Favorites-BnLs6tRj.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-DjBc0m4H.js",
    "revision": null
  }, {
    "url": "assets/Developer-BHlgaN_r.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-CWBf2L8F.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-DB46MNWe.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-C1h4CGAW.js",
    "revision": null
  }, {
    "url": "assets/Contact-BUci8Jqd.js",
    "revision": null
  }, {
    "url": "assets/Admin-RxJkRcIK.js",
    "revision": null
  }, {
    "url": "assets/About-D7ISRx6U.js",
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
