import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, 
  BookOpen, 
  Code, 
  Clock, 
  Trophy, 
  LogOut, 
  Settings,
  ChevronRight,
  TrendingUp,
  Award,
  Plus,
  Trash2,
  FileText,
  Link as LinkIcon,
  Upload,
  User,
  Calendar,
  Layers,
  CheckCircle2,
  X,
  ChevronLeft,
  Eye,
  Monitor
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import api from '../services/api';

const AdminDashboard = () => {
  const { user, logout } = useAuthStore();
  const [activeSection, setActiveSection] = useState('Overview');
  const [tests, setTests] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Modals state
  const [showTestModal, setShowTestModal] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedTestId, setSelectedTestId] = useState(null);
  
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [testsRes, statsRes, materialsRes] = await Promise.all([
        api.get('/tests'),
        api.get('/analytics/admin'),
        api.get('/materials')
      ]);
      
      if (testsRes.data.success) setTests(testsRes.data.data);
      if (statsRes.data.success) setStats(statsRes.data.data);
      if (materialsRes.data.success) setMaterials(materialsRes.data.data);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await api.get('/auth/logout');
    logout();
    navigate('/login');
  };

  const deleteTest = async (id) => {
    if (window.confirm('Are you sure you want to delete this test?')) {
      try {
        await api.delete(`/tests/${id}`);
        fetchData();
      } catch (err) {
        alert('Failed to delete test');
      }
    }
  };

  const deleteMaterial = async (id) => {
    if (window.confirm('Delete this study material?')) {
      try {
        await api.delete(`/materials/${id}`);
        fetchData();
      } catch (err) {
        alert('Failed to delete material');
      }
    }
  };

  const navItems = [
    { name: 'Overview', icon: BarChart },
    { name: 'Manage Tests', icon: Layers },
    { name: 'Study Materials', icon: Award },
    { name: 'Settings', icon: Settings },
  ];

  // SECTION: Overview
  const Overview = () => (
    <div className="space-y-10 text-left">
      <div className="grid grid-cols-3 gap-6">
        <StatCard label="Total Attempts" value={stats?.totalAttempts} icon={TrendingUp} color="text-primary-600" bg="bg-primary-50" />
        <StatCard label="Total Tests" value={tests.length} icon={Layers} color="text-indigo-600" bg="bg-indigo-50" />
        <StatCard label="Active Materials" value={materials.length} icon={FileText} color="text-amber-600" bg="bg-amber-50" />
      </div>

      <div className="bg-white rounded-[2rem] border border-slate-100 p-8 shadow-sm">
        <h3 className="text-xl font-bold text-slate-800 mb-6">Top Performers</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-50 text-slate-400 text-sm uppercase tracking-wider font-bold">
                <th className="pb-4 pt-2 px-4">Student</th>
                <th className="pb-4 pt-2 px-4">Test</th>
                <th className="pb-4 pt-2 px-4">Score</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.topPerformers || []).map((p, i) => (
                <tr key={i} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                  <td className="py-4 px-4 font-bold text-slate-800">{p.name}</td>
                  <td className="py-4 px-4 text-slate-500">{p.test}</td>
                  <td className="py-4 px-4 text-emerald-600 font-bold">{p.score}</td>
                </tr>
              ))}
              {(!stats?.topPerformers || stats.topPerformers.length === 0) && (
                <tr>
                  <td colSpan="3" className="py-10 text-center text-slate-300 italic">No attempt data yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const getTestStatus = (test) => {
    const now = new Date();
    if (now < new Date(test.startTime)) return 'Upcoming';
    if (now > new Date(test.endTime)) return 'Ended';
    return 'Live';
  };

  const StatusIndicator = ({ status }) => {
    const colors = {
      Upcoming: 'bg-amber-100 text-amber-600',
      Live: 'bg-emerald-100 text-emerald-600 animate-pulse',
      Ended: 'bg-slate-100 text-slate-500',
    };
    return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${colors[status]}`}>{status}</span>;
  };

  // ADVANCED TEST BUILDER MODAL
  const TestBuilderModal = () => {
    const [step, setStep] = useState(1);
    const [tForm, setTForm] = useState({ 
      title: '', 
      type: 'COMBINED', 
      startTime: '', 
      endTime: '', 
      duration: 60,
      aptitudeDuration: 30,
      isInstant: false,
      questions: []
    });

    const [currentQ, setCurrentQ] = useState({
      type: 'APTITUDE',
      description: '',
      options: ['', '', '', ''],
      correctAnswer: '',
      marks: 1,
      difficulty: 'MEDIUM',
      tags: '',
      duration: 1, 
      sampleTestCases: [{ input: '', output: '' }],
      hiddenTestCases: [{ input: '', output: '' }]
    });

    useEffect(() => {
      if (tForm.type === 'CODING') setCurrentQ(q => ({...q, type: 'CODING'}));
      else if (tForm.type === 'APTITUDE') setCurrentQ(q => ({...q, type: 'APTITUDE'}));
    }, [tForm.type]);

    const addTestCase = (type) => {
      const cases = [...currentQ[type]];
      if (type === 'sampleTestCases' && cases.length >= 5) {
        alert("Maximum 5 sample test cases allowed");
        return;
      }
      setCurrentQ({ ...currentQ, [type]: [...cases, { input: '', output: '' }] });
    };

    const updateTestCase = (type, index, field, value) => {
      const cases = [...currentQ[type]];
      cases[index][field] = value;
      setCurrentQ({ ...currentQ, [type]: cases });
    };

    const removeTestCase = (type, index) => {
      const cases = currentQ[type].filter((_, i) => i !== index);
      setCurrentQ({ ...currentQ, [type]: cases });
    };

    const getTotalCodingTime = (qs) => {
      return qs.filter(q => q.type === 'CODING').reduce((acc, q) => acc + (q.duration || 0), 0);
    };

    // Auto-update total duration only for COMBINED tests
    useEffect(() => {
      if (tForm.type !== 'COMBINED') return;

      const codingTime = getTotalCodingTime(tForm.questions);
      const total = (tForm.aptitudeDuration || 0) + codingTime;
      
      if (tForm.duration !== total) {
        setTForm(prev => ({ ...prev, duration: total }));
      }
    }, [tForm.questions, tForm.aptitudeDuration, tForm.type]);

    const addQuestion = () => {
      // With auto-calculating duration, we just add the question
      setTForm({ ...tForm, questions: [...tForm.questions, currentQ] });
      
      setCurrentQ({
        type: tForm.type === 'CODING' ? 'CODING' : 'APTITUDE',
        description: '',
        options: ['', '', '', ''],
        correctAnswer: '',
        marks: 1,
        difficulty: 'MEDIUM',
        tags: '',
        duration: 5,
        sampleTestCases: [{ input: '', output: '' }],
        hiddenTestCases: [{ input: '', output: '' }]
      });
    };

    const removeQuestion = (idx) => {
      setTForm({ ...tForm, questions: tForm.questions.filter((_, i) => i !== idx) });
    };

    const handleFinalSubmit = async () => {
      try {
        const payload = { ...tForm };
        if (payload.isInstant) {
          const now = new Date();
          payload.startTime = now.toISOString();
          payload.endTime = new Date(now.getTime() + payload.duration * 60000).toISOString();
        }
        await api.post('/tests', payload);
        setShowTestModal(false);
        fetchData();
      } catch (err) { alert('Failed to create test: ' + err.message); }
    };

    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-5xl h-[90vh] rounded-[3rem] shadow-2xl flex flex-col overflow-hidden border border-white/20">
          <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
              <h3 className="text-2xl font-bold text-slate-900">Test Creation Wizard</h3>
              <p className="text-slate-500 text-sm">Step {step} of 2: {step === 1 ? 'Configure Environment' : 'Build Question Bank'}</p>
            </div>
            <div className="flex gap-2">
              {[1, 2].map(s => (
                <div key={s} className={`w-12 h-2 rounded-full transition-all ${step >= s ? 'bg-primary-600' : 'bg-slate-200'}`} />
              ))}
            </div>
            <button onClick={() => setShowTestModal(false)} className="p-3 bg-white shadow-sm border border-slate-100 rounded-2xl hover:bg-red-50 hover:text-red-500 transition-all">
              <X size={20} />
            </button>
          </div>

          <div className="flex-grow overflow-y-auto p-12">
            {step === 1 ? (
              <div className="max-w-2xl mx-auto space-y-8">
                <div className="space-y-4">
                  <label className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Test Title</label>
                  <input 
                    required className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 text-xl font-bold transition-all outline-none focus:ring-4 focus:ring-primary-500/10" 
                    placeholder="e.g. Google Apprentice 2026" 
                    value={tForm.title} onChange={e => setTForm({...tForm, title: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-8 text-left">
                  <div className="space-y-4">
                    <label className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Exam Category</label>
                    <select 
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-bold text-slate-700 outline-none"
                      value={tForm.type} onChange={e => setTForm({...tForm, type: e.target.value})}
                    >
                      <option value="CODING">Coding Challenge</option>
                      <option value="APTITUDE">Aptitude Test</option>
                      <option value="COMBINED">Combined (Coding + Apti)</option>
                    </select>
                  </div>
                   <div className="space-y-4">
                    <label className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">
                      Total Test Duration (Global Window)
                    </label>
                    <div className="relative">
                      <input 
                        type="number"
                        min="1"
                        className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-bold text-slate-700 outline-none focus:ring-4 focus:ring-primary-500/10 transition-all"
                        placeholder="e.g. 60"
                        value={tForm.duration}
                        onChange={e => {
                          const val = Math.max(1, parseInt(e.target.value) || 0);
                          const updates = { ...tForm, duration: val };
                          
                          // Auto-adjust End Time if Start Time exists and we're not in instant mode
                          if (tForm.startTime && !tForm.isInstant) {
                            const start = new Date(tForm.startTime);
                            const end = new Date(start.getTime() + val * 60000);
                            // Adjust for local timezone offset if needed, but ISO for backend
                            updates.endTime = end.toISOString().slice(0, 16);
                          }
                          setTForm(updates);
                        }}
                      />
                      <Clock size={20} className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300" />
                    </div>
                    {tForm.type === 'COMBINED' && (
                       <p className="text-[10px] text-primary-500 font-bold italic px-2">
                         Sum of individual question timers: {(tForm.aptitudeDuration || 0) + getTotalCodingTime(tForm.questions)}m.
                       </p>
                    )}
                  </div>

                  {(tForm.type === 'APTITUDE' || tForm.type === 'COMBINED') && (
                    <div className="space-y-4">
                      <label className="text-sm font-bold text-indigo-600 uppercase tracking-widest px-1">Aptitude Section Time (Mins)</label>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full bg-indigo-50 border border-indigo-100 rounded-2xl py-5 px-8 font-bold text-indigo-900 outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all"
                        placeholder="e.g. 30"
                        value={tForm.aptitudeDuration} 
                        onChange={e => setTForm({...tForm, aptitudeDuration: Math.max(0, parseInt(e.target.value) || 0)})}
                      />
                      <p className="text-[10px] text-indigo-400 italic px-2">This is the time pool dedicated solely to the Aptitude section.</p>
                    </div>
                  )}
                </div>

                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className={`flex-1 flex flex-col items-start gap-1 p-4 rounded-xl border transition-all ${tForm.isInstant ? 'opacity-50 grayscale' : 'bg-slate-50'}`}>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">Window Starts</label>
                      <input 
                        type="datetime-local" 
                        disabled={tForm.isInstant} 
                        className="w-full bg-transparent p-0 text-sm font-medium outline-none" 
                        value={tForm.startTime} 
                        onChange={e => {
                          const start = e.target.value;
                          const updates = { ...tForm, startTime: start };
                          if (tForm.duration) {
                            const startDate = new Date(start);
                            const endDate = new Date(startDate.getTime() + tForm.duration * 60000);
                            updates.endTime = endDate.toISOString().slice(0, 16);
                          }
                          setTForm(updates);
                        }} 
                      />
                    </div>
                    <div className={`flex-1 flex flex-col items-start gap-1 p-4 rounded-xl border transition-all ${tForm.isInstant ? 'opacity-50 grayscale' : 'bg-slate-50'}`}>
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1">Window Ends</label>
                      <input 
                        type="datetime-local" 
                        disabled={tForm.isInstant} 
                        className="w-full bg-transparent p-0 text-sm font-medium outline-none" 
                        value={tForm.endTime} 
                        onChange={e => setTForm({...tForm, endTime: e.target.value})} 
                      />
                    </div>
                  </div>
                  
                  <div 
                    onClick={() => setTForm({...tForm, isInstant: !tForm.isInstant})}
                    className={`flex items-center gap-3 p-6 rounded-[2rem] border-2 cursor-pointer transition-all ${tForm.isInstant ? 'bg-primary-600 border-primary-500 text-white shadow-xl translate-y-[-2px]' : 'bg-slate-50 border-slate-100 text-slate-500'}`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tForm.isInstant ? 'bg-white/20' : 'bg-white shadow-sm'}`}>
                       <Clock size={20} className={tForm.isInstant ? 'text-white' : 'text-primary-600'} />
                    </div>
                    <div>
                       <p className="font-bold text-lg">Instant Launch</p>
                       <p className="text-xs opacity-70">Start test immediately for all students</p>
                    </div>
                    <div className={`ml-auto w-10 h-6 rounded-full p-1 transition-all ${tForm.isInstant ? 'bg-white' : 'bg-slate-200'}`}>
                       <div className={`w-4 h-4 rounded-full transition-all ${tForm.isInstant ? 'bg-primary-600 translate-x-4' : 'bg-white'}`} />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-12 gap-12 h-full">
                <div className="col-span-4 border-r border-slate-100 pr-8 overflow-y-auto">
                  <h4 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6">Added Questions ({tForm.questions.length})</h4>
                  
                  {/* Time Summary Card - Only for Combined Tests */}
                  {tForm.type === 'COMBINED' && (
                    <div className="mb-6 p-4 bg-slate-900 rounded-2xl border border-slate-800 shadow-xl">
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">Section Breakdown</p>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center text-emerald-400 text-xs font-bold uppercase transition-all">
                          <span>Aptitude Pool</span>
                          <span className="text-sm font-black">{tForm.aptitudeDuration}m</span>
                        </div>
                        <div className="flex justify-between items-center text-indigo-400 text-xs font-bold uppercase transition-all">
                          <span>Coding Section</span>
                          <span className="text-sm font-black">{getTotalCodingTime(tForm.questions)}m</span>
                        </div>
                        <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-400 uppercase">Total Auto-Calc</span>
                          <span className="text-sm font-black text-white">{tForm.duration}m</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {tForm.questions.map((q, idx) => (
                      <div key={idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex justify-between items-center group">
                        <div className="truncate pr-4 text-left">
                          <p className="text-xs font-bold text-primary-600 uppercase mb-0.5">{q.type} {q.type === 'CODING' && `(${q.duration}m)`}</p>
                          <p className="text-sm font-bold text-slate-800 truncate">{q.description || "(Empty Description)"}</p>
                        </div>
                        <button onClick={() => removeQuestion(idx)} className="text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                      </div>
                    ))}
                    {tForm.questions.length === 0 && (
                      <div className="py-20 text-center text-slate-300">
                        <Code size={40} className="mx-auto mb-2 opacity-20" />
                        <p className="text-xs font-medium italic">No questions added yet</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="col-span-8 space-y-8 pb-10 text-left overflow-y-auto pr-4">
                   <div className="flex gap-4">
                    {(tForm.type === 'APTITUDE' || tForm.type === 'COMBINED') && (
                      <button 
                        onClick={() => setCurrentQ({...currentQ, type: 'APTITUDE'})}
                        className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${currentQ.type === 'APTITUDE' ? 'border-primary-600 bg-primary-50 text-primary-600 shadow-md' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                      >
                        Aptitude Question
                      </button>
                    )}
                    {(tForm.type === 'CODING' || tForm.type === 'COMBINED') && (
                      <button 
                        onClick={() => setCurrentQ({...currentQ, type: 'CODING'})}
                        className={`flex-1 py-4 rounded-2xl font-bold border-2 transition-all ${currentQ.type === 'CODING' ? 'border-indigo-600 bg-indigo-50 text-indigo-600 shadow-md' : 'border-slate-100 text-slate-400 hover:border-slate-200'}`}
                      >
                        Coding Problem
                      </button>
                    )}
                  </div>

                  <div className="space-y-4">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Problem Statement</label>
                    <textarea 
                      className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-6 min-h-[120px] focus:ring-4 focus:ring-primary-500/10 transition-all outline-none" 
                      placeholder="Write the question content here..."
                      value={currentQ.description} onChange={e => setCurrentQ({...currentQ, description: e.target.value})}
                    />
                  </div>

                  {currentQ.type === 'APTITUDE' ? (
                    <div className="grid grid-cols-2 gap-4">
                      {currentQ.options.map((opt, idx) => (
                        <div key={idx} className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Option {String.fromCharCode(65 + idx)}</label>
                           <input 
                              className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3 px-4 font-medium outline-none focus:border-primary-500" 
                              value={opt} onChange={e => {
                                const newOpts = [...currentQ.options];
                                newOpts[idx] = e.target.value;
                                setCurrentQ({...currentQ, options: newOpts});
                              }}
                           />
                        </div>
                      ))}
                      <div className="col-span-2 grid grid-cols-2 gap-4 pt-2">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Correct Option</label>
                          <select 
                            className="w-full bg-slate-900 text-white rounded-xl py-4 px-6 font-bold cursor-pointer"
                            value={currentQ.correctAnswer} onChange={e => setCurrentQ({...currentQ, correctAnswer: e.target.value})}
                          >
                            <option value="">Select Answer</option>
                            {currentQ.options.map((opt, idx) => <option key={idx} value={opt}>{String.fromCharCode(65 + idx)}: {opt}</option>)}
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase px-2">Marks</label>
                          <input 
                            type="number" 
                            className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 font-medium outline-none focus:border-primary-500" 
                            value={currentQ.marks} 
                            onChange={e => setCurrentQ({...currentQ, marks: parseInt(e.target.value) || 0})} 
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-400 uppercase px-2">Individual Timer (Mins)</label>
                          <input type="number" min="1" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3" value={currentQ.duration} onChange={e => setCurrentQ({...currentQ, duration: Math.max(1, parseInt(e.target.value) || 1)})} />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-400 uppercase px-2">Marks</label>
                          <input type="number" className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3" value={currentQ.marks} onChange={e => setCurrentQ({...currentQ, marks: parseInt(e.target.value)})} />
                        </div>
                      </div>
                      <div className="space-y-6">
                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-6">
                          <div className="flex justify-between items-center">
                            <h5 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Sample Test Cases (Max 5)</h5>
                            {currentQ.sampleTestCases.length < 5 && (
                              <button 
                                onClick={() => addTestCase('sampleTestCases')}
                                className="text-primary-600 hover:text-primary-700 text-xs font-bold flex items-center gap-1"
                              >
                                <Plus size={14} /> Add Sample
                              </button>
                            )}
                          </div>
                          
                          <div className="space-y-4">
                            {currentQ.sampleTestCases.map((tc, idx) => (
                              <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 relative group/tc">
                                {currentQ.sampleTestCases.length > 1 && (
                                  <button 
                                    onClick={() => removeTestCase('sampleTestCases', idx)}
                                    className="absolute -top-2 -right-2 p-1.5 bg-red-50 text-red-500 rounded-full opacity-0 group-hover/tc:opacity-100 transition-opacity shadow-sm border border-red-100"
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                                <div className="grid grid-cols-2 gap-4">
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Input</label>
                                    <textarea 
                                      className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs font-mono outline-none focus:border-primary-500 min-h-[60px]"
                                      placeholder="Standard input..."
                                      value={tc.input}
                                      onChange={(e) => updateTestCase('sampleTestCases', idx, 'input', e.target.value)}
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Expected Output</label>
                                    <textarea 
                                      className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs font-mono outline-none focus:border-primary-500 min-h-[60px]"
                                      placeholder="Expected output..."
                                      value={tc.output}
                                      onChange={(e) => updateTestCase('sampleTestCases', idx, 'output', e.target.value)}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 space-y-6">
                          <div className="flex justify-between items-center">
                            <h5 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Hidden Test Cases</h5>
                            <button 
                              onClick={() => addTestCase('hiddenTestCases')}
                              className="text-indigo-600 hover:text-indigo-700 text-xs font-bold flex items-center gap-1"
                            >
                              <Plus size={14} /> Add Hidden
                            </button>
                          </div>
                          
                          <div className="space-y-4">
                            {currentQ.hiddenTestCases.map((tc, idx) => (
                              <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-100 space-y-3 relative group/tc">
                                {currentQ.hiddenTestCases.length > 1 && (
                                  <button 
                                    onClick={() => removeTestCase('hiddenTestCases', idx)}
                                    className="absolute -top-2 -right-2 p-1.5 bg-red-50 text-red-500 rounded-full opacity-0 group-hover/tc:opacity-100 transition-opacity shadow-sm border border-red-100"
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                                <div className="grid grid-cols-2 gap-4">
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Input</label>
                                    <textarea 
                                      className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs font-mono outline-none focus:border-indigo-500 min-h-[60px]"
                                      placeholder="Input for hidden test..."
                                      value={tc.input}
                                      onChange={(e) => updateTestCase('hiddenTestCases', idx, 'input', e.target.value)}
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Expected Output</label>
                                    <textarea 
                                      className="w-full bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs font-mono outline-none focus:border-indigo-500 min-h-[60px]"
                                      placeholder="Expected hidden output..."
                                      value={tc.output}
                                      onChange={(e) => updateTestCase('hiddenTestCases', idx, 'output', e.target.value)}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <button 
                    onClick={addQuestion}
                    className="w-full bg-slate-900 hover:bg-black text-white font-bold py-5 rounded-3xl shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95"
                  >
                    <CheckCircle2 size={24} /> Add Question to Bank
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="p-8 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center">
            {step === 2 ? (
              <button 
                onClick={() => setStep(1)}
                className="flex items-center gap-2 text-slate-400 font-bold hover:text-slate-600 px-6 py-4"
              >
                <ChevronLeft size={20} /> Back to Details
              </button>
            ) : <div />}
            
            <div className="flex gap-4">
              {step === 1 ? (
                <button 
                  onClick={() => setStep(2)}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-10 py-4 rounded-2xl shadow-lg shadow-primary-500/20 flex items-center gap-2"
                >
                  Configure Questions <ChevronRight size={20} />
                </button>
              ) : (
                <button 
                  onClick={handleFinalSubmit}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-12 py-4 rounded-2xl shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                >
                  Finalize & Launch <Plus size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const TestDetailsModal = () => {
    const [details, setDetails] = useState(null);
    const [loadingDetails, setLoadingDetails] = useState(true);

    useEffect(() => {
      if (selectedTestId) {
        api.get(`/tests/${selectedTestId}/analytics`).then((res) => {
          if (res.data.success) {
            setDetails(res.data.data);
          }
          setLoadingDetails(false);
        }).catch(() => setLoadingDetails(false));
      }
    }, [selectedTestId]);

    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-4xl h-[80vh] rounded-[3rem] shadow-2xl flex flex-col overflow-hidden border border-white/20">
          <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
              <h3 className="text-2xl font-bold text-slate-900">{details?.testTitle || 'Test Details'}</h3>
              <p className="text-slate-500 text-sm">Attempt analytics and student readiness</p>
            </div>
            <button onClick={() => setShowDetailsModal(false)} className="p-3 bg-white shadow-sm border border-slate-100 rounded-2xl hover:bg-red-50 hover:text-red-500 transition-all">
              <X size={20} />
            </button>
          </div>

          <div className="flex-grow overflow-y-auto p-10 bg-slate-50">
            {loadingDetails ? (
               <div className="flex justify-center items-center h-full">
                 <div className="animate-spin w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full" />
               </div>
            ) : (
               <div className="grid grid-cols-2 gap-8">
                  <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100">
                    <h4 className="text-sm font-bold text-emerald-600 uppercase tracking-widest mb-4 flex items-center gap-2"><CheckCircle2 size={18}/> Taken ({details?.taken.length || 0})</h4>
                    <div className="space-y-3">
                      {(details?.taken || []).map(t => (
                        <div key={t.userId} className="flex justify-between items-center p-4 bg-emerald-50/30 rounded-2xl border border-emerald-100/50">
                           <div>
                             <p className="font-bold text-slate-800 text-sm">{t.name}</p>
                             <p className="text-[10px] uppercase font-bold text-slate-400">{t.email}</p>
                           </div>
                           <div className="text-right">
                             <div className="px-3 py-1 bg-white border border-emerald-200 text-emerald-700 rounded-full text-xs font-black shadow-sm">{t.score} PTS</div>
                           </div>
                        </div>
                      ))}
                      {details?.taken.length === 0 && <p className="text-sm text-slate-400 italic">No one has taken this test yet.</p>}
                    </div>
                  </div>

                  <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100">
                    <h4 className="text-sm font-bold text-amber-600 uppercase tracking-widest mb-4 flex items-center gap-2"><Clock size={18}/> Remaining ({details?.remaining.length || 0})</h4>
                    <div className="space-y-3">
                      {(details?.remaining || []).map(r => (
                        <div key={r.id} className="flex justify-between items-center p-4 bg-amber-50/20 rounded-2xl border border-amber-100/50">
                           <div>
                             <p className="font-bold text-slate-700 text-sm">{r.name}</p>
                             <p className="text-[10px] uppercase font-bold text-slate-400">{r.email}</p>
                           </div>
                        </div>
                      ))}
                      {details?.remaining.length === 0 && <p className="text-sm text-slate-400 italic">All students have attempted the test.</p>}
                    </div>
                  </div>
               </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Rest of the component (ManageTests, ManageMaterials, StatCard, render, etc.)
  const ManageTests = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-bold text-slate-800">All Tests</h3>
        <button 
          onClick={() => setShowTestModal(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 px-6 rounded-2xl flex items-center gap-2 shadow-lg shadow-primary-500/30 transition-all"
        >
          <Plus size={20} /> Create New Test
        </button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {tests.map(test => (
          <div key={test.id} className="bg-white p-6 rounded-3xl border border-slate-100 flex justify-between items-center shadow-sm">
            <div>
              <div className="flex items-center gap-3">
                <h4 className="font-bold text-lg text-slate-800 capitalize">{test.title}</h4>
                <span className="px-2.5 py-0.5 bg-slate-100 rounded-full text-[10px] font-black text-slate-500 tracking-widest uppercase">{test.type}</span>
              </div>
              <div className="flex items-center gap-4 mt-1 text-sm text-slate-500">
                <span className="flex items-center gap-1.5"><Calendar size={14}/> {new Date(test.startTime).toLocaleDateString()}</span>
                <span className="flex items-center gap-1.5"><StatusIndicator status={getTestStatus(test)} /></span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => {
                  setSelectedTestId(test.id);
                  setShowDetailsModal(true);
                }}
                className="p-3 text-primary-500 bg-primary-50 hover:bg-primary-100 rounded-xl transition-all font-bold text-sm flex items-center gap-2"
              >
                <Eye size={18} /> View Details
              </button>
              <button 
                onClick={() => deleteTest(test.id)}
                className="p-3 text-red-500 hover:bg-red-50 rounded-xl transition-all"
              >
                <Trash2 size={20} />
              </button>
            </div>
          </div>
        ))}
        {tests.length === 0 && (
          <div className="col-span-2 py-20 text-center bg-white rounded-[2rem] border-2 border-dashed border-slate-100">
             <Layers size={40} className="mx-auto mb-2 text-slate-200" />
             <p className="text-slate-400 font-medium">No tests created yet.</p>
          </div>
        )}
      </div>
    </div>
  );

  const ManageMaterials = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-bold text-slate-800">Study Resources</h3>
        <button 
          onClick={() => setShowMaterialModal(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 px-6 rounded-2xl flex items-center gap-2 shadow-lg shadow-primary-500/30 transition-all"
        >
          <Upload size={20} /> Add Material
        </button>
      </div>

      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50/50 text-slate-400 text-sm font-bold uppercase tracking-wider">
            <tr>
              <th className="py-5 px-8">Title & Topic</th>
              <th className="py-5 px-8">Type</th>
              <th className="py-5 px-8">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {materials.map(m => (
              <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="py-5 px-8">
                  <p className="font-bold text-slate-800">{m.title}</p>
                  <p className="text-xs text-slate-400 font-bold uppercase mt-1">{m.companyTag || 'General'}</p>
                </td>
                <td className="py-5 px-8">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest ${
                    m.type === 'URL' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {m.type}
                  </span>
                </td>
                <td className="py-5 px-8">
                  <button onClick={() => deleteMaterial(m.id)} className="text-red-400 hover:text-red-600"><Trash2 size={18}/></button>
                </td>
              </tr>
            ))}
            {materials.length === 0 && (
              <tr>
                <td colSpan="3" className="py-20 text-center text-slate-400 italic">No materials uploaded yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const MaterialModal = () => {
    const [mForm, setMForm] = useState({ title: '', companyTag: '', type: 'URL', url: '' });
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const handleUpload = async (e) => {
      e.preventDefault();
      setUploading(true);
      const formData = new FormData();
      formData.append('title', mForm.title);
      formData.append('companyTag', mForm.companyTag);
      formData.append('type', mForm.type);
      if (mForm.type === 'URL') formData.append('url', mForm.url);
      else if (file) formData.append('file', file);

      try {
        await api.post('/materials', formData);
        setShowMaterialModal(false);
        fetchData();
      } catch (err) {
        alert('Upload failed');
      } finally {
        setUploading(false);
      }
    };

    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
          <h3 className="text-2xl font-bold text-slate-900 mb-8">Add Study Material</h3>
          <form onSubmit={handleUpload} className="space-y-6">
            <input 
              required className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 focus:ring-2 focus:ring-primary-500/20" 
              placeholder="Material Title" 
              value={mForm.title} onChange={e => setMForm({...mForm, title: e.target.value})}
            />
            <input 
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6" 
              placeholder="Company or Topic (e.g. Google, DBMS)" 
              value={mForm.companyTag} onChange={e => setMForm({...mForm, companyTag: e.target.value})}
            />
            <select 
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6"
              value={mForm.type} onChange={e => setMForm({...mForm, type: e.target.value})}
            >
              <option value="URL">External URL</option>
              <option value="PDF">PDF Document</option>
              <option value="IMAGE">Image Resource</option>
            </select>
            
            {mForm.type === 'URL' ? (
              <input 
                required className="w-full bg-slate-100 border-2 border-dashed border-slate-200 rounded-2xl py-4 px-6" 
                placeholder="https://example.com" value={mForm.url} onChange={e => setMForm({...mForm, url: e.target.value})}
              />
            ) : (
              <input type="file" required className="w-full" onChange={e => setFile(e.target.files[0])} />
            )}

            <div className="flex gap-4 pt-4">
              <button type="button" onClick={() => setShowMaterialModal(false)} className="flex-1 py-4 font-bold text-slate-400">Cancel</button>
              <button disabled={uploading} type="submit" className="flex-1 bg-primary-600 text-white font-bold py-4 rounded-2xl">
                {uploading ? 'Confirm' : 'Uploading...'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  const StatCard = ({ label, value, icon: Icon, color, bg }) => (
    <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
      <div className={`w-12 h-12 ${bg} ${color} rounded-2xl flex items-center justify-center mb-4`}>
        <Icon size={24} />
      </div>
      <p className="text-slate-500 text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-1">{value || '0'}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] flex">
      {showMaterialModal && <MaterialModal />}
      {showTestModal && <TestBuilderModal />}
      {showDetailsModal && <TestDetailsModal />}

      <div className="w-72 bg-white border-r border-slate-200 p-6 flex flex-col sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-12 px-2">
          <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary-500/30">
            <Plus size={24} />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-800">AdminCenter</span>
        </div>

        <nav className="space-y-2 flex-grow">
          {navItems.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveSection(item.name)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all ${
                activeSection === item.name 
                  ? 'bg-primary-50 text-primary-600 font-bold shadow-md shadow-primary-500/10' 
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <item.icon size={20} />
              {item.name}
            </button>
          ))}
        </nav>

        <button onClick={handleLogout} className="mt-auto flex items-center gap-3 px-4 py-3.5 text-red-500 hover:bg-red-50 rounded-2xl transition-all font-medium">
          <LogOut size={20} /> Sign Out
        </button>
      </div>

      <main className="flex-grow p-10 overflow-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">{activeSection}</h2>
            <p className="text-slate-500 mt-1">PlaceMate Administration & Control Panel</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold text-slate-900">{user?.name}</p>
              <p className="text-xs text-primary-600 font-bold tracking-widest uppercase">System Admin</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-primary-600 flex items-center justify-center text-white font-bold text-lg border-4 border-white shadow-lg">
              {user?.name[0]}
            </div>
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          </div>
        ) : (
          <div>
            {activeSection === 'Overview' && <Overview />}
            {activeSection === 'Manage Tests' && <ManageTests />}
            {activeSection === 'Study Materials' && <ManageMaterials />}
            {activeSection === 'Settings' && <PlaceholderSection title="Admin Settings" description="System configuration and profile management coming soon." />}
          </div>
        )}
      </main>
    </div>
  );
};

const PlaceholderSection = ({ title, description }) => (
  <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-slate-100 shadow-sm">
    <div className="w-20 h-20 bg-primary-50 text-primary-600 rounded-3xl flex items-center justify-center mb-6">
      <Settings size={40} />
    </div>
    <h3 className="text-2xl font-bold text-slate-800 mb-2">{title}</h3>
    <p className="text-slate-500 text-center max-w-md">{description}</p>
  </div>
);

export default AdminDashboard;
