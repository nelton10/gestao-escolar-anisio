import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  doc, 
  onSnapshot, 
  deleteDoc, 
  addDoc, 
  setDoc,
  updateDoc
} from 'firebase/firestore';
import {
  LogOut, Clock, AlertCircle, Trash2,
  Star, AlertTriangle, ArrowRight, User, FileUp, Download,
  BarChart3, Settings, AlertOctagon, CheckCircle2,
  History, UserCheck, Scale, Lock, LogIn, LogOut as LogOutIcon,
  TimerOff, DoorOpen, ListChecks, FileSpreadsheet,
  MessageSquarePlus, ShieldCheck, UserPlus, MoveHorizontal, Search,
  PlusCircle, KeyRound, Siren, ShieldAlert, MapPin
} from 'lucide-react';

// --- CONFIGURAÇÃO FIREBASE ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'escola-anisio-pro';

// --- COMPONENTES AUXILIARES ---

const LiveTimer = ({ startTime, limitSeconds }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const updateTimer = () => setElapsed(Math.floor((new Date().getTime() - startTime) / 1000));
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  const isOvertime = elapsed > limitSeconds;

  return (
    <div className={`flex items-center gap-1.5 font-mono text-sm font-semibold ${isOvertime ? 'text-red-500 animate-pulse' : 'text-slate-600'}`}>
      {isOvertime && <AlertTriangle size={16} />}
      <span>{Math.floor(elapsed / 60).toString().padStart(2, '0')}:{(elapsed % 60).toString().padStart(2, '0')}</span>
    </div>
  );
};

// --- LOGO DA ESCOLA (VETOR NATIVO) ---
const EscolaLogo = ({ className }) => {
  return (
    <svg viewBox="0 0 200 240" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#312e81" />
        </linearGradient>
      </defs>
      <text x="100" y="30" textAnchor="middle" fill="#1e3a8a" fontSize="22" fontWeight="900" fontFamily="sans-serif">EEFM</text>
      <path d="M 40 160 Q 10 100 45 40" fill="none" stroke="#166534" strokeWidth="4" />
      <path d="M 40 160 Q 20 130 15 110 Q 30 110 42 125" fill="#166534" />
      <path d="M 45 125 Q 20 90 25 70 Q 40 80 47 100" fill="#166534" />
      <path d="M 47 95 Q 30 60 40 40 Q 55 55 50 75" fill="#166534" />
      <path d="M 160 160 Q 190 100 155 40" fill="none" stroke="#166534" strokeWidth="4" />
      <path d="M 160 160 Q 180 130 185 110 Q 170 110 158 125" fill="#166534" />
      <path d="M 155 125 Q 180 90 175 70 Q 160 80 153 100" fill="#166534" />
      <path d="M 153 95 Q 170 60 160 40 Q 145 55 150 75" fill="#166534" />
      <path d="M 50 45 L 150 45 L 150 130 Q 150 190 100 210 Q 50 190 50 130 Z" fill="url(#shieldGrad)" />
      <path d="M 50 140 L 150 45 L 150 130 Q 150 190 100 210 Q 50 190 50 130 Z" fill="#ffffff" />
      <path d="M 50 45 L 150 45 L 150 130 Q 150 190 100 210 Q 50 190 50 130 Z" fill="none" stroke="#1e3a8a" strokeWidth="4" />
      <text x="75" y="110" textAnchor="middle" fill="#ffffff" fontSize="55" fontWeight="bold" fontStyle="italic" fontFamily="serif">A</text>
      <text x="125" y="160" textAnchor="middle" fill="#1e3a8a" fontSize="55" fontWeight="bold" fontStyle="italic" fontFamily="serif">T</text>
      <path d="M 20 180 Q 100 215 180 180 L 185 200 Q 100 240 15 200 Z" fill="#ffffff" stroke="#1e3a8a" strokeWidth="2" />
      <text x="100" y="212" textAnchor="middle" fill="#1e3a8a" fontSize="14" fontWeight="900" fontFamily="sans-serif">ANÍSIO TEIXEIRA</text>
      <text x="100" y="235" textAnchor="middle" fill="#1e3a8a" fontSize="10" fontWeight="bold" fontFamily="sans-serif">DESDE 1954</text>
    </svg>
  );
};

// --- APP PRINCIPAL ---

export default function App() {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [userRole, setUserRole] = useState('professor');
  const [activeTab, setActiveTab] = useState('saidas');
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);
  const fileInputRef = useRef(null);

  // Dados Principais
  const [alunos, setAlunos] = useState([]);
  const [activeExits, setActiveExits] = useState([]);
  const [records, setRecords] = useState([]);
  const [config, setConfig] = useState({ 
    autoBlocks: [], 
    exitLimitMinutes: 15, 
    webhook: '',
    passwords: { admin: 'gestao', professor: 'prof', apoio: 'apoio' } 
  });

  // Estados de Formulários
  const [selectedTurma, setSelectedTurma] = useState('');
  const [selectedAlunosIds, setSelectedAlunosIds] = useState([]);
  const [destinoSaida, setDestinoSaida] = useState('Banheiro');
  const [showToast, setShowToast] = useState(null);
  const [currentTimeStr, setCurrentTimeStr] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  // Estados Registos
  const [registoSubTab, setRegistoSubTab] = useState('disciplina');
  const [ocorenciasSelecionadas, setOcorenciasSelecionadas] = useState([]);
  const [meritosSelecionados, setMeritosSelecionados] = useState([]);
  const [customTextoRegisto, setCustomTextoRegisto] = useState('');
  const [permanenciaStatus, setPermanenciaStatus] = useState('Continuará em sala');

  // Estados Admin Manual
  const [nomeNovoAluno, setNomeNovoAluno] = useState('');
  const [turmaNovoAluno, setTurmaNovoAluno] = useState('');
  const [modoNovaTurma, setModoNovaTurma] = useState(false);
  const [alunoEditando, setAlunoEditando] = useState(null);
  const [novaTurmaDestino, setNovaTurmaDestino] = useState('');
  const [turmaOrigem, setTurmaOrigem] = useState('');

  // Medidas Disciplinares
  const [medidaNota, setMedidaNota] = useState('');
  const [medidaAvaliacao, setMedidaAvaliacao] = useState('Neutro');

  // Modal de Atraso
  const [overtimeModal, setOvertimeModal] = useState(null);

  // Acompanhamento / Filtros
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');
  const [filtroBuscaNome, setFiltroBuscaNome] = useState('');
  const [filtroAlunoId, setFiltroAlunoId] = useState('');
  const [tipoRelatorioExport, setTipoRelatorioExport] = useState('todos');

  // Admin States
  const [tempWebhook, setTempWebhook] = useState('');
  const [tempLimit, setTempLimit] = useState(15);
  const [novoBlockStart, setNovoBlockStart] = useState('');
  const [novoBlockEnd, setNovoBlockEnd] = useState('');
  const [novoBlockLabel, setNovoBlockLabel] = useState('');
  const [editPasswords, setEditPasswords] = useState({ admin: 'gestao', professor: 'prof', apoio: 'apoio' });

  const locaisSaida = ["Banheiro", "Bebedouro", "Secretaria", "Coordenação", "Biblioteca", "Enfermaria"];

  const botoesOcorrencia = [
    { label: 'Passear no corredor' }, { label: 'Saída sem autorização' },
    { label: 'Não faz a atividade' }, { label: 'Sem material' },
    { label: 'Uso de Telemóvel' }, { label: 'Conversa Excessiva' },
    { label: 'Conflito verbal' }, { label: 'Atrapalhando a aula' }
  ];

  const botoesMerito = [
    { label: 'Excelente Participação' }, { label: 'Ajudou o Colega' },
    { label: 'Superação de Dificuldade' }, { label: 'Liderança Positiva' }
  ];

  const turmasExistentes = useMemo(() => {
    return [...new Set(alunos.map(a => a.turma))].sort();
  }, [alunos]);

  const getTodayExitsCount = (alunoId) => {
    const today = new Date();
    today.setHours(0,0,0,0);
    return (records || []).filter(r => 
      r.alunoId === alunoId && 
      r.categoria === 'saida' && 
      r.rawTimestamp >= today.getTime()
    ).length;
  };

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTimeStr(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    };
    updateTime();
    const int = setInterval(updateTime, 10000);
    return () => clearInterval(int);
  }, []);

  const activeBlock = useMemo(() => {
    if (!config.autoBlocks || config.autoBlocks.length === 0) return null;
    return config.autoBlocks.find(block => currentTimeStr >= block.start && currentTimeStr <= block.end);
  }, [config.autoBlocks, currentTimeStr]);

  // Reset emergência ao trocar de aba
  useEffect(() => {
    setIsEmergencyMode(false);
  }, [activeTab]);

  // Recuperar sessão salva
  useEffect(() => {
    const savedAuth = localStorage.getItem('anisio_auth');
    if (savedAuth) {
      try {
        const { role, name } = JSON.parse(savedAuth);
        setUserRole(role);
        setUsernameInput(name);
        setIsAuthenticated(true);
      } catch (e) {
        localStorage.removeItem('anisio_auth');
      }
    }
  }, []);

  // Firebase Auth
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) { console.error("Auth Error:", err); }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // Firebase Listeners
  useEffect(() => {
    if (!user) return;
    
    const unsubConfig = onSnapshot(
      doc(db, 'artifacts', appId, 'public', 'data', 'config', 'main'), 
      (d) => {
        if (d.exists()) {
          const data = d.data();
          setConfig(prev => ({ ...prev, ...data }));
          if (data.alunosList) setAlunos(data.alunosList);
          if (data.exitLimitMinutes) setTempLimit(data.exitLimitMinutes);
          if (data.webhook) setTempWebhook(data.webhook);
          if (data.passwords) setEditPasswords(data.passwords);
        }
      }
    );
    
    const unsubExits = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'activeExits'), 
      (s) => {
        setActiveExits(s.docs.map(d => ({ id: d.id, ...d.data() })));
      }
    );
    
    const unsubHistory = onSnapshot(
      collection(db, 'artifacts', appId, 'public', 'data', 'history'), 
      (s) => {
        const data = s.docs.map(d => ({ id: d.id, ...d.data() }));
        setRecords(data.sort((a, b) => b.rawTimestamp - a.rawTimestamp));
      }
    );
    
    return () => { unsubConfig(); unsubExits(); unsubHistory(); };
  }, [user]);

  const showNotification = (msg) => { setShowToast(msg); setTimeout(() => setShowToast(null), 3000); };

  const sendToWebhook = async (data) => {
    if (!config.webhook) return;
    try {
      await fetch(config.webhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, appId })
      });
    } catch (e) { console.error("Webhook error", e); }
  };

  const handleLogin = () => {
    if (!usernameInput) { showNotification("Por favor, introduza o seu nome."); return; }
    const pass = passwordInput.trim().toLowerCase();
    
    const adminPass = (config.passwords?.admin || 'gestao').toLowerCase();
    const profPass = (config.passwords?.professor || 'prof').toLowerCase();
    const apoioPass = (config.passwords?.apoio || 'apoio').toLowerCase();

    let newRole = '';
    if (pass === adminPass || pass === 'gestão') { newRole = 'admin'; }
    else if (pass === profPass) { newRole = 'professor'; }
    else if (pass === apoioPass) { newRole = 'monitor'; setActiveTab('saidas'); }
    else { showNotification("Palavra-passe incorreta."); return; }

    setUserRole(newRole);
    setIsAuthenticated(true);

    if (rememberMe) {
      localStorage.setItem('anisio_auth', JSON.stringify({ role: newRole, name: usernameInput }));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('anisio_auth');
    setIsAuthenticated(false);
    setUsernameInput('');
    setPasswordInput('');
  };

  const saveConfig = async (newData) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'config', 'main'), newData, { merge: true });
      showNotification("Configuração Guardada");
    } catch (e) {
      showNotification("Erro ao guardar configuração");
    }
  };

  const addManualStudent = async () => {
    if (!nomeNovoAluno || !turmaNovoAluno) return showNotification("Preencha nome e turma.");
    const novo = { id: crypto.randomUUID(), nome: nomeNovoAluno.toUpperCase(), turma: turmaNovoAluno.toUpperCase() };
    const novaLista = [...alunos, novo];
    await saveConfig({ alunosList: novaLista });
    setNomeNovoAluno('');
    setTurmaNovoAluno('');
    setModoNovaTurma(false);
    showNotification("Aluno adicionado!");
  };

  const updateStudentClass = async (alunoId, novaTurma) => {
    if (!novaTurma) return showNotification("Selecione uma turma destino.");
    if (!user) return;
    
    try {
      const novaLista = alunos.map(a => a.id === alunoId ? { ...a, turma: novaTurma.toUpperCase() } : a);
      await saveConfig({ alunosList: novaLista });
      const registrosParaAtualizar = records.filter(r => r.alunoId === alunoId);
      for (const r of registrosParaAtualizar) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'history', r.id), {
          turma: novaTurma.toUpperCase()
        });
      }
      setAlunoEditando(null);
      setNovaTurmaDestino('');
      showNotification("Transferência concluída!");
    } catch(e) {
      showNotification("Erro ao transferir aluno");
    }
  };

  const handleCsvUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const lines = text.split('\n');
      const newAlunos = [];
      lines.forEach((line, index) => {
        if (index === 0 && line.toLowerCase().includes('turma')) return;
        const parts = line.split(',');
        if (parts.length >= 2) {
          const turma = parts[0].trim().toUpperCase();
          const nome = parts[1].trim().toUpperCase();
          if (turma && nome) newAlunos.push({ id: crypto.randomUUID(), nome, turma });
        }
      });
      if (newAlunos.length > 0) {
        saveConfig({ alunosList: [...alunos, ...newAlunos] });
        showNotification(`${newAlunos.length} alunos importados!`);
      }
    };
    reader.readAsText(file);
  };

  const finalizeExit = async (exit, registerOccurrence, elapsedMinutesParam = 0) => {
    if (!user) return;
    try {
      const dur = elapsedMinutesParam > 0 ? elapsedMinutesParam : Math.floor((new Date().getTime() - exit.startTime) / 60000);
      const now = new Date();
      const timestampStr = now.toLocaleString('pt-PT');
      
      const recordSaida = {
        alunoId: exit.alunoId, alunoNome: exit.alunoNome, turma: exit.turma,
        categoria: 'saida', detalhe: `${exit.destino} (${dur} min)${exit.isEmergency ? ' [EMERGÊNCIA]' : ''}`,
        timestamp: timestampStr, rawTimestamp: now.getTime(), professor: exit.professor || usernameInput
      };
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), recordSaida);
      sendToWebhook(recordSaida);

      if (registerOccurrence) {
        const recordOco = {
          alunoId: exit.alunoId, alunoNome: exit.alunoNome, turma: exit.turma,
          categoria: 'ocorrencia', detalhe: `Passear pela escola (${dur} min) - Destino: ${exit.destino}`,
          timestamp: timestampStr, rawTimestamp: now.getTime() + 1, professor: usernameInput
        };
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), recordOco);
        sendToWebhook(recordOco);
      }

      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'activeExits', exit.id));
      setOvertimeModal(null);
      showNotification("Retorno registado.");
    } catch(e) {
      console.error("Erro ao finalizar saída:", e);
    }
  };

  const handleReturnClick = (exit) => {
    const limitMinutes = config.exitLimitMinutes || 15;
    const elapsedMinutes = Math.floor((new Date().getTime() - exit.startTime) / 60000);
    if (elapsedMinutes > limitMinutes) setOvertimeModal({ exit, elapsedMinutes });
    else finalizeExit(exit, false);
  };

  const filteredHistory = useMemo(() => {
    return (records || []).filter(r => {
      const matchesTurma = !selectedTurma || r.turma === selectedTurma;
      const matchesNome = !filtroBuscaNome || r.alunoNome.toLowerCase().includes(filtroBuscaNome.toLowerCase());
      const matchesAlunoId = !filtroAlunoId || r.alunoId === filtroAlunoId;
      
      let matchesData = true;
      if (filtroDataInicio || filtroDataFim) {
        const rDate = new Date(r.rawTimestamp); 
        rDate.setHours(0,0,0,0);
        if (filtroDataInicio) { 
          const dIni = new Date(filtroDataInicio); 
          dIni.setHours(0,0,0,0); 
          if (rDate.getTime() < dIni.getTime()) matchesData = false; 
        }
        if (filtroDataFim) { 
          const dFim = new Date(filtroDataFim); 
          dFim.setHours(23,59,59,999); 
          if (rDate.getTime() > dFim.getTime()) matchesData = false; 
        }
      }
      return matchesTurma && matchesNome && matchesData && matchesAlunoId;
    });
  }, [records, selectedTurma, filtroBuscaNome, filtroDataInicio, filtroDataFim, filtroAlunoId]);

  const studentSummary = useMemo(() => {
    const summaryMap = {};
    filteredHistory.forEach(r => {
      if (!summaryMap[r.alunoId]) {
        summaryMap[r.alunoId] = { id: r.alunoId, nome: r.alunoNome, turma: r.turma, saidas: 0, ocorrencias: 0, atrasos: 0 };
      }
      if (r.categoria === 'saida') summaryMap[r.alunoId].saidas++;
      if (r.categoria === 'ocorrencia') summaryMap[r.alunoId].ocorrencias++;
      if (r.categoria === 'atraso') summaryMap[r.alunoId].atrasos++;
    });
    return Object.values(summaryMap).sort((a, b) => b.ocorrencias - a.ocorrencias || a.nome.localeCompare(b.nome));
  }, [filteredHistory]);

  const statsSummary = useMemo(() => {
    const today = new Date(); today.setHours(0,0,0,0);
    const todayRecs = (records || []).filter(r => r.rawTimestamp >= today.getTime());
    return {
      totalSaidas: todayRecs.filter(r => r.categoria === 'saida').length,
      totalOcors: todayRecs.filter(r => r.categoria === 'ocorrencia').length,
      totalAtrasos: todayRecs.filter(r => r.categoria === 'atraso').length
    };
  }, [records]);

  const downloadSmartReport = () => {
    const categories = [
      { id: 'ocorrencia', label: 'Ocorrencias' },
      { id: 'saida', label: 'Saidas' },
      { id: 'atraso', label: 'Atrasos' }
    ];
    if (filteredHistory.length === 0) return showNotification("Sem dados no período filtrado!");
    let xmlData = `<?xml version="1.0"?>
    <?mso-application progid="Excel.Sheet"?>
    <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
     xmlns:o="urn:schemas-microsoft-com:office:office"
     xmlns:x="urn:schemas-microsoft-com:office:excel"
     xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
     <Styles>
      <Style ss:ID="header"><Font ss:Bold="1"/><Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/></Style>
     </Styles>`;
    const categoriesToGen = tipoRelatorioExport === 'todos' ? categories : categories.filter(c => c.id === tipoRelatorioExport);
    categoriesToGen.forEach(cat => {
      const dataSet = filteredHistory.filter(r => r.categoria === cat.id);
      xmlData += `<Worksheet ss:Name="${cat.label}">
      <Table>
       <Column ss:Width="80"/><Column ss:Width="60"/><Column ss:Width="200"/><Column ss:Width="300"/>
       <Row ss:StyleID="header">
        <Cell><Data ss:Type="String">DATA (DIA/MES)</Data></Cell>
        <Cell><Data ss:Type="String">TURMA</Data></Cell>
        <Cell><Data ss:Type="String">NOME</Data></Cell>
        <Cell><Data ss:Type="String">DESCRICAO</Data></Cell>
       </Row>`;
      dataSet.forEach(r => {
        const d = new Date(r.rawTimestamp);
        const diaMes = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
        xmlData += `<Row>
        <Cell><Data ss:Type="String">${diaMes}</Data></Cell>
        <Cell><Data ss:Type="String">${r.turma}</Data></Cell>
        <Cell><Data ss:Type="String">${r.alunoNome}</Data></Cell>
        <Cell><Data ss:Type="String">${r.detalhe}</Data></Cell>
       </Row>`;
      });
      xmlData += `</Table></Worksheet>`;
    });
    xmlData += `</Workbook>`;
    const blob = new Blob([xmlData], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Anisio_Relatorio_${new Date().toLocaleDateString('pt-PT').replace(/\//g, '-')}.xls`;
    link.click();
    showNotification("Relatório gerado com sucesso!");
  };

  const confirmDeleteRecord = async () => {
    if (!deleteConfirm || !user) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'history', deleteConfirm.id));
      setDeleteConfirm(null);
      showNotification("Registo eliminado.");
    } catch(e) {
      showNotification("Erro ao eliminar registo.");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center p-6 font-sans">
        <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-10 max-w-sm w-full shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-white text-center">
          <EscolaLogo className="w-24 h-28 mx-auto mb-5" />
          <h1 className="text-2xl font-bold mb-1 text-slate-800 tracking-tight leading-tight">Anísio Teixeira</h1>
          <p className="text-xs font-semibold text-indigo-500 mb-8 uppercase tracking-widest">Gestão Inteligente</p>
          <div className="space-y-4">
            <input 
              type="text" 
              placeholder="Nome do Professor" 
              value={usernameInput}
              className="w-full px-5 py-4 bg-slate-50 rounded-2xl font-medium text-slate-800 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all placeholder:text-slate-400" 
              onChange={e => setUsernameInput(e.target.value)} 
            />
            <input 
              type="password" 
              placeholder="Código de Acesso (PIN)" 
              value={passwordInput}
              className="w-full px-5 py-4 bg-slate-50 rounded-2xl font-medium text-slate-800 border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all placeholder:text-slate-400" 
              onChange={e => setPasswordInput(e.target.value)} 
            />
            <label className="flex items-center gap-2.5 justify-center cursor-pointer group mt-2 mb-2 p-1">
              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${rememberMe ? 'bg-indigo-500 border-indigo-500' : 'bg-white border-slate-300 group-hover:border-indigo-400'}`}>
                {rememberMe && <CheckCircle2 size={14} className="text-white" />}
              </div>
              <span className="text-xs font-semibold text-slate-500 group-hover:text-slate-700 transition-colors">Manter sessão iniciada</span>
              <input type="checkbox" className="hidden" checked={rememberMe} onChange={() => setRememberMe(!rememberMe)} />
            </label>
            <button 
              onClick={handleLogin} 
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 rounded-2xl font-semibold shadow-md shadow-indigo-500/20 hover:shadow-lg hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2">
              Entrar no Sistema <ArrowRight size={18}/>
            </button>
          </div>
          <p className="mt-8 text-[10px] font-medium text-slate-400 tracking-wider">Sistema concebido por Nelton Costa</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
     
      {/* MODAL ELIMINAR */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 border border-slate-100">
             <div className="bg-red-50 text-red-500 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"><Trash2 size={32}/></div>
             <h3 className="text-center font-bold text-slate-800 text-lg mb-2">Eliminar registo?</h3>
             <p className="text-center text-sm text-slate-500 mb-8">A entrada de <span className="font-semibold text-slate-700">{deleteConfirm.alunoNome}</span> será removida permanentemente.</p>
             <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="py-3.5 bg-slate-100 hover:bg-slate-200 rounded-xl font-semibold text-sm text-slate-600 transition-colors">Cancelar</button>
                <button onClick={confirmDeleteRecord} className="py-3.5 bg-red-500 hover:bg-red-600 rounded-xl font-semibold text-sm text-white shadow-sm transition-colors">Sim, eliminar</button>
             </div>
          </div>
        </div>
      )}

      {/* MODAL ATRASO */}
      {overtimeModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl animate-in zoom-in-95 duration-200 border-2 border-red-100">
            <div className="bg-gradient-to-br from-red-500 to-rose-600 text-white w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-red-500/30 rotate-3"><AlertOctagon size={32} /></div>
            <h2 className="text-xl font-bold text-center text-slate-800 mb-4">Tempo Excedido!</h2>
            <div className="bg-slate-50 p-5 rounded-2xl mb-6 text-center border border-slate-100">
              <p className="text-xs font-semibold text-slate-500 mb-1">Aluno</p>
              <p className="font-bold text-lg text-slate-800 leading-tight mb-4">{overtimeModal.exit.alunoNome}</p>
              <div className="flex justify-center gap-6">
                <div><p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tempo Gasto</p><p className="font-bold text-red-500 text-base">{overtimeModal.elapsedMinutes} min</p></div>
                <div className="w-px bg-slate-200"></div>
                <div><p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Limite</p><p className="font-bold text-slate-700 text-base">{config.exitLimitMinutes} min</p></div>
              </div>
            </div>
            <div className="space-y-3">
              <button onClick={() => finalizeExit(overtimeModal.exit, true, overtimeModal.elapsedMinutes)} className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold shadow-sm text-sm flex justify-center items-center gap-2 transition-colors"><AlertCircle size={18}/> Registar Ocorrência "Passear"</button>
              <button onClick={() => finalizeExit(overtimeModal.exit, false, overtimeModal.elapsedMinutes)} className="w-full py-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-sm transition-colors">Apenas Retornar</button>
            </div>
          </div>
        </div>
      )}

      {showToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 bg-slate-800/95 backdrop-blur-md text-white px-6 py-3.5 rounded-2xl shadow-xl z-[110] font-medium text-sm flex items-center gap-3 animate-in slide-in-from-top-4 border border-slate-700">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-[0_0_8px_rgba(74,222,128,0.6)]"></div> {showToast}
        </div>
      )}

      <header className="bg-white/80 backdrop-blur-xl p-5 border-b border-slate-200/60 flex justify-between items-center sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <EscolaLogo className="w-10 h-11" />
          <div>
            <h2 className="font-bold text-base tracking-tight leading-none text-slate-800">Anísio Teixeira</h2>
            <p className="text-[10px] font-semibold text-indigo-500 uppercase mt-1 tracking-wider">Gestão Inteligente</p>
          </div>
        </div>
        <button onClick={handleLogout} className="p-2.5 rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors"><LogOut size={20} /></button>
      </header>

      <nav className="p-4 max-w-2xl mx-auto w-full">
        <div className="flex bg-white/60 backdrop-blur-md p-1.5 rounded-2xl shadow-sm border border-slate-200/60 overflow-x-auto gap-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {[
            { id: 'saidas', label: 'Saídas', icon: <Clock size={16}/>, hidden: false },
            { id: 'atrasos', label: 'Entradas', icon: <DoorOpen size={16}/>, hidden: userRole === 'monitor' },
            { id: 'registos', label: 'Registos', icon: <AlertCircle size={16}/>, hidden: userRole === 'monitor' },
            { id: 'medidas', label: 'Medidas', icon: <Scale size={16}/>, hidden: userRole === 'monitor' },
            { id: 'acompanhamento', label: 'Análise', icon: <BarChart3 size={16}/>, hidden: userRole === 'monitor' },
            { id: 'admin', label: 'Config', icon: <Settings size={16}/>, hidden: userRole !== 'admin' }
          ].filter(t => !t.hidden).map(t => (
            <button key={t.id} onClick={() => { setActiveTab(t.id); setSelectedAlunosIds([]); }} 
              className={`flex-1 min-w-[80px] py-3 px-2 rounded-xl text-[11px] font-medium transition-all flex flex-col items-center gap-1.5 
              ${activeTab === t.id ? 'bg-white text-indigo-600 shadow-[0_2px_10px_rgb(0,0,0,0.06)] border border-slate-100' : 'text-slate-500 hover:bg-white/40 hover:text-slate-700'}`}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="px-4 pb-28 max-w-2xl mx-auto w-full space-y-6">
       
        {/* --- ABA: SAÍDAS --- */}
        {activeTab === 'saidas' && (
          <div className="space-y-5 animate-in fade-in duration-300">
            <div className={`bg-white p-6 rounded-3xl border shadow-sm transition-all ${isEmergencyMode ? 'border-red-500 ring-2 ring-red-500/20' : activeBlock ? 'border-red-200 bg-red-50/50' : 'border-slate-200/60'}`}>
              <div className="flex justify-between items-center mb-5">
                <h3 className={`text-sm font-semibold flex items-center gap-2 ${isEmergencyMode ? 'text-red-600' : 'text-slate-800'}`}>
                  {isEmergencyMode ? <ShieldAlert size={18}/> : <UserCheck size={18} className="text-indigo-500"/>}
                  {isEmergencyMode ? 'Saída Emergencial' : 'Autorizar Saída'}
                </h3>
                <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-md border tracking-wide ${isEmergencyMode ? 'bg-red-50 text-red-600 border-red-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                  {isEmergencyMode ? 'MODO CRÍTICO' : `Limite: ${config.exitLimitMinutes} min`}
                </span>
              </div>
              
              {activeBlock && !isEmergencyMode ? (
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-red-500 to-rose-500 text-white p-5 rounded-2xl flex items-center gap-4 animate-in zoom-in-95 shadow-md">
                    <Lock size={28} className="opacity-90" />
                    <div><p className="font-semibold text-[11px] uppercase tracking-wider opacity-90">Saídas Bloqueadas</p><p className="font-bold text-base leading-tight mt-0.5">{activeBlock.label}</p></div>
                  </div>
                  <button 
                    onClick={() => setIsEmergencyMode(true)}
                    className="w-full py-4 bg-white border-2 border-red-500 text-red-600 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-red-50 transition-colors"
                  >
                    <Siren size={18}/> Ativar Saída de Emergência
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {isEmergencyMode && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl mb-1 flex items-center justify-between">
                       <p className="text-[11px] font-bold text-red-600 flex items-center gap-2 uppercase tracking-tight"><AlertOctagon size={14}/> Emergência Ativa</p>
                       <button onClick={() => setIsEmergencyMode(false)} className="text-[10px] font-bold text-red-700 underline">Cancelar</button>
                    </div>
                  )}
                  
                  <div className="space-y-3">
                    <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 outline-none transition-all appearance-none" onChange={e => setSelectedTurma(e.target.value)} value={selectedTurma}>
                      <option value="">1. Escolha a Turma...</option>
                      {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    
                    <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 outline-none transition-all appearance-none" id="alunoSelect" disabled={!selectedTurma}>
                      <option value="">2. Selecione o Aluno...</option>
                      {alunos.filter(a => a.turma === selectedTurma).map(a => {
                        const count = getTodayExitsCount(a.id);
                        const isOutside = activeExits.some(ex => ex.alunoId === a.id);
                        return <option key={a.id} value={a.id} disabled={isOutside}>{a.nome} {isOutside ? '(Já fora!)' : (count > 0 ? `[${count} hoje]` : '')}</option>
                      })}
                    </select>

                    {!isEmergencyMode && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-1.5"><MapPin size={12}/> 3. Local de Saída</label>
                        <div className="grid grid-cols-3 gap-2">
                          {locaisSaida.map(local => (
                            <button 
                              key={local} 
                              onClick={() => setDestinoSaida(local)}
                              className={`py-2.5 rounded-xl text-[10px] font-bold border transition-all ${destinoSaida === local ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
                            >
                              {local}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button onClick={async () => {
                    if (!user) return showNotification("Sessão inválida.");
                    const selectEl = document.getElementById('alunoSelect');
                    if (!selectEl) return;
                    const id = selectEl.value;
                    const a = alunos.find(x => x.id === id); if(!a) return showNotification("Selecione um aluno.");
                    if(activeExits.some(ex => ex.alunoId === id)) return;
                    try {
                      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'activeExits'), {
                        alunoId: a.id, alunoNome: a.nome, turma: a.turma, 
                        destino: isEmergencyMode ? 'EMERGÊNCIA' : destinoSaida, 
                        startTime: new Date().getTime(), professor: usernameInput,
                        isEmergency: isEmergencyMode
                      });
                      setIsEmergencyMode(false);
                      showNotification(isEmergencyMode ? "Saída de Emergência Autorizada!" : "Saída Autorizada");
                    } catch(e) {
                      showNotification("Erro ao registrar saída");
                    }
                  }} className={`w-full py-4 rounded-xl font-bold text-sm hover:opacity-90 active:scale-95 transition-all shadow-md disabled:opacity-50 ${isEmergencyMode ? 'bg-red-600 text-white shadow-red-500/20' : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-indigo-500/20'}`} disabled={!selectedTurma}>
                    CONFIRMAR SAÍDA {isEmergencyMode ? 'CRÍTICA' : ''}
                  </button>
                </div>
              )}
            </div>
            
            <div className="space-y-3">
              {activeExits.length > 0 && <h4 className="text-xs font-semibold text-slate-400 tracking-wider ml-2 uppercase">Em circulação</h4>}
              {activeExits.map(e => (
                <div key={e.id} className={`bg-white p-4 rounded-2xl border shadow-sm flex justify-between items-center hover:shadow-md transition-shadow ${e.isEmergency ? 'border-red-200 ring-1 ring-red-100' : 'border-slate-200/60'}`}>
                  <div className="flex items-center gap-3.5">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${e.isEmergency ? 'bg-red-50 text-red-500' : 'bg-indigo-50 text-indigo-500'}`}>
                       {e.isEmergency ? <Siren size={22} /> : <User size={22} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-slate-800 text-sm">{e.alunoNome}</h4>
                        {e.isEmergency && <span className="bg-red-500 text-white text-[8px] px-1.5 py-0.5 rounded font-bold uppercase">Emergência</span>}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span className="text-indigo-600 font-bold">{e.turma}</span> 
                        <span className="text-slate-300">•</span>
                        <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[9px] font-bold text-slate-600 uppercase">{e.destino}</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2.5">
                    <LiveTimer startTime={e.startTime} limitSeconds={(config.exitLimitMinutes || 15) * 60} />
                    <div className="flex gap-2">
                      <button onClick={() => handleReturnClick(e)} className="bg-slate-800 text-white px-3 py-2 rounded-lg text-[10px] font-semibold hover:bg-indigo-600 flex items-center gap-1.5 shadow-sm transition-colors"><CheckCircle2 size={14}/> Voltou</button>
                      <button onClick={() => finalizeExit(e, true)} className="bg-red-50 text-red-600 border border-red-100 px-3 py-2 rounded-lg text-[10px] font-semibold hover:bg-red-500 hover:text-white flex items-center gap-1.5 transition-colors"><TimerOff size={14}/> Demorou</button>
                    </div>
                  </div>
                </div>
              ))}
              {activeExits.length === 0 && (
                <div className="text-center py-8 text-slate-400 text-sm font-medium">Nenhum aluno fora da sala de aula.</div>
              )}
            </div>
          </div>
        )}

        {/* --- ABA: ENTRADAS --- */}
        {activeTab === 'atrasos' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-in fade-in duration-300">
             <div className="flex items-center gap-3 mb-2"><div className="bg-orange-100 p-2.5 rounded-xl text-orange-500"><DoorOpen size={20} /></div><h3 className="font-bold text-sm text-slate-800">Entradas Tardias</h3></div>
             <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 outline-none transition-all appearance-none" onChange={e => {setSelectedTurma(e.target.value); setSelectedAlunosIds([]);}} value={selectedTurma}>
               <option value="">1. Escolha a Turma...</option>
               {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
             </select>
             {selectedTurma && (
               <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                 {alunos.filter(a => a.turma === selectedTurma).map(a => (
                   <button key={a.id} onClick={() => setSelectedAlunosIds(prev => prev.includes(a.id) ? prev.filter(x => x !== a.id) : [...prev, a.id])} 
                     className={`p-3.5 rounded-xl text-xs font-semibold border transition-all text-left ${selectedAlunosIds.includes(a.id) ? 'bg-orange-50 border-orange-400 text-orange-700 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:bg-orange-50/30'}`}>
                     {a.nome}
                   </button>
                 ))}
               </div>
             )}
             <button onClick={async () => {
                if (!user || selectedAlunosIds.length === 0) return showNotification("Selecione os alunos.");
                try {
                  for (const id of selectedAlunosIds) {
                    const alu = alunos.find(a => a.id === id);
                    const record = { alunoId: alu.id, alunoNome: alu.nome, turma: alu.turma, categoria: 'atraso', detalhe: 'Entrada tardia na escola', timestamp: new Date().toLocaleString('pt-PT'), rawTimestamp: new Date().getTime(), professor: usernameInput };
                    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), record); sendToWebhook(record);
                  }
                  setSelectedAlunosIds([]); showNotification("Atrasos registados com sucesso!");
                } catch(e) {
                  console.error("Erro ao registrar atrasos:", e);
                }
             }} className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-semibold shadow-md shadow-orange-500/20 transition-all disabled:opacity-50" disabled={selectedAlunosIds.length === 0}>
               Confirmar Entradas ({selectedAlunosIds.length})
             </button>
          </div>
        )}

        {/* --- ABA: MEDIDAS --- */}
        {activeTab === 'medidas' && (
          <div className="space-y-5 animate-in fade-in duration-300">
             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-5">
                <div className="flex items-center gap-3 mb-2"><div className="bg-purple-100 p-2.5 rounded-xl text-purple-600"><Scale size={20} /></div><h3 className="font-bold text-sm text-slate-800">Avaliação de Retirados</h3></div>
                <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 outline-none transition-all appearance-none" onChange={e => {setSelectedTurma(e.target.value); setSelectedAlunosIds([]);}} value={selectedTurma}>
                  <option value="">1. Escolha a Turma...</option>
                  {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                {selectedTurma && (
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {alunos.filter(a => a.turma === selectedTurma).map(a => (
                      <button key={a.id} onClick={() => setSelectedAlunosIds(prev => prev.includes(a.id) ? prev.filter(x => x !== a.id) : [...prev, a.id])} 
                        className={`p-3 rounded-xl text-xs font-semibold border transition-all text-left ${selectedAlunosIds.includes(a.id) ? 'bg-purple-50 border-purple-400 text-purple-700 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-purple-300 hover:bg-purple-50/30'}`}>
                        {a.nome}
                      </button>
                    ))}
                  </div>
                )}
                <div className="space-y-3">
                  <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Desempenho na Sala de Apoio</label>
                  <div className="flex gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
                    {['Positivo', 'Neutro', 'Negativo'].map(v => (
                      <button key={v} onClick={() => setMedidaAvaliacao(v)} 
                        className={`flex-1 py-2.5 rounded-lg text-xs font-semibold transition-all ${medidaAvaliacao === v ? 'bg-white border border-slate-200 text-purple-600 shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea placeholder="Observações adicionais (opcional)..." className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 h-28 outline-none transition-all resize-none" value={medidaNota} onChange={e => setMedidaNota(e.target.value)}></textarea>
                <button onClick={async () => {
                  if (!user || selectedAlunosIds.length === 0) return showNotification("Selecione os alunos.");
                  try {
                    for (const alunoId of selectedAlunosIds) {
                      const aluno = alunos.find(a => a.id === alunoId);
                      const timestamp = new Date().toLocaleString('pt-PT');
                      const rawTimestamp = new Date().getTime();
                      const recordMedida = { alunoId: aluno.id, alunoNome: aluno.nome, turma: aluno.turma, categoria: 'medida', detalhe: medidaNota ? `RETIRADO: ${medidaNota} (${medidaAvaliacao})` : `RETIRADO: (${medidaAvaliacao})`, timestamp, rawTimestamp, professor: usernameInput };
                      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), recordMedida);
                      sendToWebhook(recordMedida);
                      if (medidaAvaliacao === 'Negativo') {
                        const recordOco = { alunoId: aluno.id, alunoNome: aluno.nome, turma: aluno.turma, categoria: 'ocorrencia', detalhe: `Negativo em Medida Disciplinar: ${medidaNota || 'Sem detalhes'}`, timestamp, rawTimestamp: rawTimestamp + 1, professor: usernameInput };
                        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), recordOco);
                        sendToWebhook(recordOco);
                      }
                    }
                    setMedidaNota(''); setSelectedAlunosIds([]); showNotification(medidaAvaliacao === 'Negativo' ? "Avaliação e Ocorrência registadas!" : "Avaliação guardada com sucesso!");
                  } catch(e) {
                    console.error("Erro ao gravar medidas:", e);
                  }
                }} className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold shadow-md transition-all disabled:opacity-50" disabled={selectedAlunosIds.length === 0}>
                  Gravar Avaliação
                </button>
             </div>
          </div>
        )}

        {/* --- ABA: ANÁLISE --- */}
        {activeTab === 'acompanhamento' && (
          <div className="space-y-6 animate-in fade-in duration-300 pb-10">
            <div className="grid grid-cols-3 gap-3">
               <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-1"><p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Saídas</p><p className="text-2xl font-bold text-indigo-600 leading-none">{statsSummary.totalSaidas}</p></div>
               <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-1"><p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Ocorrências</p><p className="text-2xl font-bold text-red-500 leading-none">{statsSummary.totalOcors}</p></div>
               <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-1"><p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Entradas</p><p className="text-2xl font-bold text-orange-500 leading-none">{statsSummary.totalAtrasos}</p></div>
            </div>

            <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 rounded-3xl text-white shadow-lg space-y-5 border border-slate-700">
               <div className="flex justify-between items-center">
                 <h3 className="text-sm font-semibold flex items-center gap-2"><FileSpreadsheet size={18} className="text-indigo-400"/> Exportação Inteligente</h3>
               </div>
               <div className="space-y-3">
                 <select className="w-full bg-slate-800/50 text-slate-200 border border-slate-700 p-3.5 rounded-xl font-medium text-sm outline-none appearance-none" value={tipoRelatorioExport} onChange={e => setTipoRelatorioExport(e.target.value)}>
                      <option value="todos">Relatório Completo (Multi-Abas)</option>
                      <option value="ocorrencia">Apenas Ocorrências</option>
                      <option value="saida">Apenas Saídas</option>
                      <option value="atraso">Apenas Entradas Tardias</option>
                 </select>
                 <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-medium text-slate-400 mb-1.5 block ml-1">Data Início</label>
                      <input type="date" className="w-full p-3.5 bg-slate-800/50 border border-slate-700 rounded-xl font-medium text-sm text-slate-200 outline-none" value={filtroDataInicio} onChange={e => setFiltroDataInicio(e.target.value)}/>
                    </div>
                    <div>
                      <label className="text-[10px] font-medium text-slate-400 mb-1.5 block ml-1">Data Fim</label>
                      <input type="date" className="w-full p-3.5 bg-slate-800/50 border border-slate-700 rounded-xl font-medium text-sm text-slate-200 outline-none" value={filtroDataFim} onChange={e => setFiltroDataFim(e.target.value)}/>
                    </div>
                 </div>
               </div>
               <button onClick={downloadSmartReport} className="w-full bg-indigo-500 hover:bg-indigo-600 text-white py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-md transition-colors"><Download size={18}/> Baixar Relatório (XLS)</button>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden">
               <div className="bg-slate-50 p-5 border-b border-slate-100 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><ListChecks size={18} className="text-slate-400"/> Resumo de Alunos</h3>
                  <div className="flex flex-col gap-3">
                    <div className="relative">
                      <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input 
                        type="text" 
                        placeholder="Pesquisar por nome..." 
                        className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all placeholder:text-slate-400" 
                        value={filtroBuscaNome} 
                        onChange={e => setFiltroBuscaNome(e.target.value)}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <select className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-medium outline-none appearance-none text-slate-700" value={selectedTurma} onChange={e => {setSelectedTurma(e.target.value); setFiltroAlunoId('');}}>
                        <option value="">Todas as Turmas</option>
                        {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <select className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs font-medium outline-none appearance-none text-slate-700 disabled:bg-slate-50 disabled:text-slate-400" value={filtroAlunoId} onChange={e => setFiltroAlunoId(e.target.value)} disabled={!selectedTurma && alunos.length > 50}>
                        <option value="">Todos os Alunos</option>
                        {alunos.filter(a => !selectedTurma || a.turma === selectedTurma).sort((a,b) => a.nome.localeCompare(b.nome)).map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                      </select>
                    </div>
                  </div>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse">
                   <thead>
                     <tr className="bg-slate-50/50 text-[10px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                       <th className="px-5 py-4 font-medium">Aluno</th>
                       <th className="px-3 py-4 text-center font-medium">S</th>
                       <th className="px-3 py-4 text-center font-medium text-red-500">O</th>
                       <th className="px-3 py-4 text-center font-medium text-orange-500">E</th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50">
                     {studentSummary.filter(s => (!selectedTurma || s.turma === selectedTurma) && (!filtroAlunoId || s.id === filtroAlunoId) && (!filtroBuscaNome || s.nome.toLowerCase().includes(filtroBuscaNome.toLowerCase()))).map((s, idx) => (
                       <tr key={idx} className="hover:bg-slate-50/50 transition-colors group">
                         <td className="px-5 py-3">
                           <p className="text-xs font-semibold text-slate-800">{s.nome}</p>
                           <p className="text-[10px] font-medium text-slate-500 mt-0.5">{s.turma}</p>
                         </td>
                         <td className="px-3 py-3 text-center font-bold text-indigo-600 text-xs">{s.saidas > 0 ? s.saidas : '-'}</td>
                         <td className="px-3 py-3 text-center font-bold text-red-500 text-xs">{s.ocorrencias > 0 ? s.ocorrencias : '-'}</td>
                         <td className="px-3 py-3 text-center font-bold text-orange-500 text-xs">{s.atrasos > 0 ? s.atrasos : '-'}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800 ml-1 flex items-center gap-2 mb-4"><History size={16} className="text-slate-400"/> Registo Recente</h4>
              {filteredHistory.slice(0, 20).map(r => (
                <div key={r.id} className="p-4 rounded-2xl bg-white border border-slate-200/60 shadow-sm flex flex-col hover:shadow-md transition-shadow animate-in slide-in-from-bottom-2">
                  <div className="flex justify-between items-start mb-2.5">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-slate-800">{r.alunoNome}</span>
                      <span className="text-[11px] font-medium text-slate-500 mt-0.5">{r.turma} • Prof. {r.professor}</span>
                    </div>
                    <span className={`px-2.5 py-1 rounded-md font-semibold text-[10px] uppercase tracking-wide border ${
                      r.categoria === 'merito' ? 'text-emerald-700 bg-emerald-50 border-emerald-100' : 
                      r.categoria === 'ocorrencia' ? 'text-red-700 bg-red-50 border-red-100' : 
                      r.categoria === 'atraso' ? 'text-orange-700 bg-orange-50 border-orange-100' : 
                      r.categoria === 'medida' ? 'text-purple-700 bg-purple-50 border-purple-100' : 
                      'text-indigo-700 bg-indigo-50 border-indigo-100'
                    }`}>{r.categoria}</span>
                  </div>
                  <div className={`p-3 rounded-xl font-medium text-xs border ${r.detalhe.includes('EMERGÊNCIA') ? 'bg-red-50 text-red-700 border-red-100' : 'bg-slate-50 text-slate-700 border-slate-100'}`}>{r.detalhe}</div>
                  <div className="flex justify-between items-center mt-3 px-1">
                     <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1.5"><Clock size={12}/> {r.timestamp}</span>
                     {(userRole === 'admin' || r.professor === usernameInput) && (
                       <button onClick={() => setDeleteConfirm(r)} className="text-slate-300 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors"><Trash2 size={14}/></button>
                     )}
                  </div>
                </div>
              ))}
              {filteredHistory.length > 20 && <p className="text-center text-xs text-slate-400 mt-4">Mostrando os últimos 20 registos.</p>}
            </div>
          </div>
        )}

        {/* --- ABA: REGISTOS --- */}
        {activeTab === 'registos' && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-6 animate-in slide-in-from-bottom-4 duration-400">
             <div className="flex bg-slate-100/80 p-1.5 rounded-2xl gap-1 border border-slate-200/50">
                <button onClick={() => setRegistoSubTab('disciplina')} className={`flex-1 py-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${registoSubTab === 'disciplina' ? 'bg-white text-red-600 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}><AlertCircle size={16}/> Disciplina</button>
                <button onClick={() => setRegistoSubTab('merito')} className={`flex-1 py-3.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${registoSubTab === 'merito' ? 'bg-white text-emerald-600 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}><Star size={16}/> Mérito</button>
             </div>
             <div className="space-y-3">
               <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-slate-500/20 focus:border-slate-400 outline-none transition-all appearance-none" onChange={e => {setSelectedTurma(e.target.value); setSelectedAlunosIds([]);}} value={selectedTurma}>
                 <option value="">1. Escolha a Turma...</option>
                 {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
               </select>
               {selectedTurma && (
                 <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto p-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                   {alunos.filter(a => a.turma === selectedTurma).map(a => (
                     <button key={a.id} onClick={() => setSelectedAlunosIds(prev => prev.includes(a.id) ? prev.filter(x => x !== a.id) : [...prev, a.id])} 
                       className={`p-3.5 rounded-xl text-xs font-semibold border transition-all text-left ${selectedAlunosIds.includes(a.id) ? (registoSubTab === 'disciplina' ? 'bg-red-50 border-red-300 text-red-700 shadow-sm' : 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-sm') : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                       {a.nome}
                     </button>
                   ))}
                 </div>
               )}
             </div>
             {registoSubTab === 'disciplina' && selectedAlunosIds.length > 0 && (
               <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100 animate-in fade-in">
                 <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block text-center">Situação do Aluno</label>
                 <div className="flex gap-2">
                    <button onClick={() => setPermanenciaStatus('Retirado de sala')} className={`flex-1 py-3.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 ${permanenciaStatus === 'Retirado de sala' ? 'bg-white border-red-400 text-red-600 shadow-sm' : 'bg-white/50 border-slate-200 text-slate-400 hover:bg-white'}`}><LogOutIcon size={16} /> Foi Retirado</button>
                    <button onClick={() => setPermanenciaStatus('Continuará em sala')} className={`flex-1 py-3.5 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 ${permanenciaStatus === 'Continuará em sala' ? 'bg-white border-indigo-400 text-indigo-600 shadow-sm' : 'bg-white/50 border-slate-200 text-slate-400 hover:bg-white'}`}><LogIn size={16} /> Mantém em Sala</button>
                 </div>
               </div>
             )}
             <div className="grid grid-cols-2 gap-2">
               {(registoSubTab === 'disciplina' ? botoesOcorrencia : botoesMerito).map(btn => (
                 <button key={btn.label} onClick={() => { 
                   const list = registoSubTab === 'disciplina' ? ocorenciasSelecionadas : meritosSelecionados; 
                   const setter = registoSubTab === 'disciplina' ? setOcorenciasSelecionadas : setMeritosSelecionados;
                   setter(list.includes(btn.label) ? list.filter(i => i !== btn.label) : [...list, btn.label]); 
                 }} className={`p-3.5 rounded-xl text-xs font-medium border transition-all text-left ${ (registoSubTab === 'disciplina' ? ocorenciasSelecionadas : meritosSelecionados).includes(btn.label) ? (registoSubTab === 'disciplina' ? 'bg-red-50 text-red-700 border-red-300 shadow-sm' : 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-sm') : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>{btn.label}</button>
               ))}
             </div>
             <div className="space-y-2">
                <div className="flex items-center gap-2 ml-1 text-[11px] font-semibold text-slate-500 uppercase tracking-wider"><MessageSquarePlus size={14}/> Nota (Opcional)</div>
                <textarea 
                  placeholder="Detalhes adicionais..." 
                  className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-slate-500/20 focus:border-slate-400 h-24 outline-none transition-all resize-none"
                  value={customTextoRegisto}
                  onChange={e => setCustomTextoRegisto(e.target.value)}
                ></textarea>
             </div>
             <button onClick={async () => {
                if (!user || selectedAlunosIds.length === 0) return showNotification("Selecione os alunos.");
                const itens = registoSubTab === 'disciplina' ? ocorenciasSelecionadas : meritosSelecionados;
                if (itens.length === 0 && !customTextoRegisto) return showNotification("Escolha o motivo.");
                try {
                  for (const id of selectedAlunosIds) {
                    const alu = alunos.find(a => a.id === id);
                    const baseTimestamp = new Date().getTime();
                    for (const item of itens) {
                      const record = { alunoId: alu.id, alunoNome: alu.nome, turma: alu.turma, categoria: registoSubTab === 'disciplina' ? 'ocorrencia' : 'merito', detalhe: registoSubTab === 'disciplina' ? `${item} [${permanenciaStatus}]` : item, timestamp: new Date().toLocaleString('pt-PT'), rawTimestamp: baseTimestamp, professor: usernameInput };
                      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), record); sendToWebhook(record);
                    }
                    if (customTextoRegisto) {
                      const recordCustom = { alunoId: alu.id, alunoNome: alu.nome, turma: alu.turma, categoria: registoSubTab === 'disciplina' ? 'ocorrencia' : 'merito', detalhe: registoSubTab === 'disciplina' ? `${customTextoRegisto} [${permanenciaStatus}]` : customTextoRegisto, timestamp: new Date().toLocaleString('pt-PT'), rawTimestamp: baseTimestamp + 1, professor: usernameInput };
                      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'history'), recordCustom); sendToWebhook(recordCustom);
                    }
                  }
                  setOcorenciasSelecionadas([]); setMeritosSelecionados([]); setSelectedAlunosIds([]); setCustomTextoRegisto('');
                  showNotification("Registos guardados com sucesso!");
                } catch(e) {
                  console.error("Erro ao gravar registros:", e);
                }
             }} className={`w-full py-4 rounded-xl font-semibold shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 ${registoSubTab === 'disciplina' ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/20' : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'}`} disabled={selectedAlunosIds.length === 0}>Gravar Registos</button>
          </div>
        )}

        {/* --- ABA: ADMIN --- */}
        {activeTab === 'admin' && (
          <div className="space-y-6 animate-in fade-in duration-300 pb-10">
             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-5">
                <div className="flex items-center gap-3 mb-2"><div className="bg-blue-100 p-2.5 rounded-xl text-blue-600"><UserPlus size={20} /></div><h3 className="font-bold text-sm text-slate-800">Novo Aluno</h3></div>
                <div className="space-y-4">
                  <input type="text" placeholder="Nome Completo do Aluno" className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 outline-none transition-all" value={nomeNovoAluno} onChange={e => setNomeNovoAluno(e.target.value)} />
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                       <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Turma do Aluno</label>
                       <button onClick={() => setModoNovaTurma(!modoNovaTurma)} className="text-[10px] font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-md transition-colors">
                         {modoNovaTurma ? 'Usar Existente' : 'Criar Nova'} <PlusCircle size={12}/>
                       </button>
                    </div>
                    {modoNovaTurma ? (
                      <input 
                        type="text" 
                        placeholder="Nome da nova turma (Ex: 9ºA)" 
                        className="w-full p-3.5 bg-white rounded-lg font-medium text-sm text-slate-700 border border-blue-200 focus:border-blue-400 outline-none animate-in slide-in-from-top-2" 
                        value={turmaNovoAluno} 
                        onChange={e => setTurmaNovoAluno(e.target.value)} 
                      />
                    ) : (
                      <select 
                        className="w-full p-3.5 bg-white rounded-lg font-medium text-sm text-slate-700 border border-slate-200 focus:border-blue-400 outline-none appearance-none" 
                        value={turmaNovoAluno} 
                        onChange={e => setTurmaNovoAluno(e.target.value)}
                      >
                        <option value="">Escolher da lista...</option>
                        {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    )}
                  </div>
                  <button onClick={addManualStudent} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-md shadow-blue-500/20 transition-colors">
                    Adicionar Aluno
                  </button>
                </div>
             </div>

             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-5">
                <div className="flex items-center gap-3 mb-2"><div className="bg-orange-100 p-2.5 rounded-xl text-orange-500"><MoveHorizontal size={20} /></div><h3 className="font-bold text-sm text-slate-800">Transferência de Turma</h3></div>
                <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 outline-none appearance-none transition-all" onChange={e => {
                  setTurmaOrigem(e.target.value);
                  setAlunoEditando(null);
                  setNovaTurmaDestino('');
                }} value={turmaOrigem}>
                  <option value="">1. Turma de Origem...</option>
                  {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                {turmaOrigem && (
                  <select className="w-full p-4 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 outline-none appearance-none animate-in fade-in transition-all" onChange={e => {
                    const found = alunos.find(a => a.id === e.target.value);
                    setAlunoEditando(found);
                    setNovaTurmaDestino('');
                  }} value={alunoEditando?.id || ''}>
                    <option value="">2. Selecione o Aluno...</option>
                    {alunos.filter(a => a.turma === turmaOrigem).sort((a,b) => a.nome.localeCompare(b.nome)).map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                  </select>
                )}
                {alunoEditando && (
                  <div className="p-5 bg-orange-50 rounded-2xl border border-orange-200 flex flex-col gap-4 animate-in zoom-in-95">
                    <p className="text-sm font-medium text-orange-800 text-center">Transferir <strong className="font-bold">{alunoEditando.nome}</strong> para:</p>
                    <div className="flex gap-2">
                      <select className="flex-1 p-3 bg-white rounded-xl font-medium text-sm border border-orange-200 outline-none appearance-none text-slate-700" value={novaTurmaDestino} onChange={e => setNovaTurmaDestino(e.target.value)}>
                        <option value="">Nova Turma...</option>
                        {turmasExistentes.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <button onClick={() => {
                        updateStudentClass(alunoEditando.id, novaTurmaDestino);
                        setTurmaOrigem('');
                      }} className="bg-orange-500 hover:bg-orange-600 text-white px-5 rounded-xl font-semibold text-sm shadow-md transition-colors disabled:opacity-50" disabled={!novaTurmaDestino}>Mover</button>
                    </div>
                  </div>
                )}
             </div>

             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-red-500"></div>
                <div className="flex items-center gap-3 mb-2 ml-2">
                   <div className="bg-red-50 p-2.5 rounded-xl text-red-500"><Lock size={20}/></div>
                   <h3 className="font-bold text-sm text-slate-800">Bloqueios de Saída Automáticos</h3>
                </div>
                <div className="ml-2 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                     <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Início</label>
                        <input type="time" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-red-400 transition-colors" value={novoBlockStart} onChange={e => setNovoBlockStart(e.target.value)}/>
                     </div>
                     <div className="space-y-1.5">
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Fim</label>
                        <input type="time" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-red-400 transition-colors" value={novoBlockEnd} onChange={e => setNovoBlockEnd(e.target.value)}/>
                     </div>
                  </div>
                  <input type="text" placeholder="Motivo (ex: Intervalo Manhã)" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-red-400 transition-colors" value={novoBlockLabel} onChange={e => setNovoBlockLabel(e.target.value)}/>
                  <button onClick={() => { 
                     if(!novoBlockStart || !novoBlockEnd || !novoBlockLabel) return showNotification("Preencha todos os campos.");
                     const blocks = [...(config.autoBlocks || []), { start: novoBlockStart, end: novoBlockEnd, label: novoBlockLabel }];
                     saveConfig({ autoBlocks: blocks });
                     setNovoBlockStart(''); setNovoBlockEnd(''); setNovoBlockLabel('');
                  }} className="w-full py-3.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl font-semibold text-sm transition-colors">Adicionar Regra</button>
                  <div className="space-y-2 mt-4 max-h-48 overflow-y-auto pr-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                     {(config.autoBlocks || []).map((b, i) => (
                       <div key={i} className="flex justify-between items-center bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                          <span className="text-xs font-semibold text-slate-700"><span className="text-red-500">{b.start} - {b.end}</span> • {b.label}</span>
                          <button onClick={() => saveConfig({ autoBlocks: config.autoBlocks.filter((_, idx) => idx !== i) })} className="text-slate-400 hover:text-red-500 bg-slate-50 hover:bg-red-50 p-2 rounded-lg transition-colors"><Trash2 size={16}/></button>
                       </div>
                     ))}
                  </div>
                </div>
             </div>

             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-slate-800"></div>
                <div className="flex items-center gap-3 mb-2 ml-2">
                   <div className="bg-slate-100 p-2.5 rounded-xl text-slate-700"><KeyRound size={20}/></div>
                   <h3 className="font-bold text-sm text-slate-800">Senhas de Acesso</h3>
                </div>
                <div className="ml-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                   <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Administração</label>
                      <input type="text" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-slate-400 transition-colors" value={editPasswords.admin} onChange={e => setEditPasswords({...editPasswords, admin: e.target.value})}/>
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Professor</label>
                      <input type="text" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-slate-400 transition-colors" value={editPasswords.professor} onChange={e => setEditPasswords({...editPasswords, professor: e.target.value})}/>
                   </div>
                   <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider ml-1">Apoio (Monitor)</label>
                      <input type="text" className="w-full p-3.5 bg-slate-50 rounded-xl font-medium text-sm text-slate-700 border border-slate-200 outline-none focus:border-slate-400 transition-colors" value={editPasswords.apoio} onChange={e => setEditPasswords({...editPasswords, apoio: e.target.value})}/>
                   </div>
                </div>
                <button onClick={async () => {
                    if(!editPasswords.admin || !editPasswords.professor || !editPasswords.apoio) return showNotification("As senhas não podem estar vazias.");
                    await saveConfig({ passwords: editPasswords });
                    showNotification("Senhas atualizadas com sucesso!");
                }} className="w-full py-3.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-semibold text-sm transition-colors mt-2 ml-2" style={{ width: 'calc(100% - 0.5rem)' }}>Guardar Senhas</button>
             </div>

             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-500"></div>
                <div className="flex items-center gap-3 mb-2 ml-2">
                   <div className="bg-indigo-50 p-2.5 rounded-xl text-indigo-600"><Clock size={20}/></div>
                   <h3 className="font-bold text-sm text-slate-800">Limite Global (Banheiro/Saídas)</h3>
                </div>
                <div className="flex items-center gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-100 ml-2">
                    <div className="flex-1 flex flex-col">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Tempo Máximo</span>
                      <span className="text-xl font-bold text-slate-800">{config.exitLimitMinutes} Minutos</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="number" min="1" className="w-20 p-3 bg-white rounded-xl font-bold text-base text-center border border-slate-200 focus:border-indigo-400 outline-none transition-colors" value={tempLimit} onChange={e => setTempLimit(parseInt(e.target.value) || 1)} />
                      <button onClick={() => saveConfig({ exitLimitMinutes: tempLimit })} className="p-3 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl shadow-md transition-colors">
                        <CheckCircle2 size={20}/>
                      </button>
                    </div>
                </div>
             </div>

             <div className="bg-white p-6 rounded-3xl border border-slate-200/60 shadow-sm space-y-4">
                <div className="flex items-center gap-3 mb-2"><div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600"><FileUp size={20}/></div><h3 className="font-bold text-sm text-slate-800">Importação em Massa (CSV)</h3></div>
                <input type="file" accept=".csv" ref={fileInputRef} onChange={handleCsvUpload} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} className="w-full py-5 bg-slate-50 hover:bg-slate-100 text-slate-600 border-2 border-dashed border-slate-300 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors">Selecionar ficheiro .csv</button>
                <div className="bg-indigo-50 p-4 rounded-xl text-center border border-indigo-100"><span className="text-base font-bold text-indigo-800">{alunos.length} Alunos Cadastrados no Total</span></div>
             </div>
          </div>
        )}
      </main>

      <footer className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-slate-200/60 p-3 flex flex-col items-center justify-center gap-1.5 text-xs font-medium text-slate-500 z-40 px-6 shadow-[0_-4px_20px_rgb(0,0,0,0.03)]">
        <div className="flex justify-between w-full max-w-2xl">
          <div className="flex items-center gap-2.5"><div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div> <span className="font-semibold">{currentTimeStr}</span></div>
          <div className="text-red-500 flex items-center gap-1.5 font-semibold"><AlertCircle size={14}/> {statsSummary.totalOcors} Ocorrências Hoje</div>
        </div>
      </footer>
    </div>
  );
}