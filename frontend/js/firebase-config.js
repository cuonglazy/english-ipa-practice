// ============================================================
// FIREBASE CONFIG — BẮT BUỘC PHẢI ĐIỀN TRƯỚC KHI DÙNG
// ============================================================
// Cách lấy các giá trị bên dưới:
// 1. Vào https://console.firebase.google.com → Add project → đặt tên bất kỳ
// 2. Trong project vừa tạo: vào "Build" → "Firestore Database" → Create database
//    (chọn chế độ "Start in test mode" cho nhanh — có thể siết bảo mật sau)
// 3. Vào biểu tượng bánh răng (Project settings) → cuộn xuống "Your apps"
//    → bấm icon "</>" (Web) → đặt tên app bất kỳ → Firebase sẽ hiện ra
//    đoạn config y hệt cấu trúc bên dưới → copy đè vào đây
// ============================================================

const firebaseConfig = {
    apiKey: 'AIzaSyBGkP-jmO8lJ_Muz7RW6DIxVOfMVHn1ecQ',
    authDomain: 'english-ipa-practice.firebaseapp.com',
    projectId: 'english-ipa-practice',
    storageBucket: 'english-ipa-practice.firebasestorage.app',
    messagingSenderId: '449505162039',
    appId: '1:449505162039:web:43560638fb3658fb2460b2',
}

firebase.initializeApp(firebaseConfig)
const db = firebase.firestore()
