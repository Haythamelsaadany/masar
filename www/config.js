/* Masar · مسار — settings (see README.md)

   1) Shared reports between all phones: paste your Firebase web config.
      Leave null and reports stay on this phone only. */
window.MASAR_FIREBASE = null;
/* example:
window.MASAR_FIREBASE = {
  apiKey: "AIza...",
  authDomain: "masar-xxxx.firebaseapp.com",
  databaseURL: "https://masar-xxxx-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "masar-xxxx",
  appId: "1:...:web:..."
};
*/

/* 2) Live traffic from TomTom: real-time accidents, jams and road closures in Egypt,
      plus routes that take current traffic into account. Free key from developer.tomtom.com.
      Leave null and the app uses OpenStreetMap routing (no live traffic). */
window.MASAR_TOMTOM_KEY = null;
/* example: window.MASAR_TOMTOM_KEY = "abc123..."; */
