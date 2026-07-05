// Firebase configuration (compat SDK)
const firebaseConfig = {
  apiKey: "AIzaSyC0p6Wx2rYt__2ByoaER4l2p47VlgVUFAw",
  authDomain: "interview-scheduler-c7a0d.firebaseapp.com",
  projectId: "interview-scheduler-c7a0d",
  storageBucket: "interview-scheduler-c7a0d.firebasestorage.app",
  messagingSenderId: "144300532770",
  appId: "1:144300532770:web:e08c7037f447b6f731167b"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
