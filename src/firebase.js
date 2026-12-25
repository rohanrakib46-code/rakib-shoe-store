import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBFoYUFohHES802Msk20fwaMoKECAoryic",
  authDomain: "rakib-shoe-store.firebaseapp.com",
  projectId: "rakib-shoe-store",
  storageBucket: "rakib-shoe-store.firebasestorage.app",
  messagingSenderId: "505215164272",
  appId: "1:505215164272:web:e0e44c2f57e988837f39b5",
  measurementId: "G-9V3HYP3QT0"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const configured = Boolean(auth && db);
export const adminEmail = "rohanrakib46@gmail.com";
