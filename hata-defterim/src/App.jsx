import { useState, useEffect, useRef } from 'react'
import ReactCrop from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { createClient } from '@supabase/supabase-js'

// --- SUPABASE & ADMIN AYARLARI (.env üzerinden okunur) ---
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Eksik ortam değişkenleri: VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY tanımlanmalıdır. Lütfen .env.example dosyasını inceleyin.'
  );
}

const supabase = createClient(supabaseUrl, supabaseKey);

const MEB_MUFREDATI = {
  "TYT": ["Türkçe", "Matematik", "Fizik", "Kimya", "Biyoloji", "Tarih", "Coğrafya", "Felsefe"],
  "AYT": ["Matematik", "Fizik", "Kimya", "Biyoloji", "Edebiyat", "Tarih", "Coğrafya"]
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState([]);
  const [allAdminQuestions, setAllAdminQuestions] = useState([]); 
  const [inviteCodesList, setInviteCodesList] = useState([]); 
  
  const [activeTab, setActiveTab] = useState('home'); // home, quiz, coaching

  // Yetkilendirme & Giriş
  const [authMode, setAuthMode] = useState('login'); 
  const [fullName, setFullName] = useState(""); 
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState(""); 
  const [adminPassword, setAdminPassword] = useState(""); 
  const [darkMode, setDarkMode] = useState(false);
  const [notification, setNotification] = useState({ show: false, message: "", type: "success" });

  const currentPath = window.location.pathname;
  const isAdminRoute = currentPath === '/admin';

  // --- SORU YÜKLEME STATE'LERİ ---
  const [originalImages, setOriginalImages] = useState([]); 
  const [currentCropIndex, setCurrentCropIndex] = useState(0);
  const [crop, setCrop] = useState({ unit: '%', width: 90, height: 90, x: 5, y: 5 });
  const [completedCrop, setCompletedCrop] = useState(null);
  const imgRef = useRef(null);
  const [pendingImages, setPendingImages] = useState([]); 
  const [formExam, setFormExam] = useState("TYT");
  const [formSubject, setFormSubject] = useState("");
  const [studentNote, setStudentNote] = useState(""); 
  const [uploading, setUploading] = useState(false);

  // --- KOÇLUK KAĞIDI STATE'LERİ ---
  const [coachingOriginal, setCoachingOriginal] = useState(null);
  const [coachingCrop, setCoachingCrop] = useState({ unit: '%', width: 95, height: 95, x: 2.5, y: 2.5 });
  const [coachingCompletedCrop, setCoachingCompletedCrop] = useState(null);
  const coachingImgRef = useRef(null);
  const [coachingDrawImage, setCoachingDrawImage] = useState(null);
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  // Sınav
  const [quizExam, setQuizExam] = useState("TYT");
  const [quizSubjects, setQuizSubjects] = useState([]);
  const [quizCount, setQuizCount] = useState(5);
  const [generatedQuiz, setGeneratedQuiz] = useState(null);

  const isAdmin = Boolean(ADMIN_EMAIL && user?.email === ADMIN_EMAIL);

  const showNotification = (message, type = "success") => {
    setNotification({ show: true, message, type });
    setTimeout(() => setNotification({ show: false, message: "", type: "success" }), 4000);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      const fetchQuestions = async () => {
        let query = supabase.from('questions').select('*').order('created_at', { ascending: false });
        if (!isAdmin) query = query.eq('user_id', user.id);
        
        const { data, error } = await query;
        if (!error && data) {
          const now = new Date();
          const validQuestions = [];
          const expiredIds = [];
          const expiredPaths = [];
          
          data.forEach(q => {
            if (q.status === 'solved' && q.exam !== 'KOCLUK' && (now - new Date(q.created_at)) > 14 * 24 * 60 * 60 * 1000) {
              expiredIds.push(q.id);
              const path = q.image.split('/images/')[1];
              if (path) expiredPaths.push(path);
            } else {
              validQuestions.push(q);
            }
          });
          
          if (expiredIds.length > 0) {
             supabase.storage.from('images').remove(expiredPaths).then(() => {
                supabase.from('questions').delete().in('id', expiredIds).then();
             });
          }
          if (isAdmin) setAllAdminQuestions(validQuestions);
          setQuestions(isAdmin ? validQuestions : validQuestions.filter(q => q.user_id === user.id));
        }
      };
      fetchQuestions();

      if (isAdmin && isAdminRoute) {
        const fetchCodes = async () => {
          const { data, error } = await supabase.from('invite_codes').select('*');
          if (!error && data) setInviteCodesList(data);
        };
        fetchCodes();
      }
    }
  }, [user, uploading, isAdmin, isAdminRoute]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    let error;

    if (authMode === 'login') {
      const res = await supabase.auth.signInWithPassword({ email, password });
      error = res.error;
    } else {
      if (!fullName.trim() || !inviteCode) {
        showNotification("İsim ve Davet Kodu zorunludur!", "error");
        setLoading(false); return;
      }
      const { data: codeData, error: codeError } = await supabase.from('invite_codes').select('*').eq('code', inviteCode).single();
      if (codeError || !codeData || codeData.is_used) {
        showNotification("Geçersiz veya kullanılmış kod!", "error");
        setLoading(false); return;
      }

      const res = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName.trim() } } });
      error = res.error;
      
      if (!error) {
        await supabase.from('invite_codes').update({ is_used: true, used_by_email: email, used_by_name: fullName.trim() }).eq('code', inviteCode);
        showNotification("Kayıt Başarılı!", "success");
      }
    }
    if (error) showNotification(error.message, "error");
    setLoading(false);
  };

  const handleAdminAuth = async (e) => {
    e.preventDefault();
    if (!ADMIN_EMAIL) {
      showNotification("Admin e-postası (.env) yapılandırılmamış!", "error");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: ADMIN_EMAIL, password: adminPassword });
    if (error) showNotification("Hatalı Şifre!", "error");
    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const handleGenerateInviteCode = async () => {
    const customCode = window.prompt("Yeni Davet Kodu (Örn: VIP2026):");
    if (!customCode) return;
    const cleanCode = customCode.trim().toUpperCase();
    const { error } = await supabase.from('invite_codes').insert([{ code: cleanCode }]);
    if (error) showNotification("Hata veya mükerrer kod!", "error");
    else {
      showNotification(`Kod Oluşturuldu: ${cleanCode}`, "success");
      setInviteCodesList(prev => [...prev, { code: cleanCode, is_used: false, used_by_email: null, used_by_name: null }]);
    }
  };

  const handleAdminUpdateUserName = async (targetEmail, currentName) => {
    const newName = window.prompt(`${targetEmail} kullanıcısının yeni ismini girin:`, currentName);
    if (!newName || newName.trim() === currentName) return;

    try {
      await supabase.from('questions').update({ user_name: newName.trim() }).eq('user_email', targetEmail);
      await supabase.from('invite_codes').update({ used_by_name: newName.trim() }).eq('used_by_email', targetEmail);

      setAllAdminQuestions(prev => prev.map(q => q.user_email === targetEmail ? { ...q, user_name: newName.trim() } : q));
      setInviteCodesList(prev => prev.map(c => c.used_by_email === targetEmail ? { ...c, used_by_name: newName.trim() } : c));
      
      showNotification("Öğrencinin ismi başarıyla güncellendi!", "success");
    } catch (e) {
      showNotification("İsim güncellenirken hata oluştu.", "error");
    }
  };

  // --- PAYLAŞMA FONKSİYONLARI (YENİ) ---
  const handleShareSingle = async (q) => {
    const shareData = {
      title: 'Hata Defterim Sorusu',
      text: q.student_note ? `Not: ${q.student_note}` : 'Bu soruya bakar mısın?',
      url: q.image,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        showNotification("Soru linki panoya kopyalandı!", "success");
      }
    } catch (err) {
      console.error('Paylaşım iptal edildi veya hata oluştu:', err);
    }
  };

  const handleBulkShare = async () => {
    const selectedQs = questions.filter(q => selectedIds.includes(q.id));
    if (selectedQs.length === 0) return;

    const urlsText = selectedQs.map((q, i) => `${i + 1}. Soru: ${q.image}`).join('\n\n');
    const shareData = {
      title: 'Hata Defterim - Toplu Soru',
      text: `Seçtiğim ${selectedQs.length} soruya bakar mısın?\n\n${urlsText}`
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareData.text);
        showNotification("Soru linkleri panoya kopyalandı!", "success");
      }
    } catch (err) {
      console.error('Toplu paylaşım iptal edildi veya hata oluştu:', err);
    }
  };


  // --- SORU YÜKLEME FONKSİYONLARI ---
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      const fileReaders = files.map(file => new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      }));
      Promise.all(fileReaders).then(results => { setOriginalImages(results); setCurrentCropIndex(0); setPendingImages([]); });
    }
  };

  const handleSkipCrop = () => { setPendingImages(prev => [...prev, originalImages[currentCropIndex]]); proceedToNextImage(); };
  
  const handleCropComplete = () => {
    if (!completedCrop || !imgRef.current) return;
    const canvas = document.createElement('canvas');
    const image = imgRef.current;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    canvas.width = completedCrop.width * scaleX; canvas.height = completedCrop.height * scaleY;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, completedCrop.x * scaleX, completedCrop.y * scaleY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    setPendingImages(prev => [...prev, canvas.toDataURL('image/jpeg', 0.95)]);
    proceedToNextImage();
  };
  
  const proceedToNextImage = () => {
    if (currentCropIndex < originalImages.length - 1) setCurrentCropIndex(prev => prev + 1);
    else setOriginalImages([]); 
  };

  const handleSaveQuestions = async () => {
    if (pendingImages.length === 0 || !user) return;
    setUploading(true);

    let finalName = user.user_metadata?.full_name || "İsimsiz Öğrenci";
    const { data: existingRecords } = await supabase.from('questions').select('user_name').eq('user_id', user.id).limit(1);
    if (existingRecords && existingRecords.length > 0 && existingRecords[0].user_name) {
      finalName = existingRecords[0].user_name;
    }

    for (let i = 0; i < pendingImages.length; i++) {
      try {
        const res = await fetch(pendingImages[i]);
        const blob = await res.blob();
        const fileName = `${user.id}/${Date.now()}_${i}.jpg`;
        await supabase.storage.from('images').upload(fileName, blob);
        const { data: publicUrlData } = supabase.storage.from('images').getPublicUrl(fileName);
        
        await supabase.from('questions').insert([{ 
          user_id: user.id, user_email: user.email, user_name: finalName,
          image: publicUrlData.publicUrl, exam: formExam, subject: formSubject, 
          student_note: studentNote, status: 'unmarked' 
        }]);
      } catch (e) {}
    }
    setUploading(false); setPendingImages([]); setStudentNote("");
    showNotification("Arşive Kaydedildi!", "success");
  };

  // --- KOÇLUK KAĞIDI FONKSİYONLARI ---
  const handleCoachingUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => { setCoachingOriginal(reader.result); setCoachingDrawImage(null); };
      reader.readAsDataURL(file);
    }
  };

  const handleCoachingCropComplete = () => {
    if (!coachingCompletedCrop || !coachingImgRef.current) return;
    const canvas = document.createElement('canvas');
    const image = coachingImgRef.current;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    canvas.width = coachingCompletedCrop.width * scaleX; 
    canvas.height = coachingCompletedCrop.height * scaleY;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, coachingCompletedCrop.x * scaleX, coachingCompletedCrop.y * scaleY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    setCoachingDrawImage(canvas.toDataURL('image/jpeg', 0.95));
    setCoachingOriginal(null); 
  };

  useEffect(() => {
    if (coachingDrawImage && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.src = coachingDrawImage;
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0); 
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.4)'; 
        ctx.lineWidth = Math.max(img.width * 0.03, 15); 
        ctxRef.current = ctx;
      };
    }
  }, [coachingDrawImage]);

  const getCanvasCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    let clientX = e.clientX;
    let clientY = e.clientY;
    
    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    }
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    if (!ctxRef.current) return;
    const { x, y } = getCanvasCoordinates(e);
    ctxRef.current.beginPath();
    ctxRef.current.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    e.preventDefault();
    if (!isDrawing || !ctxRef.current) return;
    const { x, y } = getCanvasCoordinates(e);
    ctxRef.current.lineTo(x, y);
    ctxRef.current.stroke();
  };

  const stopDrawing = (e) => {
    e.preventDefault();
    if (ctxRef.current) ctxRef.current.closePath();
    setIsDrawing(false);
  };

  const handleSaveCoachingToDB = async () => {
    if (!canvasRef.current || !user) return;
    setUploading(true);

    let finalName = user.user_metadata?.full_name || "İsimsiz Öğrenci";
    const { data: existingRecords } = await supabase.from('questions').select('user_name').eq('user_id', user.id).limit(1);
    if (existingRecords && existingRecords.length > 0 && existingRecords[0].user_name) {
      finalName = existingRecords[0].user_name;
    }

    try {
      const finalImageDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
      const res = await fetch(finalImageDataUrl);
      const blob = await res.blob();
      const fileName = `${user.id}/coaching_${Date.now()}.jpg`;
      
      await supabase.storage.from('images').upload(fileName, blob);
      const { data: publicUrlData } = supabase.storage.from('images').getPublicUrl(fileName);
      
      await supabase.from('questions').insert([{ 
        user_id: user.id, user_email: user.email, user_name: finalName,
        image: publicUrlData.publicUrl, 
        exam: 'KOCLUK', 
        subject: 'Haftalık Plan', 
        student_note: 'Koçluk Kağıdı', 
        status: 'solved' 
      }]);

      setCoachingDrawImage(null);
      showNotification("Koçluk Kağıdı Başarıyla Kaydedildi!", "success");
    } catch (e) {
      showNotification("Kaydedilirken hata oluştu!", "error");
    }
    setUploading(false);
  };


  // --- ORTAK FONKSİYONLAR ---
  const handleDeleteQuestion = async (qId, imgUrl) => {
    setQuestions(questions.filter(q => q.id !== qId)); 
    setAllAdminQuestions(allAdminQuestions.filter(q => q.id !== qId)); 
    setSelectedQuestion(null);
    try {
      const path = imgUrl.split('/images/')[1];
      if (path) await supabase.storage.from('images').remove([path]);
      await supabase.from('questions').delete().eq('id', qId);
    } catch (error) {}
  };

  const handleBulkUpdateStatus = async (s) => {
    setQuestions(questions.map(q => selectedIds.includes(q.id) ? { ...q, status: s } : q));
    await supabase.from('questions').update({ status: s }).in('id', selectedIds);
    setSelectedIds([]); setIsSelectionMode(false);
  };

  const handleBulkDelete = async () => {
    if (!window.confirm("Seçili olanları silmek istediğine emin misin?")) return;
    const toDel = questions.filter(q => selectedIds.includes(q.id));
    setQuestions(questions.filter(q => !selectedIds.includes(q.id)));
    const paths = toDel.map(q => q.image.split('/images/')[1]).filter(Boolean);
    if (paths.length > 0) await supabase.storage.from('images').remove(paths);
    await supabase.from('questions').delete().in('id', selectedIds);
    setSelectedIds([]); setIsSelectionMode(false);
  };

  const handleUpdateStatus = async (s) => {
    setQuestions(questions.map(q => q.id === selectedQuestion.id ? { ...q, status: s } : q));
    setAllAdminQuestions(allAdminQuestions.map(q => q.id === selectedQuestion.id ? { ...q, status: s } : q)); 
    setSelectedQuestion({ ...selectedQuestion, status: s });
    await supabase.from('questions').update({ status: s }).eq('id', selectedQuestion.id);
  };

  const toggleSelection = (id) => setSelectedIds(p => p.includes(id) ? p.filter(i => i !== id) : [...p, id]);

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => { setFormSubject(MEB_MUFREDATI[formExam][0]); }, [formExam]);

  const treeData = (() => {
    const t = { TYT: {}, AYT: {} };
    questions.forEach(q => {
      if (q.exam !== 'TYT' && q.exam !== 'AYT') return; 
      if (!t[q.exam][q.subject]) t[q.exam][q.subject] = [];
      t[q.exam][q.subject].push(q);
    });
    return t;
  })();

  const getUserNameOnly = (q) => {
    return (q.user_name && q.user_name !== "İsimsiz Öğrenci") ? q.user_name : "İsimsiz";
  };

  const adminTreeData = (() => {
    const t = {};
    allAdminQuestions.forEach(q => {
      const emailKey = q.user_email || 'eski_kayitlar@sistem.com';
      if (!t[emailKey]) t[emailKey] = { name: getUserNameOnly(q), TYT: {}, AYT: {}, KOCLUK: {} };
      if (!t[emailKey][q.exam]) t[emailKey][q.exam] = {}; 
      if (!t[emailKey][q.exam][q.subject]) t[emailKey][q.exam][q.subject] = [];
      t[emailKey][q.exam][q.subject].push(q);
    });
    return t;
  })();

  const adminStats = (() => {
    const s = {};
    allAdminQuestions.forEach(q => {
      if(q.exam === 'KOCLUK') return; 
      const emailKey = q.user_email || 'eski_kayitlar@sistem.com';
      if(!s[emailKey]) s[emailKey] = { name: getUserNameOnly(q), total: 0, solved: 0 };
      s[emailKey].total++; if(q.status === 'solved') s[emailKey].solved++;
    });
    return s;
  })();

  const toggleQuizSubject = (subj) => setQuizSubjects(prev => prev.includes(subj) ? prev.filter(s => s !== subj) : [...prev, subj]);
  const handleGenerateQuiz = () => {
    let pool = questions.filter(q => q.exam === quizExam);
    if (quizSubjects.length > 0) pool = pool.filter(q => quizSubjects.includes(q.subject));
    if (pool.length === 0) { showNotification("Bu kriterlere uygun arşivinizde soru yok!", "error"); return; }
    
    const shuffled = [...pool].sort(() => 0.5 - Math.random());
    setGeneratedQuiz(shuffled.slice(0, quizCount));
    showNotification("Testiniz hazırlandı!", "success");
  };

  if (loading) return <div className="h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">Yükleniyor...</div>;

  // ==== ADMİN ROTASI ====
  if (isAdminRoute) {
    if (!user || !isAdmin) {
      return (
        <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
          <div className="bg-gray-900 p-8 rounded-3xl shadow-2xl max-w-sm w-full border border-gray-800">
            <h1 className="text-2xl font-black text-white text-center mb-6 tracking-widest uppercase">Admin Panel</h1>
            <form onSubmit={handleAdminAuth} className="space-y-4">
              <input type="password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} className="w-full p-4 rounded-xl bg-gray-800 text-white border border-gray-700 outline-none text-center font-black tracking-widest" placeholder="• • • • • •" />
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-xl font-bold transition-all">Giriş Yap</button>
            </form>
          </div>
        </div>
      );
    }
    return (
      <div className={`min-h-screen ${darkMode ? 'dark bg-gray-950 text-white' : 'bg-gray-50 text-gray-900'}`}>
        {notification.show && <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-xl shadow-xl font-bold text-white ${notification.type === 'error' ? 'bg-red-500' : 'bg-green-500'}`}>{notification.message}</div>}
        
        {/* Admin Soru/Kağıt Detay Modalı */}
        {selectedQuestion && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4">
            <div className="bg-white dark:bg-gray-900 p-6 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto no-scrollbar relative shadow-2xl">
              <button onClick={() => setSelectedQuestion(null)} className="absolute top-4 right-4 text-2xl font-black bg-gray-100 dark:bg-gray-800 w-10 h-10 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">×</button>
              <div className="space-y-6">
                <div className="text-center md:text-left mt-2">
                  <h3 className="font-black text-xl text-blue-600">{getUserNameOnly(selectedQuestion)}</h3>
                  <p className="text-sm font-bold opacity-50 mt-1">{selectedQuestion.exam === 'KOCLUK' ? 'Koçluk Kağıdı' : `${selectedQuestion.exam} - ${selectedQuestion.subject}`}</p>
                </div>
                <div className="flex justify-center bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-2 border border-gray-100 dark:border-gray-800">
                  <img src={selectedQuestion.image} className="max-h-[50vh] object-contain rounded-xl" />
                </div>
                {selectedQuestion.student_note && selectedQuestion.exam !== 'KOCLUK' && <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl text-sm font-medium text-yellow-800 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800/50 break-words whitespace-pre-wrap"><span className="font-bold">Öğrenci Notu:</span> {selectedQuestion.student_note}</div>}
                
                {selectedQuestion.exam !== 'KOCLUK' && (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button onClick={() => handleUpdateStatus('unmarked')} className={`flex-1 py-4 rounded-xl text-xs font-black transition-all ${(!selectedQuestion.status || selectedQuestion.status === 'unmarked') ? 'bg-gray-600 text-white shadow-md' : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>ÇÖZMEDİM</button>
                    <button onClick={() => handleUpdateStatus('review')} className={`flex-1 py-4 rounded-xl text-xs font-black transition-all ${selectedQuestion.status === 'review' ? 'bg-orange-500 text-white shadow-md' : 'bg-orange-50 text-orange-600 hover:bg-orange-100'}`}>TEKRAR</button>
                    <button onClick={() => handleUpdateStatus('solved')} className={`flex-1 py-4 rounded-xl text-xs font-black transition-all ${selectedQuestion.status === 'solved' ? 'bg-green-500 text-white shadow-md' : 'bg-green-50 text-green-600 hover:bg-green-100'}`}>ÇÖZDÜM</button>
                  </div>
                )}
                
                {/* Paylaş ve Sil Butonları */}
                <button onClick={() => handleShareSingle(selectedQuestion)} className="w-full py-3 md:py-4 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-xs md:text-sm font-black border-2 border-blue-100 dark:border-blue-900/30 rounded-xl transition-all mb-2">📤 PAYLAŞ</button>
                <button onClick={() => { if(confirm("Kalıcı olarak silmek istediğine emin misin?")) handleDeleteQuestion(selectedQuestion.id, selectedQuestion.image); }} className="w-full py-3 md:py-4 text-red-500 text-xs md:text-sm font-black border-2 border-red-100 dark:border-red-900/30 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-all">🗑️ KALICI SİL</button>
              </div>
            </div>
          </div>
        )}

        <header className="h-[72px] border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-6 md:px-8 sticky top-0 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md z-50">
          <span className="font-black text-lg md:text-xl text-blue-600 dark:text-blue-500 uppercase tracking-tighter">Admin Panel</span>
          <div className="flex items-center gap-4 md:gap-6">
            <button onClick={() => window.location.href = '/'} className="text-sm font-bold opacity-70 hover:opacity-100">Siteden Çık</button>
            <button onClick={handleLogout} className="text-sm font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-4 py-2 rounded-xl">Çıkış</button>
          </div>
        </header>

        <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6 md:space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
               <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 md:p-8 rounded-3xl text-white shadow-xl">
                 <h3 className="text-xs md:text-sm font-bold text-blue-200 uppercase tracking-widest">Soru Havuzu</h3>
                 <p className="text-4xl md:text-5xl font-black mt-2">{allAdminQuestions.filter(q=>q.exam !== 'KOCLUK').length}</p>
               </div>
               <div className="bg-white dark:bg-gray-900 p-6 md:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-center">
                 <h3 className="text-xs md:text-sm font-bold opacity-50 uppercase tracking-widest flex justify-between"><span>Depolama</span> <span>5GB</span></h3>
                 <div className="h-3 bg-gray-100 dark:bg-gray-800 rounded-full mt-4 overflow-hidden"><div className="bg-blue-500 h-full rounded-full" style={{width: `${(allAdminQuestions.length / 5000) * 100}%`}}></div></div>
               </div>
               <div className="bg-white dark:bg-gray-900 p-6 md:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm flex flex-col justify-center">
                 <button onClick={handleGenerateInviteCode} className="w-full py-5 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400 rounded-2xl font-black hover:bg-blue-100 dark:hover:bg-blue-900/40 active:scale-95 transition-all text-base md:text-lg shadow-sm">🎟️ YENİ KOD ÜRET</button>
               </div>
            </div>

            <div className="bg-white dark:bg-gray-900 p-6 md:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm">
               <h2 className="text-lg md:text-xl font-black mb-6 uppercase tracking-tighter text-gray-800 dark:text-gray-200 flex items-center gap-3">
                 <span className="bg-blue-100 text-blue-600 w-10 h-10 flex items-center justify-center rounded-xl text-xl">📸</span> Öğrenci Klasörleri
               </h2>
               
               {allAdminQuestions.length === 0 ? (
                 <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-3xl"><p className="text-sm font-bold opacity-50">Sistemde henüz hiç veri bulunmuyor.</p></div>
               ) : (
                 <div className="space-y-4">
                   {Object.keys(adminTreeData).map(emailKey => {
                     const student = adminTreeData[emailKey];
                     const totalCount = (student.TYT ? Object.values(student.TYT).flat().length : 0) + (student.AYT ? Object.values(student.AYT).flat().length : 0) + (student.KOCLUK ? Object.values(student.KOCLUK).flat().length : 0);

                     return (
                      <details key={emailKey} className="group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden shadow-sm transition-all">
                         <summary className="font-bold text-gray-800 dark:text-gray-200 cursor-pointer list-none p-4 md:p-5 flex items-center justify-between bg-gray-50 dark:bg-gray-900/50 group-open:border-b border-gray-200 dark:border-gray-700">
                           <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
                             <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex-shrink-0 flex items-center justify-center font-black text-lg">{(student.name[0] || '?').toUpperCase()}</div>
                             <div className="flex flex-col truncate">
                               <div className="flex items-center gap-2">
                                 <span className="text-base md:text-lg truncate">{student.name}</span>
                                 <button onClick={(e) => { e.preventDefault(); handleAdminUpdateUserName(emailKey, student.name); }} className="text-[10px] md:text-xs bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 px-2 py-1 rounded-md transition-colors" title="İsmi Değiştir">✏️</button>
                               </div>
                               <span className="text-[10px] md:text-xs opacity-50 font-normal truncate">{emailKey}</span>
                             </div>
                           </div>
                           <div className="flex items-center gap-4">
                             <span className="text-xs font-black bg-blue-500 text-white px-3 py-1.5 rounded-lg flex-shrink-0">{totalCount} Kayıt</span>
                             <span className="text-gray-400 group-open:rotate-180 transition-transform text-lg">▼</span>
                           </div>
                         </summary>
                         
                         <div className="p-4 md:p-6 bg-white dark:bg-gray-800 space-y-6">
                           {['TYT', 'AYT', 'KOCLUK'].map(ex => {
                             if (!student[ex] || Object.keys(student[ex]).length === 0) return null;
                             return (
                               <details key={ex} className="group/ex">
                                 <summary className="text-base md:text-lg font-black text-blue-600 mb-2 flex items-center justify-between cursor-pointer list-none p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-lg transition-colors">
                                   <div className="flex items-center gap-2">
                                     <span className={`w-2 h-6 rounded-full ${ex === 'KOCLUK' ? 'bg-yellow-500' : 'bg-blue-600'}`}></span> 
                                     {ex === 'KOCLUK' ? 'Koçluk Kağıtları' : ex}
                                   </div>
                                   <span className="text-gray-400 group-open/ex:rotate-180 transition-transform">▼</span>
                                 </summary>
                                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2 md:pl-4 border-l-2 border-gray-100 dark:border-gray-700 ml-3">
                                   {Object.keys(student[ex]).map(sbj => (
                                     <details key={sbj} className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-2xl border border-gray-100 dark:border-gray-700 group/sbj">
                                       <summary className="flex items-center justify-between mb-2 cursor-pointer list-none">
                                          <p className="text-xs md:text-sm font-bold opacity-70 uppercase tracking-widest">{sbj}</p>
                                          <div className="flex items-center gap-2">
                                            <span className="bg-gray-200 dark:bg-gray-700 px-2 py-0.5 rounded-md text-xs font-black">{student[ex][sbj].length}</span>
                                            <span className="text-gray-400 group-open/sbj:rotate-180 transition-transform text-xs">▼</span>
                                          </div>
                                       </summary>
                                       <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-2">
                                         {student[ex][sbj].map(q => (
                                           <div key={q.id} className="relative cursor-pointer hover:scale-105 transition-transform" onClick={() => setSelectedQuestion(q)}>
                                             <div className={`aspect-square rounded-xl overflow-hidden border-2 ${q.status==='solved' ? 'border-green-500' : q.status==='review' ? 'border-orange-500' : 'border-transparent'}`}>
                                               <img src={q.image} className="w-full h-full object-cover" alt="soru"/>
                                             </div>
                                             {q.status === 'solved' && ex !== 'KOCLUK' && <span className="absolute -top-2 -right-2 bg-green-500 text-white text-[10px] px-1.5 py-0.5 rounded-full z-10 shadow-sm">✅</span>}
                                           </div>
                                         ))}
                                       </div>
                                     </details>
                                   ))}
                                 </div>
                               </details>
                             )
                           })}
                         </div>
                      </details>
                     )
                   })}
                 </div>
               )}
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              <div className="bg-white dark:bg-gray-900 p-6 md:p-8 rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-x-auto">
                 <h2 className="text-base md:text-lg font-black mb-6 uppercase tracking-tighter text-gray-800 dark:text-gray-200">📊 Performans (TYT/AYT)</h2>
                 <table className="w-full text-left">
                   <thead><tr className="text-[10px] md:text-xs opacity-40 uppercase border-b border-gray-100 dark:border-gray-800"><th className="pb-3">Öğrenci</th><th className="pb-3">Soru</th><th className="pb-3">Başarı</th></tr></thead>
                   <tbody>
                     {Object.entries(adminStats).map(([mail, s], i) => (
                       <tr key={i} className="border-b border-gray-50 dark:border-gray-800/50">
                         <td className="py-3 text-xs md:text-sm font-bold flex flex-col"><span className="truncate">{s.name}</span><span className="text-[10px] opacity-50 truncate">{mail}</span></td>
                         <td className="py-3 text-xs md:text-sm">{s.total}</td>
                         <td className="py-3 text-xs md:text-sm text-green-500 font-black">%{Math.round((s.solved/s.total)*100) || 0}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
              </div>
            </div>
        </main>
      </div>
    );
  }

  // ==== KULLANICI GİRİŞ/KAYIT EKRANI ====
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
        {notification.show && <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-xl shadow-xl font-bold text-white ${notification.type === 'error' ? 'bg-red-500' : 'bg-green-500'}`}>{notification.message}</div>}
        <div className="bg-white dark:bg-gray-800 p-6 md:p-8 rounded-3xl shadow-2xl max-w-md w-full border border-gray-100 dark:border-gray-700">
          <div className="text-center mb-8"><h1 className="text-2xl md:text-3xl font-black mb-2">📚 Hata Defterim</h1><p className="text-xs md:text-sm font-bold text-gray-400">Özel Koçluk & Takip Sistemi</p></div>
          
          <div className="flex bg-gray-100 dark:bg-gray-900/50 p-1.5 rounded-2xl mb-6 md:mb-8 border border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setAuthMode('login')} className={`flex-1 py-3 text-xs md:text-sm font-bold rounded-xl transition-all ${authMode === 'login' ? 'bg-white dark:bg-gray-800 shadow-sm text-blue-600' : 'text-gray-500'}`}>Giriş Yap</button>
            <button type="button" onClick={() => setAuthMode('signup')} className={`flex-1 py-3 text-xs md:text-sm font-bold rounded-xl transition-all ${authMode === 'signup' ? 'bg-white dark:bg-gray-800 shadow-sm text-blue-600' : 'text-gray-500'}`}>Kayıt Ol</button>
          </div>

          <form className="space-y-4" onSubmit={handleAuth}>
            {authMode === 'signup' && <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} className="w-full p-4 rounded-2xl bg-gray-50 dark:bg-gray-700/50 outline-none focus:ring-2 focus:ring-blue-500 font-medium border border-transparent dark:border-gray-600" placeholder="Ad Soyad" required />}
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full p-4 rounded-2xl bg-gray-50 dark:bg-gray-700/50 outline-none focus:ring-2 focus:ring-blue-500 border border-transparent dark:border-gray-600" placeholder="E-posta" required />
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full p-4 rounded-2xl bg-gray-50 dark:bg-gray-700/50 outline-none focus:ring-2 focus:ring-blue-500 border border-transparent dark:border-gray-600" placeholder="Şifre" required />
            {authMode === 'signup' && <input type="text" value={inviteCode} onChange={e => setInviteCode(e.target.value.toUpperCase())} className="w-full p-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20 outline-none focus:border-blue-500 font-bold text-center text-blue-700 dark:text-blue-300 placeholder-blue-300 dark:placeholder-blue-700" placeholder="DAVET KODU" required />}
            
            <div className="pt-4"><button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-bold shadow-md transition-all active:scale-95">{authMode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}</button></div>
          </form>
        </div>
      </div>
    );
  }

  // ==== ÖĞRENCİ ANA UYGULAMA ====
  return (
    <div className={`min-h-screen flex flex-col pb-24 sm:pb-8 ${darkMode ? 'dark bg-gray-950 text-white' : 'bg-gray-50 text-gray-900'}`}>
      <header className="h-[72px] border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-4 sm:px-6 sticky top-0 bg-inherit z-40 print:hidden">
        <span className="font-black text-lg md:text-xl tracking-tighter">📚 HATA DEFTERİM</span>
        <div className="flex items-center gap-3 md:gap-4">
          <span className="text-xs font-bold opacity-50 hidden sm:block">{user.user_metadata?.full_name || user.email}</span>
          <button onClick={() => setDarkMode(!darkMode)} className="p-2 text-xl">{darkMode ? '☀️' : '🌙'}</button>
          <button onClick={handleLogout} className="text-xs md:text-sm font-bold text-red-500">Çıkış</button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 mt-4 md:mt-6 print:hidden">
        <div className="flex bg-gray-200/50 dark:bg-gray-900/50 p-1.5 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-x-auto no-scrollbar gap-1">
          <button onClick={() => setActiveTab('home')} className={`flex-1 min-w-[100px] py-3 text-xs md:text-sm font-bold transition-all rounded-xl ${activeTab === 'home' ? 'bg-white dark:bg-gray-800 shadow-sm text-blue-600' : 'opacity-50 hover:opacity-100'}`}>🏠 Ana Sayfa</button>
          <button onClick={() => setActiveTab('quiz')} className={`flex-1 min-w-[100px] py-3 text-xs md:text-sm font-bold transition-all rounded-xl ${activeTab === 'quiz' ? 'bg-white dark:bg-gray-800 shadow-sm text-blue-600' : 'opacity-50 hover:opacity-100'}`}>📝 Deneme</button>
          <button onClick={() => setActiveTab('coaching')} className={`flex-1 min-w-[100px] py-3 text-xs md:text-sm font-bold transition-all rounded-xl ${activeTab === 'coaching' ? 'bg-yellow-400 dark:bg-yellow-500 shadow-sm text-gray-900' : 'opacity-50 hover:opacity-100'}`}>🎯 Koçluk</button>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto p-4 sm:p-6 w-full space-y-6 sm:space-y-8 print:p-0">
        
        {/* ANA SAYFA (SORU YÜKLEME VE ARŞİV) */}
        {activeTab === 'home' && (
          <>
            <div className="bg-white dark:bg-gray-900 p-5 md:p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">
                {!originalImages.length && !pendingImages.length && (
                    <label className="w-full h-32 md:h-40 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-3xl flex flex-col items-center justify-center cursor-pointer bg-gray-50 dark:bg-gray-950/50 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors">
                        <span className="text-3xl md:text-4xl mb-2">📸</span>
                        <p className="text-xs md:text-sm font-bold opacity-40 uppercase tracking-widest text-center px-4">Resim Seç veya Sürükle</p>
                        <input type="file" multiple className="hidden" accept="image/*" onChange={handleFileUpload} />
                    </label>
                )}
                {originalImages.length > 0 && (
                    <div className="space-y-6 flex flex-col items-center">
                        <div className="touch-none bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-2 border border-gray-100 dark:border-gray-800 w-full flex justify-center">
                           <ReactCrop crop={crop} onChange={c => setCrop(c)} onComplete={c => setCompletedCrop(c)}>
                               <img ref={imgRef} src={originalImages[currentCropIndex]} className="max-h-[50vh] rounded-xl object-contain" />
                           </ReactCrop>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
                          <button onClick={handleSkipCrop} className="flex-1 py-4 bg-gray-100 dark:bg-gray-800 rounded-2xl font-bold hover:bg-gray-200 transition-all text-sm md:text-base">Kırpmadan Geç</button>
                          <button onClick={handleCropComplete} className="flex-2 bg-blue-600 text-white py-4 rounded-2xl font-bold shadow-md transition-all text-sm md:text-base">Kırp ve Geç ({currentCropIndex+1}/{originalImages.length})</button>
                        </div>
                    </div>
                )}
                {pendingImages.length > 0 && !originalImages.length && (
                    <div className="space-y-6">
                        <div className="flex gap-3 overflow-x-auto pb-2 px-1">
                           {pendingImages.map((img, i) => <img key={i} src={img} className="h-16 w-16 md:h-20 md:w-20 object-cover rounded-xl border-2 border-white shadow flex-shrink-0" />)}
                        </div>
                        
                        <div className="bg-gray-50 dark:bg-gray-800/50 p-4 md:p-6 rounded-3xl border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row gap-4 md:gap-6">
                           <div className="flex flex-col gap-2 flex-1">
                             <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Sınav Modülü</label>
                             <select value={formExam} onChange={e => setFormExam(e.target.value)} className="w-full p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 outline-none font-bold shadow-sm"><option>TYT</option><option>AYT</option></select>
                           </div>
                           <div className="flex flex-col gap-2 flex-1">
                             <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Ders Adı</label>
                             <select value={formSubject} onChange={e => setFormSubject(e.target.value)} className="w-full p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 outline-none font-bold shadow-sm">{MEB_MUFREDATI[formExam].map(s => <option key={s}>{s}</option>)}</select>
                           </div>
                           <div className="flex flex-col gap-2 flex-[1.5]">
                             <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Soru Notu (Opsiyonel)</label>
                             <input type="text" value={studentNote} onChange={e => setStudentNote(e.target.value)} placeholder="İşlem hatası, formül unutulmuş..." className="w-full p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 outline-none shadow-sm" />
                           </div>
                        </div>

                        <button onClick={handleSaveQuestions} disabled={uploading} className="w-full py-5 bg-green-500 text-white rounded-2xl font-black text-lg md:text-xl shadow-lg transition-all">{uploading ? "YÜKLENİYOR..." : "ARŞİVE KAYDET"}</button>
                    </div>
                )}
            </div>

            {/* TYT/AYT ARŞİVİ */}
            <div className="bg-white dark:bg-gray-900 p-5 md:p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">
                <div className="flex justify-between items-center mb-6 md:mb-8"><h2 className="text-lg md:text-xl font-black uppercase tracking-tighter">Soru Arşivi</h2><button onClick={() => { setIsSelectionMode(!isSelectionMode); setSelectedIds([]); }} className="text-[10px] md:text-xs font-bold bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-all">{isSelectionMode ? "İPTAL" : "DÜZENLE"}</button></div>
                <div className="space-y-4">
                  {['TYT', 'AYT'].map(ex => {
                    if (Object.keys(treeData[ex]).length === 0) return null;
                    return (
                      <details key={ex} className="group/ex bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-700 transition-all">
                        <summary className="font-black text-blue-500 text-base md:text-lg cursor-pointer list-none flex justify-between items-center p-4 md:p-5">
                          <div className="flex items-center gap-2"><span className="w-2 h-6 bg-blue-600 rounded-full"></span>{ex}</div>
                          <span className="text-gray-400 group-open/ex:rotate-180 transition-transform text-lg">▼</span>
                        </summary>
                        <div className="p-4 md:p-5 pt-0 space-y-4">
                          {Object.keys(treeData[ex]).map(sbj => (
                            <details key={sbj} className="group/sbj bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700">
                              <summary className="cursor-pointer list-none flex justify-between items-center p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 rounded-xl transition-colors">
                                <p className="text-xs md:text-sm font-bold opacity-70 uppercase tracking-widest">{sbj}</p>
                                <div className="flex items-center gap-2">
                                  <span className="bg-gray-200 dark:bg-gray-800 px-2 py-0.5 rounded-md text-xs font-black">{treeData[ex][sbj].length}</span>
                                  <span className="text-gray-400 group-open/sbj:rotate-180 transition-transform text-xs">▼</span>
                                </div>
                              </summary>
                              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3 p-3 pt-0">
                                {treeData[ex][sbj].map(q => (
                                  <div key={q.id} className="relative group cursor-pointer" onClick={() => isSelectionMode ? toggleSelection(q.id) : setSelectedQuestion(q)}>
                                    <div className={`aspect-square rounded-xl overflow-hidden border-2 transition-all ${q.status==='solved' ? 'border-green-500' : 'border-transparent'} ${selectedIds.includes(q.id) ? 'ring-4 ring-blue-500 scale-95' : 'hover:scale-105'}`}>
                                      <img src={q.image} className="w-full h-full object-cover" />
                                    </div>
                                    {isSelectionMode && selectedIds.includes(q.id) && <div className="absolute inset-0 bg-blue-500/30 flex items-center justify-center text-white font-black rounded-xl">✓</div>}
                                    {!isSelectionMode && q.status === 'solved' && <span className="absolute -top-2 -right-2 bg-green-500 text-white text-[10px] px-1.5 py-0.5 rounded-full z-10 shadow-sm">✅</span>}
                                  </div>
                                ))}
                              </div>
                            </details>
                          ))}
                        </div>
                      </details>
                    )
                  })}
                </div>
            </div>
          </>
        )}

        {/* KOÇLUK EKRANI (MARKER & ÇİZİM) */}
        {activeTab === 'coaching' && (
          <div className="space-y-6 sm:space-y-8">
            <div className="bg-yellow-50 dark:bg-yellow-900/10 p-5 md:p-8 rounded-3xl shadow-sm border border-yellow-200 dark:border-yellow-800/30">
                <div className="mb-6">
                  <h2 className="text-lg md:text-xl font-black text-yellow-600 dark:text-yellow-500 uppercase tracking-tighter flex items-center gap-2">🎯 Yeni Koçluk Kağıdı Yükle</h2>
                  <p className="text-xs md:text-sm font-bold opacity-60 mt-1">Koçunun verdiği kağıdı yükle, bitirdiğin yerlerin üzerini çiz.</p>
                </div>

                {!coachingOriginal && !coachingDrawImage && (
                    <label className="w-full h-32 md:h-40 border-2 border-dashed border-yellow-300 dark:border-yellow-700 rounded-3xl flex flex-col items-center justify-center cursor-pointer bg-white dark:bg-gray-900 hover:bg-yellow-100 dark:hover:bg-yellow-900/20 transition-colors">
                        <span className="text-3xl md:text-4xl mb-2">📄</span>
                        <p className="text-xs md:text-sm font-bold opacity-40 uppercase tracking-widest text-center px-4">Kağıdın Fotoğrafını Seç</p>
                        <input type="file" className="hidden" accept="image/*" onChange={handleCoachingUpload} />
                    </label>
                )}

                {coachingOriginal && !coachingDrawImage && (
                    <div className="space-y-6 flex flex-col items-center">
                        <div className="bg-white dark:bg-gray-800/50 rounded-2xl p-2 border border-gray-100 dark:border-gray-800 w-full flex justify-center">
                           <ReactCrop crop={coachingCrop} onChange={c => setCoachingCrop(c)} onComplete={c => setCoachingCompletedCrop(c)}>
                               <img ref={coachingImgRef} src={coachingOriginal} className="max-h-[50vh] rounded-xl object-contain" />
                           </ReactCrop>
                        </div>
                        <p className="text-xs font-bold opacity-50 text-center">Masa ve arkaplanı kesip sadece kağıdı bırakın.</p>
                        <button onClick={handleCoachingCropComplete} className="w-full max-w-md bg-yellow-400 hover:bg-yellow-500 text-gray-900 py-4 rounded-2xl font-black shadow-md transition-all text-sm md:text-base">Kenarları Kırp ve Çizime Geç</button>
                    </div>
                )}

                {coachingDrawImage && (
                    <div className="space-y-6 flex flex-col items-center">
                        <div className="w-full flex flex-col items-center gap-2">
                           <div className="relative border-4 border-yellow-400 rounded-2xl overflow-hidden bg-white shadow-lg w-full max-w-md">
                             <canvas 
                               ref={canvasRef}
                               onMouseDown={startDrawing}
                               onMouseMove={draw}
                               onMouseUp={stopDrawing}
                               onMouseLeave={stopDrawing}
                               onTouchStart={startDrawing}
                               onTouchMove={draw}
                               onTouchEnd={stopDrawing}
                               className="w-full h-auto object-contain cursor-crosshair touch-none"
                             />
                           </div>
                           <p className="text-xs font-black text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30 px-3 py-1.5 rounded-full mt-2">✍️ Ekrana dokunarak fosforlu kalemle çiz!</p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
                          <button onClick={() => setCoachingDrawImage(null)} className="flex-1 py-4 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-2xl font-bold transition-all text-sm md:text-base">Geri Dön</button>
                          <button onClick={handleSaveCoachingToDB} disabled={uploading} className="flex-2 bg-green-500 hover:bg-green-600 text-white py-4 rounded-2xl font-black shadow-md transition-all text-sm md:text-base">{uploading ? "Kaydediliyor..." : "Arşive Kaydet"}</button>
                        </div>
                    </div>
                )}
            </div>

            <div className="bg-white dark:bg-gray-900 p-5 md:p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800">
                <h2 className="text-lg md:text-xl font-black mb-6 uppercase tracking-tighter text-gray-800 dark:text-gray-200">🗂️ Koçluk Geçmişim</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {questions.filter(q => q.exam === 'KOCLUK').map(q => (
                    <div key={q.id} className="relative group cursor-pointer" onClick={() => setSelectedQuestion(q)}>
                      <div className="aspect-[3/4] rounded-2xl overflow-hidden border-2 border-yellow-200 dark:border-yellow-900/50 hover:border-yellow-500 transition-colors shadow-sm bg-yellow-50 dark:bg-gray-800">
                        <img src={q.image} className="w-full h-full object-cover" />
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-8">
                          <p className="text-[10px] font-bold text-yellow-300">{new Date(q.created_at).toLocaleDateString('tr-TR')}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {questions.filter(q => q.exam === 'KOCLUK').length === 0 && (
                     <p className="text-xs font-bold opacity-40 col-span-full py-8 text-center border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-2xl">Henüz koçluk kağıdı yüklenmemiş.</p>
                  )}
                </div>
            </div>
          </div>
        )}

        {/* DENEME EKRANI */}
        {activeTab === 'quiz' && (
          <div className="space-y-6 sm:space-y-8">
            <div className="bg-white dark:bg-gray-900 p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 print:hidden">
              <h2 className="text-lg md:text-xl font-black mb-6 border-b border-gray-100 dark:border-gray-800 pb-4 flex items-center gap-2">📝 Deneme Hazırla</h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                <div className="flex flex-col gap-3">
                  <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Sınav Modülü</label>
                  <select value={quizExam} onChange={(e) => {setQuizExam(e.target.value); setQuizSubjects([]);}} className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800 outline-none font-bold border border-gray-200 dark:border-gray-700">
                    <option value="TYT">TYT</option>
                    <option value="AYT">AYT</option>
                  </select>
                </div>
                
                <div className="flex flex-col gap-3">
                  <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Dersler (Opsiyonel)</label>
                  <div className="h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-2xl p-3 bg-gray-50 dark:bg-gray-800/50 space-y-2">
                    {MEB_MUFREDATI[quizExam].map(subj => (
                      <label key={subj} className="flex items-center gap-3 cursor-pointer p-2 hover:bg-white dark:hover:bg-gray-700 rounded-xl transition-colors">
                        <input type="checkbox" checked={quizSubjects.includes(subj)} onChange={() => toggleQuizSubject(subj)} className="w-5 h-5 rounded text-blue-600 bg-white border-gray-300" />
                        <span className="font-bold text-sm">{subj}</span>
                      </label>
                    ))}
                  </div>
                </div>
                
                <div className="flex flex-col gap-3">
                  <label className="text-[10px] md:text-xs font-bold opacity-50 uppercase tracking-widest pl-1">Soru Sayısı</label>
                  <input type="number" min="1" max="40" value={quizCount} onChange={(e) => setQuizCount(e.target.value)} className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800 outline-none text-center text-xl font-black border border-gray-200 dark:border-gray-700" />
                  <button onClick={handleGenerateQuiz} className="mt-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-md transition-all active:scale-95">🚀 Testi Başlat</button>
                </div>

              </div>
            </div>

            {generatedQuiz && (
              <div className="bg-white dark:bg-gray-900 p-6 sm:p-12 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-800 print:m-0 print:border-none print:p-0 print:shadow-none">
                <div className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-gray-800 pb-6 print:hidden">
                  <h3 className="text-lg md:text-2xl font-black text-blue-600 dark:text-blue-400">🎯 {quizExam} Deneme <span className="text-sm font-bold opacity-50 text-gray-500">({generatedQuiz.length} Soru)</span></h3>
                  <button onClick={() => window.print()} className="bg-green-500 hover:bg-green-600 text-white px-6 py-3 rounded-xl font-black text-xs md:text-sm shadow-md transition-all">🖨️ PDF ÇIKTISI AL</button>
                </div>
                
                <div className="hidden print:block mb-10 text-center border-b-2 border-black pb-6">
                  <h1 className="text-4xl font-black uppercase tracking-widest">Hata Defterim</h1>
                  <p className="text-gray-600 mt-2 text-lg font-bold">Özel {quizExam} Deneme Sınavı - {generatedQuiz.length} Soru</p>
                </div>

                <div className="space-y-12 print:space-y-16">
                  {generatedQuiz.map((q, i) => (
                    <div key={q.id} className="print:break-inside-avoid">
                      <div className="flex justify-between items-center text-sm font-black text-gray-500 mb-4 print:text-black">
                        <span className="bg-gray-100 dark:bg-gray-800 px-4 py-2 rounded-xl print:bg-transparent print:p-0 print:border print:border-black print:px-2 print:py-1">Soru {i + 1}</span>
                        <span className="uppercase tracking-widest text-[10px] md:text-xs opacity-50 print:opacity-100">{q.subject}</span>
                      </div>
                      <div className="bg-gray-50 dark:bg-gray-800/50 p-2 md:p-4 rounded-2xl border border-gray-100 dark:border-gray-700 print:border-none print:bg-transparent print:p-0">
                        <img src={q.image} alt="Quiz Soru" className="w-full max-w-3xl mx-auto rounded-xl print:rounded-none" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* SEÇİLEN SORU MODALI (Normal Kullanıcı İçin) */}
      {selectedQuestion && !isSelectionMode && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 print:hidden">
          <div className="bg-white dark:bg-gray-900 p-5 md:p-6 rounded-3xl w-full max-w-2xl max-h-[95vh] overflow-y-auto no-scrollbar relative shadow-2xl">
            <button onClick={() => setSelectedQuestion(null)} className="absolute top-4 right-4 text-2xl font-black bg-gray-100 dark:bg-gray-800 w-10 h-10 rounded-full flex items-center justify-center hover:bg-gray-200">×</button>
            <div className="space-y-4 md:space-y-6 mt-6 sm:mt-0">
              <div className="flex justify-center bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-2 border border-gray-100 dark:border-gray-800">
                <img src={selectedQuestion.image} className="max-h-[55vh] object-contain rounded-xl" />
              </div>
              
              {selectedQuestion.student_note && selectedQuestion.exam !== 'KOCLUK' && <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl text-xs md:text-sm font-medium text-yellow-800 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-800/50 break-words whitespace-pre-wrap">📝 {selectedQuestion.student_note}</div>}
              
              {selectedQuestion.exam !== 'KOCLUK' && (
                <div className="flex flex-col sm:flex-row gap-2 md:gap-3">
                  <button onClick={() => handleUpdateStatus('unmarked')} className={`flex-1 py-3 md:py-4 rounded-xl text-[10px] md:text-xs font-black transition-all ${(!selectedQuestion.status || selectedQuestion.status === 'unmarked') ? 'bg-gray-600 text-white shadow-md' : 'bg-gray-100 dark:bg-gray-800'}`}>ÇÖZMEDİM</button>
                  <button onClick={() => handleUpdateStatus('review')} className={`flex-1 py-3 md:py-4 rounded-xl text-[10px] md:text-xs font-black transition-all ${selectedQuestion.status === 'review' ? 'bg-orange-500 text-white shadow-md' : 'bg-orange-50 text-orange-600'}`}>TEKRAR</button>
                  <button onClick={() => handleUpdateStatus('solved')} className={`flex-1 py-3 md:py-4 rounded-xl text-[10px] md:text-xs font-black transition-all ${selectedQuestion.status === 'solved' ? 'bg-green-500 text-white shadow-md' : 'bg-green-50 text-green-600'}`}>ÇÖZDÜM</button>
                </div>
              )}
              
              {/* Paylaş ve Sil Butonları */}
              <button onClick={() => handleShareSingle(selectedQuestion)} className="w-full py-3 md:py-4 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-xs md:text-sm font-black border-2 border-blue-100 dark:border-blue-900/30 rounded-xl transition-all mb-2">📤 PAYLAŞ</button>
              <button onClick={() => { if(confirm("Kalıcı silinsin mi?")) handleDeleteQuestion(selectedQuestion.id, selectedQuestion.image); }} className="w-full py-3 md:py-4 text-red-500 text-xs md:text-sm font-black border-2 border-red-100 dark:border-red-900/30 rounded-xl">🗑️ SİL</button>
            </div>
          </div>
        </div>
      )}

      {/* ÇOKLU SEÇİM ÇUBUĞU */}
      {isSelectionMode && selectedIds.length > 0 && (
        <div className="fixed bottom-0 sm:bottom-6 left-0 sm:left-1/2 sm:-translate-x-1/2 w-full sm:w-auto bg-white dark:bg-gray-900 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] sm:shadow-2xl border-t sm:border border-gray-200 dark:border-gray-800 p-4 sm:rounded-3xl flex justify-center gap-2 sm:gap-3 z-50 print:hidden">
          <button onClick={() => handleBulkUpdateStatus('solved')} className="flex-1 sm:flex-none px-3 md:px-6 py-4 md:py-3 bg-green-500 hover:bg-green-600 text-white rounded-2xl font-black text-xs md:text-sm transition-all shadow-md">✅ ÇÖZÜLDÜ</button>
          
          {/* YENİ TOPLU PAYLAŞ BUTONU */}
          <button onClick={handleBulkShare} className="flex-1 sm:flex-none px-3 md:px-6 py-4 md:py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-2xl font-black text-xs md:text-sm transition-all shadow-md">📤 PAYLAŞ</button>
          
          <button onClick={handleBulkDelete} className="flex-1 sm:flex-none px-3 md:px-6 py-4 md:py-3 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black text-xs md:text-sm transition-all shadow-md">🗑️ SİL</button>
        </div>
      )}
    </div>
  );
}

export default App;