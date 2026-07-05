// Handles Google sign-in / sign-out and auth state changes

const loginScreen = document.getElementById("login-screen");
const appScreen = document.getElementById("app-screen");
const loginError = document.getElementById("login-error");
const googleSigninBtn = document.getElementById("google-signin-btn");
const signoutBtn = document.getElementById("signout-btn");
const userNameEl = document.getElementById("user-name");
const userPhotoEl = document.getElementById("user-photo");

const googleProvider = new firebase.auth.GoogleAuthProvider();

googleSigninBtn.addEventListener("click", () => {
  loginError.textContent = "";
  auth.signInWithPopup(googleProvider).catch((err) => {
    console.error("Sign-in failed:", err);
    loginError.textContent = "Sign-in failed. Please try again.";
  });
});

signoutBtn.addEventListener("click", () => {
  auth.signOut();
});

auth.onAuthStateChanged((user) => {
  if (user) {
    loginScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");
    userNameEl.textContent = user.displayName || user.email || "";
    userPhotoEl.src = user.photoURL || "";
    userPhotoEl.style.display = user.photoURL ? "inline-block" : "none";

    if (typeof onUserSignedIn === "function") {
      onUserSignedIn(user);
    }
  } else {
    appScreen.classList.add("hidden");
    loginScreen.classList.remove("hidden");

    if (typeof onUserSignedOut === "function") {
      onUserSignedOut();
    }
  }
});
