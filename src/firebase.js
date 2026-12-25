// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBFoYUFohHES8O2Msk2OfwaMoKECAoryic",
  authDomain: "rakib-shoe-store.firebaseapp.com",
  projectId: "rakib-shoe-store",
  storageBucket: "rakib-shoe-store.firebasestorage.app",
  messagingSenderId: "505215164272",
  appId: "1:505215164272:web:d95df6cfee0a43a27f39b5",
  measurementId: "G-5MYEBMYQTR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
