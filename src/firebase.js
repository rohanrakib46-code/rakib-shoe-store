import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBFoYUFohHES802Msk20fwaMoKECAoryic",
  authDomain: "rakib-shoe-store.firebaseapp.com",
  projectId: "rakib-shoe-store",
  storageBucket: "rakib-shoe-store.firebasestorage.app",
  messagingSenderId: "505215164272",
  appId: "1:505215164272:web:e0e44c2f57e988837f39b5",
  measurementId: "G-9V3HYP3QT0",
};

let app = null;
let db = null;
let configured = false;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  configured = true;
} catch {
  app = null;
  db = null;
  configured = false;
}

export const auth = null;
export const bypassAuth = true;
export const adminEmail = "rohanrakib46@gmail.com";
export { app, db, configured };
