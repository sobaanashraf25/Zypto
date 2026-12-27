const admin = require("firebase-admin");
const serviceAccount = require("./firebase-applet-config.json");

// Firebase admin doesn't usually initialize with just config in web without credentials,
// but we only have web config. We'll have to use firestore REST API or standard client
// Let's create a browser script instead? No, we can't run browser scripts.
