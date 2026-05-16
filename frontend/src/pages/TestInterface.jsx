import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';

import Editor from '@monaco-editor/react';
import { 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  Send, 
  AlertCircle,
  Menu,
  Monitor
} from 'lucide-react';
import api from '../services/api';

const TestInterface = () => {
  const { testId } = useParams();
  const navigate = useNavigate();
  
  const location = useLocation();
  const isPracticeMode = new URLSearchParams(location.search).get('practice') === 'true';

  const [test, setTest] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [showAnswer, setShowAnswer] = useState(false);

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { questionId: { selectedOption, code, language } }
  const [aptitudeTimeLeft, setAptitudeTimeLeft] = useState(0);
  const [questionTimeLeft, setQuestionTimeLeft] = useState({}); // { questionId: seconds }
  const [loading, setLoading] = useState(true);
  const [autosaving, setAutosaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [runningCode, setRunningCode] = useState(false);
  const [runResults, setRunResults] = useState(null);
  const [currentSection, setCurrentSection] = useState('APTITUDE'); // 'APTITUDE' or 'CODING'
  const [globalTimeLeft, setGlobalTimeLeft] = useState(0);

  // 1. Fetch Test and Start/Resume Attempt
  const initialized = React.useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    
    const initTest = async () => {
      try {
        const { data: testData } = await api.get(`/tests/${testId}`);
        setTest(testData.data);
        
        const now = new Date();
        const startTime = new Date(testData.data.startTime);
        
        if (now < startTime) {
          setLoading(false);
          return; // Will render Early State
        }

        if (isPracticeMode) {
          setLoading(false);
          return;
        }

        const { data: attemptData } = await api.post('/attempts/start', { testId });
        setAttempt(attemptData.data);

        
        const globalSeconds = Math.max(0, Math.floor((new Date(testData.data.endTime) - now) / 1000));
        setGlobalTimeLeft(globalSeconds);

        // Setup Aptitude Pool Timer
        if (testData.data.type === 'CODING') {
          setCurrentSection('CODING');
        } else if (testData.data.aptitudeDuration) {
          const assignedAptiSeconds = testData.data.aptitudeDuration * 60;
          setAptitudeTimeLeft(Math.min(assignedAptiSeconds, globalSeconds));
          setCurrentSection('APTITUDE');
        } else if (testData.data.type !== 'CODING') {
          // Fallback for old tests
          const totalCodingTime = (testData.data.questions || [])
            .filter(q => q.type === 'CODING')
            .reduce((acc, q) => acc + (q.duration || 0), 0);
          
          const aptitudePoolMins = Math.max(1, testData.data.duration - totalCodingTime);
          const assignedAptiSeconds = aptitudePoolMins * 60;
          setAptitudeTimeLeft(Math.min(assignedAptiSeconds, globalSeconds));
          setCurrentSection('APTITUDE');
        }
        
        // Setup Coding Question Timers
        const qTimers = {};
        testData.data.questions.forEach((q, idx) => {
          if (q.type === 'CODING') {
            const assignedQSeconds = (q.duration || 30) * 60;
            qTimers[q.id] = Math.min(assignedQSeconds, globalSeconds);
          }
        });
        setQuestionTimeLeft(qTimers);

        // If starting directly at a coding question
        if (testData.data.questions[0]?.type === 'CODING') {
          setCurrentSection('CODING');
        }

        // Load existing answers if resuming
        if (attemptData.data.questionAttempts) {
          const loadedAnswers = {};
          attemptData.data.questionAttempts.forEach(qa => {
            loadedAnswers[qa.questionId] = {
              selectedOption: qa.selectedOption,
              code: qa.code,
              language: qa.language
            };
          });
          setAnswers(loadedAnswers);
        }

        setLoading(false);
      } catch (err) {
        console.error(err);
        const errorMsg = err.response?.data?.message || "Failed to initialize test. Please try again or contact support.";
        alert(errorMsg);
        navigate('/dashboard');
      }
    };
    initTest();
  }, [testId, navigate]);

  // 2. Timer Engine
  useEffect(() => {
    const timer = setInterval(() => {
      // Hard Test Window Timeout
      setGlobalTimeLeft(prev => {
        if (prev <= 1 && !isPracticeMode) {
          handleAutoSubmit("Test window has closed.");
          return 0;
        }
        return prev - 1;
      });

      const currentQ = test?.questions[currentQuestionIndex];
      
      // Only run coding timers if we are in the coding section
      if (currentSection === 'CODING' && currentQ?.type === 'CODING') {
        setQuestionTimeLeft(prev => {
          if (isPracticeMode) return prev;
          const newTime = (prev[currentQ.id] || 0) - 1;

          if (newTime <= 0) {
            handleQuestionTimeout(currentQ.id);
            return { ...prev, [currentQ.id]: 0 };
          }
          return { ...prev, [currentQ.id]: newTime };
        });
      } 
      // Only run aptitude pool timer if we are in the aptitude section
      else if (currentSection === 'APTITUDE') {
        setAptitudeTimeLeft(prev => {
          if (prev <= 1 && !isPracticeMode) {
            handleAptitudeTimeout();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [test, currentQuestionIndex, currentSection, isPracticeMode]);

  const handleAptitudeTimeout = () => {
    const hasCoding = test?.questions.some(q => q.type === 'CODING');
    if (hasCoding) {
      alert("Aptitude time is up! Moving to the Coding section.");
      moveToCodingSection();
    } else {
      handleAutoSubmit("Aptitude time is up.");
    }
  };

  const moveToCodingSection = () => {
    const firstCodingIdx = test.questions.findIndex(q => q.type === 'CODING');
    if (firstCodingIdx !== -1) {
      setCurrentSection('CODING');
      setCurrentQuestionIndex(firstCodingIdx);
    } else {
      handleSubmit(); // No coding questions, finish test
    }
  };

  const handleQuestionTimeout = (qId) => {
    alert("Time is up for this question! Moving to the next one.");
    if (currentQuestionIndex < test.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      handleAutoSubmit("Time is up for the final question! Your test has been automatically submitted.");
    }
  };

  // 3. Autosave logic (Every 15 seconds)
  useEffect(() => {
    const autosaveTimer = setInterval(() => {
      saveProgress();
    }, 15000);
    return () => clearInterval(autosaveTimer);
  }, [answers, currentQuestionIndex]);

  // 4. Anti-cheat (Tab Visibility)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !isPracticeMode) {
        alert("Warning: Tab switching detected. This activity is being recorded.");
      }

    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const saveProgress = async () => {
    if (!test || (!attempt && !isPracticeMode)) return;

    const questionId = test.questions[currentQuestionIndex].id;
    const answer = answers[questionId];
    if (!answer) return;

    setAutosaving(true);
    if (isPracticeMode) {
        setAutosaving(false);
        return;
    }
    try {

      await api.post('/attempts/autosave', {
        attemptId: attempt.id,
        questionId,
        ...answer
      });
    } catch (err) {
      console.error("Autosave failed", err);
    } finally {
      setAutosaving(false);
    }
  };

  const handleAutoSubmit = useCallback(async (reason) => {
    if (isPracticeMode) {
      alert(reason || "Practice session completed!");
      navigate('/dashboard');
      return;
    }
    if (!attempt) return;
    try {
      await api.post('/attempts/submit', { attemptId: attempt.id });
      alert(reason || "Time's up! Your test has been automatically submitted.");
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
    }
  }, [attempt, navigate, isPracticeMode]);

  const handleSubmit = async () => {
    if (!window.confirm("Are you sure you want to submit the test?")) return;
    if (isPracticeMode) {
      navigate('/dashboard');
      return;
    }
    try {
      await api.post('/attempts/submit', { attemptId: attempt.id });
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
    }
  };

  const handleAnswerChange = (update) => {
    const questionId = test.questions[currentQuestionIndex].id;
    setAnswers(prev => ({
      ...prev,
      [questionId]: { ...prev[questionId], ...update }
    }));
  };

  const handleRunCode = async () => {
    const questionId = test.questions[currentQuestionIndex].id;
    const answer = answers[questionId];
    if (!answer?.code) return alert("Please write some code before running.");

    setRunningCode(true);
    setRunResults(null);
    try {
      const { data } = await api.post('/attempts/run-code', {
        code: answer.code,
        language: answer.language || '71',
        questionId
      });
      setRunResults(data.data);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to run code.");
    } finally {
      setRunningCode(false);
    }
  };

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
        <p className="text-slate-400 font-medium font-outfit">Establishing secure connection...</p>
      </div>
    </div>
  );

  // Early Access Guard
  if (test && new Date() < new Date(new Date(test.startTime).getTime() - 10000)) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950 text-white p-6">
        <div className="max-w-md w-full bg-slate-900 p-10 rounded-[3rem] border border-slate-800 text-center shadow-2xl">
           <div className="w-20 h-20 bg-amber-500/10 text-amber-500 rounded-3xl flex items-center justify-center mx-auto mb-8 animate-bounce">
              <Clock size={40} />
           </div>
           <h2 className="text-3xl font-bold mb-4">You are too early!</h2>
           <p className="text-slate-500 mb-8 leading-relaxed">
             This test is scheduled to start at <br/>
             <span className="text-slate-200 font-bold">{new Date(test.startTime).toLocaleString()}</span>. <br/>
             Please come back then.
           </p>
           <button 
             onClick={() => navigate('/dashboard')}
             className="w-full bg-white text-slate-900 font-bold py-4 rounded-2xl hover:bg-slate-200 transition-all"
           >
             Back to Dashboard
           </button>
        </div>
      </div>
    );
  }

  // No active attempt (might happen if backend fails but test exists)
  if (!attempt && !isPracticeMode) return (
    <div className="h-screen flex items-center justify-center bg-slate-900 text-white">
       <p className="text-slate-400">Failed to initiate test attempt. Please contact admin.</p>
    </div>
  );


  const currentQuestion = test.questions[currentQuestionIndex];
  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-200 overflow-hidden font-inter">
      {/* Top Bar */}
      <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-20">
        <div className="flex items-center gap-4">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
            <Menu size={20} />
          </button>
          <div className="h-4 w-[1px] bg-slate-700 mx-2" />
          <div className="flex flex-col">
            <h1 className="font-bold text-base tracking-tight truncate max-w-[300px]">{test.title}</h1>
            {test.type === 'COMBINED' && (
              <span className="text-[10px] text-primary-500 font-black uppercase tracking-widest leading-none">
                {currentSection} SECTION
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {!isPracticeMode && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-xl border border-slate-700">
                <Monitor size={14} className="text-slate-400" />
                <div className="flex flex-col text-left">
                  <span className="text-[8px] uppercase font-bold text-slate-500 leading-none">Global Window</span>
                  <span className={`font-mono font-bold text-xs ${globalTimeLeft < 300 ? 'text-red-500 animate-pulse' : 'text-slate-300'}`}>
                    {formatTime(globalTimeLeft)}
                  </span>
                </div>
              </div>
            )}

            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
              (currentQuestion?.type === 'CODING' ? questionTimeLeft[currentQuestion.id] : aptitudeTimeLeft) < 300 
                ? 'bg-red-500/10 border-red-500/50 text-red-500 shadow-lg shadow-red-500/5' 
                : 'bg-primary-500/10 border-primary-500/50 text-white'
            }`}>
              <Clock size={14} className={ (currentQuestion?.type === 'CODING' ? questionTimeLeft[currentQuestion.id] : aptitudeTimeLeft) < 300 ? 'text-red-500 animate-pulse' : 'text-primary-500'} />
              <div className="flex flex-col text-left">
                <span className="text-[8px] uppercase font-bold opacity-70 leading-none">
                  {test?.type === 'COMBINED' ? `${currentSection} TIMER` : 'SECTION TIMER'}
                </span>
                <span className={`font-mono font-bold text-base leading-tight ${ (currentQuestion?.type === 'CODING' ? questionTimeLeft[currentQuestion.id] : aptitudeTimeLeft) < 300 ? 'animate-pulse' : ''}`}>
                  {formatTime(currentQuestion?.type === 'CODING' ? questionTimeLeft[currentQuestion.id] : aptitudeTimeLeft)}
                </span>
              </div>
            </div>

            {!isPracticeMode && (
              <button 
                onClick={() => {
                  if (window.confirm("You are about to finalize and submit the ENTIRE assessment. Proceed?")) {
                    handleAutoSubmit("Assessment finished by student.");
                  }
                }}
                className="ml-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl shadow-lg shadow-emerald-500/20 transition-all active:scale-95 border-b-2 border-emerald-800 flex items-center gap-2 text-sm group"
              >
                FINISH TEST <Send size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-grow overflow-hidden">
        {/* Navigation Sidebar */}
        <aside className={`${sidebarOpen ? 'w-80' : 'w-0'} bg-slate-900 border-r border-slate-800 transition-all duration-300 overflow-hidden flex flex-col`}>
          <div className="p-6 overflow-y-auto flex-grow">
            <div className="flex items-center justify-between mb-6">
               <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Question Palette</h3>
               <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm" />
                  {Object.keys(answers).length} / {test.questions.length}
               </div>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {test.questions.map((q, idx) => {
                // Sequential Section Filtering
                if (test.type === 'COMBINED' && q.type !== currentSection) return null;

                const isAnswered = answers[q.id];
                const isCurrent = currentQuestionIndex === idx;
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      if (test.type === 'COMBINED' && q.type !== currentSection) {
                         alert(`Please complete the ${currentSection} section first.`);
                         return;
                      }
                      saveProgress();
                      setCurrentQuestionIndex(idx);
                    }}
                    className={`h-11 rounded-xl font-bold text-sm transition-all border ${
                      isCurrent 
                        ? 'bg-primary-600 border-primary-500 text-white shadow-lg shadow-primary-500/20' 
                        : isAnswered 
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                          : 'bg-slate-800/50 border-slate-700/50 text-slate-500 hover:border-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mt-12 space-y-4 pt-12 border-t border-slate-800">
               <h3 className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">Legend</h3>
               <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                     <div className="w-3 h-3 rounded bg-primary-600" /> Current
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                     <div className="w-3 h-3 rounded bg-emerald-500 shadow-sm shadow-emerald-500/20" /> Answered
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                     <div className="w-3 h-3 rounded bg-slate-800 border border-slate-700" /> Not Visited
                  </div>
               </div>
            </div>
          </div>
          
          <div className="p-6 border-t border-slate-800 bg-slate-900/50 backdrop-blur-sm">
             <div className="flex items-center gap-3 text-[10px] font-bold">
                <div className={`w-1.5 h-1.5 rounded-full ${autosaving ? 'bg-primary-500 animate-pulse' : 'bg-emerald-500'}`} />
                <span className={autosaving ? 'text-primary-500' : 'text-slate-500'}>
                   {autosaving ? 'SYNCHRONIZING...' : 'PROGRESS SYNCED'}
                </span>
             </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-grow flex flex-col bg-white overflow-hidden text-left relative">
          <div className="flex-grow overflow-y-auto p-12 pb-32">
            <div className="max-w-4xl mx-auto">
              {/* Question Header */}
              <div className="flex justify-between items-end mb-10 pb-6 border-b border-slate-100">
                <div className="flex items-center gap-5">
                  <span className="text-5xl font-black text-slate-100 leading-none">Q{currentQuestionIndex + 1}</span>
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                       {currentQuestion.type} ASSESSMENT
                    </h2>
                    <div className="flex items-center gap-2">
                       <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-tighter ${
                          currentQuestion.difficulty === 'HARD' ? 'bg-red-50 text-red-500' : 
                          currentQuestion.difficulty === 'MEDIUM' ? 'bg-amber-50 text-amber-500' : 
                          'bg-emerald-50 text-emerald-500'
                       }`}>
                          {currentQuestion.difficulty}
                       </span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                   <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Weightage</span>
                   <div className="px-4 py-1 bg-slate-900 text-white rounded-lg text-sm font-bold shadow-lg">
                      {currentQuestion.marks} Marks
                   </div>
                </div>
              </div>

              {/* Question Content */}
              <div className="mb-12">
                <p className="text-xl text-slate-700 leading-relaxed whitespace-pre-wrap font-medium font-outfit">
                   {currentQuestion.description}
                </p>
              </div>

              {/* Options or Code Editor */}
              {currentQuestion.type === 'APTITUDE' ? (
                <div className="grid grid-cols-1 gap-4 max-w-2xl">
                  {currentQuestion.options.map((option, index) => (
                    <button
                      key={index}
                      onClick={() => handleAnswerChange({ selectedOption: option })}
                      className={`group p-6 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        answers[currentQuestion.id]?.selectedOption === option
                          ? 'border-primary-600 bg-primary-50 shadow-xl shadow-primary-500/5 translate-x-2'
                          : 'border-slate-100 bg-slate-50 hover:border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-5">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black font-mono transition-all border-2 ${
                          answers[currentQuestion.id]?.selectedOption === option
                            ? 'bg-primary-600 border-primary-500 text-white rotate-6'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}>
                          {String.fromCharCode(65 + index)}
                        </div>
                        <span className={`text-lg font-bold ${
                          answers[currentQuestion.id]?.selectedOption === option ? 'text-primary-900' : 'text-slate-600'
                        }`}>
                          {option}
                        </span>
                      </div>
                      {answers[currentQuestion.id]?.selectedOption === option && (
                         <CheckCircle2 size={24} className="text-primary-600 animate-in zoom-in-50 duration-300" />
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex justify-between items-center bg-slate-900 p-4 rounded-t-3xl border-x border-t border-slate-800">
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-xl bg-primary-600/10 flex items-center justify-center border border-primary-500/20">
                          <Code size={18} className="text-primary-500" />
                       </div>
                       <div>
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Editor</p>
                          <p className="text-xs font-bold text-white">JavaScript Environment</p>
                       </div>
                    </div>
                    <button 
                      onClick={handleRunCode}
                      disabled={runningCode}
                      className="group flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black rounded-xl shadow-xl shadow-emerald-500/20 transition-all disabled:opacity-50 active:scale-95"
                    >
                      {runningCode ? <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : 
                        <Play size={16} className="fill-current transition-transform group-hover:scale-110" />}
                      RUN CODE
                    </button>
                  </div>
                  <div className="h-[450px] border-x border-b border-slate-800 rounded-b-3xl overflow-hidden shadow-2xl bg-slate-900">
                    <Editor
                      height="100%"
                      defaultLanguage="javascript"
                      theme="vs-dark"
                      value={answers[currentQuestion.id]?.code || "// Write your solution here\n\nfunction solution() {\n  // Your code goes here\n}"}
                      onChange={(value) => handleAnswerChange({ code: value, language: '63' })}
                      options={{
                        fontSize: 14,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        fontFamily: "'JetBrains Mono', monospace",
                        padding: { top: 20 },
                        smoothScrolling: true,
                        cursorBlinking: 'smooth',
                        roundedSelection: true
                      }}
                    />
                  </div>
                  
                  {runResults && (
                    <div className="bg-slate-900 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl animate-in slide-in-from-bottom-4 duration-500">
                       <div className="p-5 bg-slate-800/50 flex justify-between items-center border-b border-white/5">
                         <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Test Suite Runner</span>
                            <span className="px-2 py-0.5 bg-slate-950 text-[10px] font-black text-primary-500 rounded border border-primary-500/20">JS Node-V18</span>
                         </div>
                         <button onClick={() => setRunResults(null)} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 transition-colors">
                            <X size={16}/>
                         </button>
                       </div>
                       <div className="p-6 space-y-3 max-h-[250px] overflow-y-auto">
                         {runResults.map((res, i) => (
                           <div key={i} className={`flex flex-col gap-3 p-4 rounded-2xl bg-slate-950 border transition-all ${
                              res.status === 'Passed' ? 'border-emerald-500/30' : 'border-red-500/30'
                           }`}>
                             <div className="flex justify-between items-center">
                               <div className="flex items-center gap-3">
                                 <span className="text-[10px] font-black text-slate-600">INPUT SET #{res.case}</span>
                                 <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${res.status === 'Passed' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
                                    {res.status}
                                 </span>
                               </div>
                               {res.executionTime && <span className="text-[10px] font-mono text-slate-500">{res.executionTime}ms</span>}
                             </div>
                             {res.status !== 'Passed' && (
                               <div className="grid grid-cols-2 gap-4 mt-2">
                                  <div className="space-y-1">
                                     <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Expected</p>
                                     <pre className="p-3 bg-slate-900 rounded-xl text-xs text-slate-300 font-mono border border-slate-800">
                                        {res.expectedOutput || '(Empty)'}
                                     </pre>
                                  </div>
                                  <div className="space-y-1">
                                     <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Received</p>
                                     <pre className="p-3 bg-slate-900 rounded-xl text-xs text-red-400 font-mono border border-red-500/20">
                                        {res.actualOutput || '(No Output)'}
                                     </pre>
                                  </div>
                               </div>
                             )}
                           </div>
                         ))}
                       </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Persistent Action Bar */}
          <div className="absolute bottom-0 inset-x-0 p-8 pt-4 bg-gradient-to-t from-white via-white/100 to-white/0 flex justify-between items-center z-10">
            <div className="flex gap-4">
              <button 
                onClick={() => {
                   saveProgress();
                   setCurrentQuestionIndex(prev => Math.max(0, prev - 1));
                }}
                disabled={currentQuestionIndex === 0}
                className="px-8 py-3.5 rounded-2xl border-2 border-slate-100 bg-white font-bold text-slate-700 hover:border-slate-200 hover:bg-slate-50 disabled:opacity-30 transition-all flex items-center gap-3 shadow-sm active:scale-95"
              >
                <ChevronLeft size={20} /> PREVIOUS
              </button>

              {test.type === 'COMBINED' && currentSection === 'APTITUDE' && currentQuestionIndex === (test.questions.filter(q => q.type === 'APTITUDE').length - 1) ? (
                <button 
                  onClick={moveToCodingSection}
                  className="px-10 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-2xl shadow-indigo-500/30 flex items-center gap-3 transition-all animate-pulse hover:animate-none group active:scale-95"
                >
                   DIVE TO CODING <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
                </button>
              ) : currentQuestionIndex === (test.questions.length - 1) ? (
                <button 
                  onClick={handleSubmit}
                  className="px-10 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl shadow-2xl shadow-emerald-500/20 flex items-center gap-3 transition-all group active:scale-95"
                >
                  FINISH & SUBMIT <Send size={20} className="transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                </button>
              ) : (
                <button 
                  onClick={() => {
                     saveProgress();
                     setCurrentQuestionIndex(prev => Math.min((test.questions.length || 1) - 1, prev + 1));
                  }}
                  className="px-10 py-3.5 bg-slate-950 hover:bg-black text-white font-black rounded-2xl shadow-2xl transition-all flex items-center gap-3 group active:scale-95"
                >
                  NEXT QUESTION <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

// Simple icon for verification
const CheckCircle2 = ({ size, className }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);


export default TestInterface;
