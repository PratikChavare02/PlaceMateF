import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { ChevronLeft, Monitor, Play, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

const PracticeInterface = () => {
  const { questionId } = useParams();
  const navigate = useNavigate();

  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('71'); // default to python
  const [selectedOption, setSelectedOption] = useState(null);

  const [runningCode, setRunningCode] = useState(false);
  const [runResults, setRunResults] = useState(null);

  const recordSolve = async () => {
    try {
      await api.post('/tests/practice-solve', { questionId });
    } catch (err) {
      console.error("Failed to record solve:", err);
    }
  };

  useEffect(() => {
    if (question?.type === 'APTITUDE' && selectedOption === question?.correctAnswer) {
      recordSolve();
    }
  }, [selectedOption, question]);

  useEffect(() => {
    const fetchQuestion = async () => {
      try {
        const { data } = await api.get(`/tests/question/${questionId}`);
        setQuestion(data.data);
      } catch (err) {
        console.error(err);
        alert("Failed to load question");
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchQuestion();
  }, [questionId, navigate]);

  const handleRunCode = async () => {
    if (!code) return alert("Please write some code before running.");

    setRunningCode(true);
    setRunResults(null);
    try {
      const { data } = await api.post('/attempts/run-code', {
        code,
        language,
        questionId
      });
      setRunResults(data.data);
      if (data.data.every(res => res.status === 'Passed')) {
        recordSolve();
      }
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
        <p className="text-slate-400 font-medium font-outfit">Loading Practice Environment...</p>
      </div>
    </div>
  );

  if (!question) return null;

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-200 overflow-hidden font-inter">
      {/* Top Bar */}
      <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 z-20">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-white flex items-center gap-2 font-bold text-sm">
            <ChevronLeft size={16} /> Dashboard
          </button>
          <div className="h-4 w-[1px] bg-slate-700 mx-2" />
          <h1 className="font-bold text-lg tracking-tight uppercase text-primary-500">Practice Arena</h1>
        </div>
      </header>

      <main className="flex-grow flex overflow-hidden bg-slate-950">
        <div className="flex-1 overflow-y-auto p-10 border-r border-slate-800">
            {/* Question Header */}
            <div className="mb-8 pb-4 border-b border-slate-800 flex justify-between items-start">
               <div>
                 <h2 className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em] mb-2">
                   {question.type} PROBLEM
                 </h2>
                 <p className="text-xl font-bold text-slate-200">{question.description.replace(/<[^>]*>?/gm, '')}</p>
               </div>
               <div className="px-3 py-1 bg-slate-800 rounded text-slate-300 font-bold text-xs uppercase tracking-widest border border-slate-700">
                  {question.difficulty || 'MEDIUM'}
               </div>
            </div>

            {/* Question Description */}
            <div className="prose prose-invert max-w-none mb-12">
               <div className="text-sm leading-relaxed text-slate-300 font-light" dangerouslySetInnerHTML={{ __html: question.description }} />
               
               {question.correctAnswer && question.type === 'APTITUDE' && selectedOption && (
                  <div className={`mt-8 p-6 rounded-2xl flex items-start gap-4 border ${selectedOption === question.correctAnswer ? 'bg-emerald-500/10 border-emerald-500/50' : 'bg-red-500/10 border-red-500/50'}`}>
                    <CheckCircle2 size={24} className={selectedOption === question.correctAnswer ? "text-emerald-500 mt-1" : "text-red-500 mt-1"} />
                    <div>
                      <h4 className={`font-bold text-xs uppercase tracking-widest mb-1 ${selectedOption === question.correctAnswer ? 'text-emerald-500' : 'text-red-500'}`}>
                        {selectedOption === question.correctAnswer ? 'Correct!' : 'Incorrect'}
                      </h4>
                      <p className="text-slate-200 font-medium">The correct answer is: {question.correctAnswer}</p>
                    </div>
                  </div>
                )}
            </div>

            {/* Aptitude Options (if any) */}
            {question.type === 'APTITUDE' && (
              <div className="space-y-4 max-w-2xl">
                {question.options?.map((option, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedOption(option)}
                    className={`w-full text-left p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${
                      selectedOption === option 
                        ? 'bg-primary-500/10 border-primary-500 text-white shadow-lg shadow-primary-500/10' 
                        : 'bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-4">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold border ${
                        selectedOption === option ? 'bg-primary-500 border-primary-400' : 'bg-slate-800 border-slate-700'
                      }`}>
                        {String.fromCharCode(65 + idx)}
                      </span>
                      {option}
                    </span>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                       selectedOption === option ? 'border-primary-500' : 'border-slate-700'
                    }`}>
                      {selectedOption === option && <div className="w-3 h-3 bg-primary-500 rounded-full" />}
                    </div>
                  </button>
                ))}
              </div>
            )}
        </div>

        {/* Code Editor Region */}
        {question.type === 'CODING' && (
           <div className="flex-1 flex flex-col p-6 overflow-hidden gap-4">
                <div className="rounded-2xl border border-slate-800 overflow-hidden shadow-2xl bg-slate-900 flex flex-col flex-1">
                    <div className="bg-slate-800 h-14 flex items-center justify-between px-6 border-b border-slate-700 shrink-0">
                       <div className="flex items-center gap-2">
                         <Monitor size={16} className="text-slate-400" />
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Code Editor</span>
                       </div>
                       <div className="flex items-center gap-4">
                         <select 
                           className="bg-slate-950 text-xs font-bold px-3 py-2 rounded-lg border border-slate-700 focus:outline-none"
                           value={language}
                           onChange={(e) => setLanguage(e.target.value)}
                         >
                           <option value="54">C++ (GCC 9.2.0)</option>
                           <option value="62">Java (OpenJDK 13.0.1)</option>
                           <option value="71">Python (3.8.1)</option>
                           <option value="63">JavaScript (Node.js 12.14.0)</option>
                         </select>
                         <button 
                           onClick={handleRunCode}
                           disabled={runningCode}
                           className="bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold px-6 py-2 rounded-lg transition-all flex items-center gap-2 shadow-lg shadow-primary-500/20"
                         >
                           <Play size={14} fill="currentColor" /> {runningCode ? 'Running...' : 'Run Code'} 
                         </button>
                       </div>
                    </div>
                    <Editor
                      height="100%"
                      theme="vs-dark"
                      language={language === '71' ? 'python' : language === '63' ? 'javascript' : language === '62' ? 'java' : 'cpp'}
                      value={code}
                      onChange={(value) => setCode(value)}
                      options={{
                        fontSize: 14,
                        minimap: { enabled: false },
                        padding: { top: 20 }
                      }}
                    />
                </div>

                {/* Console Panel */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 h-1/3 shrink-0 shadow-xl font-mono text-sm overflow-y-auto">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-4 tracking-widest">Console Output</h4>
                    {runningCode && <p className="text-primary-500 animate-pulse">Executing code on secure server...</p>}
                    {!runningCode && !runResults && <p className="text-slate-600 italic">Run your code to see output against sample test cases.</p>}
                    {!runningCode && runResults && (
                      <div className="space-y-4">
                        {runResults.map((res, i) => (
                          <div key={i} className={`p-4 rounded-xl border ${res.status === 'Passed' ? 'bg-emerald-500/10 border-emerald-500/30' : res.status === 'Failed' ? 'bg-red-500/10 border-red-500/30' : 'bg-slate-800 border-slate-700'}`}>
                            <div className="flex justify-between items-center mb-2">
                              <span className="font-bold text-slate-300">Test Case {res.case}</span>
                              <span className={`px-2 py-0.5 rounded text-xs font-bold ${res.status === 'Passed' ? 'bg-emerald-500 text-white' : res.status === 'Failed' ? 'bg-red-500 text-white' : 'bg-slate-700 text-slate-300'}`}>
                                {res.status}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-4 text-xs mt-3 opacity-80">
                              <div>
                                <p className="text-slate-500 mb-1">Input:</p>
                                <pre className="bg-slate-950 p-2 rounded whitespace-pre-wrap text-slate-300">{res.input}</pre>
                              </div>
                              <div>
                                <p className="text-slate-500 mb-1">Expected Output:</p>
                                <pre className="bg-slate-950 p-2 rounded whitespace-pre-wrap text-slate-300">{res.expectedOutput}</pre>
                              </div>
                            </div>
                            <div className="mt-3 text-xs">
                              <p className="text-slate-500 mb-1 opacity-80">Actual Output:</p>
                              <pre className={`bg-slate-950 p-2 rounded whitespace-pre-wrap ${res.status === 'Passed' ? 'text-emerald-400' : 'text-red-400'}`}>
                                {res.actualOutput || 'No Output'}
                              </pre>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                </div>
           </div>
        )}
      </main>
    </div>
  );
};

export default PracticeInterface;
