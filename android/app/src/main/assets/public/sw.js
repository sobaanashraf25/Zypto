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
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
  }, {
    "url": "zypto-logo-dark.png",
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "1e2e1fe9f49774ff05b740dce51af981"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "280e654c9eb94eeb430604f19b8125b1"
  }, {
    "url": "index.html",
    "revision": "43260d8097f6b950510dbe6f7305b2a2"
  }, {
    "url": "favicon.ico",
    "revision": "03b4cee9f65b78e6fefe6aca9b7a52c9"
  }, {
    "url": "favicon-32x32.png",
    "revision": "f85fc22bf6d921ccd17175fe93e5c177"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "11f9969c292676f9bc34d618f75c82c1"
  }, {
    "url": "assets/web-b0Cespvh.js",
    "revision": null
  }, {
    "url": "assets/web-DwbsImH5.js",
    "revision": null
  }, {
    "url": "assets/web-Dim2Iz9T.js",
    "revision": null
  }, {
    "url": "assets/web-CCen5RFJ.js",
    "revision": null
  }, {
    "url": "assets/upload-Ck5GrnNc.js",
    "revision": null
  }, {
    "url": "assets/trash-2-m6YY_8gD.js",
    "revision": null
  }, {
    "url": "assets/shield-Dc4ln7SS.js",
    "revision": null
  }, {
    "url": "assets/send-CeeRgvj4.js",
    "revision": null
  }, {
    "url": "assets/index.esm-C-qhbuux.js",
    "revision": null
  }, {
    "url": "assets/index-j_jowLv-.css",
    "revision": null
  }, {
    "url": "assets/index-BBnxLH68.js",
    "revision": null
  }, {
    "url": "assets/imgbbService-B1-7BSmD.js",
    "revision": null
  }, {
    "url": "assets/bell-ring-bKMqGdfR.js",
    "revision": null
  }, {
    "url": "assets/Terms-BOZQpAwh.js",
    "revision": null
  }, {
    "url": "assets/Support-D_H-v3sl.js",
    "revision": null
  }, {
    "url": "assets/ShopDashboard-XrR_Tptc.js",
    "revision": null
  }, {
    "url": "assets/Settings-DfGrtPg-.js",
    "revision": null
  }, {
    "url": "assets/Reviews-BX2GBuUM.js",
    "revision": null
  }, {
    "url": "assets/Notifications-Ble8I-j5.js",
    "revision": null
  }, {
    "url": "assets/Maintenance-BGitYiAJ.js",
    "revision": null
  }, {
    "url": "assets/InvoicePage-CC9TPzDW.js",
    "revision": null
  }, {
    "url": "assets/Favorites-BvtdHEOz.js",
    "revision": null
  }, {
    "url": "assets/DownloadAPK-CEHhxyeD.js",
    "revision": null
  }, {
    "url": "assets/Developer-BBxRyMf-.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPolicy-Bier6DGm.js",
    "revision": null
  }, {
    "url": "assets/DeliveryPartner-DpJUghpr.js",
    "revision": null
  }, {
    "url": "assets/DeliveryLogin-BUIe5hV-.js",
    "revision": null
  }, {
    "url": "assets/Contact-BXjibz-B.js",
    "revision": null
  }, {
    "url": "assets/Admin-B6zwmS0G.js",
    "revision": null
  }, {
    "url": "assets/About-DB5ZH1Vv.js",
    "revision": null
  }, {
    "url": "assets/aistudio/1798649942258_a33010d4.png",
    "revision": null
  }, {
    "url": "assets/aistudio/1798647403559_f3914514.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "11f9969c292676f9bc34d618f75c82c1"
  }, {
    "url": "favicon-32x32.png",
    "revision": "f85fc22bf6d921ccd17175fe93e5c177"
  }, {
    "url": "favicon.ico",
    "revision": "03b4cee9f65b78e6fefe6aca9b7a52c9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "280e654c9eb94eeb430604f19b8125b1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "1e2e1fe9f49774ff05b740dce51af981"
  }, {
    "url": "zypto-logo-dark.png",
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
  }, {
    "url": "zypto-logo.png",
    "revision": "7aeca9606f55db71a426fc0508b79ba9"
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
