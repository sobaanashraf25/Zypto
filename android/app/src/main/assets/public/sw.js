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
    "revision": "1d4a973e9b63a03f59a580eda6b47ccb"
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
    "url": "assets/web-xsK3WcW2.js",
    "revision": null
  }, {
    "url": "assets/web-vO1e7eKl.js",
    "revision": null
  }, {
    "url": "assets/web-CnCW1wVM.js",
    "revision": null
  }, {
    "url": "assets/web-BeRUjrPY.js",
    "revision": null
  }, {
    "url": "assets/upload-BKJ-ZTiC.js",
    "revision": null
  }, {
    "url": "assets/trash-2-VtYOMLfQ.js",
    "revision": null
  }, {
    "url": "assets/shield-CafbtT5d.js",
    "revision": null
  }, {
    "url": "assets/send-D50w5uWu.js",
    "revision": null
  }, {
    "url": "assets/index.esm-CPgCgMAK.js",
    "revision": null
  }, {
    "url": "assets/index-FE1ldvtH.css",
    "revision": null
  }, {
    "url": "assets/index--uCyZT4C.js",
    "revision": null
  }, {
    "url": "assets/imgbbService-CFwfwBmu.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-CClZOxFZ.js",
    "revision": null
  }, {
    "url": "assets/Terms-wtT0DWgO.js",
    "revision": null
  }, {
    "url": "assets/Support-DAOzibWg.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-Bh49CsmB.js",
    "revision": null
  }, {
    "url": "assets/Settings-sPKONzGD.js",
    "revision": null
  }, {
    "url": "assets/Reviews--emdjr3A.js",
    "revision": null
  }, {
    "url": "assets/Notifications-BR9J_wwp.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-Cu6Fvy9s.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-DqAkPsJr.js",
    "revision": null
  }, {
    "url": "assets/Favorites-TlTHsp2Z.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-BYFYHre0.js",
    "revision": null
  }, {
    "url": "assets/Developer-DA104Qxz.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-Dedg37Cn.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-RIUO8saz.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-DpN1Hv-U.js",
    "revision": null
  }, {
    "url": "assets/Contact-WTAvBxsT.js",
    "revision": null
  }, {
    "url": "assets/Admin-BcA59jgc.js",
    "revision": null
  }, {
    "url": "assets/About-B98n02jB.js",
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
