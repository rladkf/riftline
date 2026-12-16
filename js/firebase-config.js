// 온라인 서버(Firebase) 설정
// 4부까지 적용한 뒤 안내에 따라 아래 { } 안을 채우면 온라인 대전·전체 랭킹 TOP 20·기기 간 이어하기가 켜집니다.
// 비워 두면 혼자 하기 · 컴퓨터 대전 · '이 기기' 랭킹으로 동작해요.
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDLbRA-v70u_p0uB2kq8ZzdyErPXNm5EHY",
  authDomain: "model-student-vote.firebaseapp.com",
  databaseURL: "https://model-student-vote-default-rtdb.firebaseio.com",
  projectId: "model-student-vote",
  storageBucket: "model-student-vote.firebasestorage.app",
  messagingSenderId: "264462025418",
  appId: "1:264462025418:web:d22e5c0b9f01441a422a33",
  measurementId: "G-DYRXW96GRB"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
