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
  ChevronLeft,
  TrendingUp,
  Award,
  ArrowRight,
  User,
  Search,
  CheckCircle2,
  FileText,
  Link as LinkIcon,
  Activity,
  MessageSquare,
  Plus,
  X
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import useAuthStore from '../store/authStore';
import api from '../services/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);


const Dashboard = () => {
  const { user, logout } = useAuthStore();
  const [activeSection, setActiveSection] = useState('Dashboard');
  const [activeSuite, setActiveSuite] = useState(null);
  const [tests, setTests] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [practiceQuestions, setPracticeQuestions] = useState([]);
  const [stats, setStats] = useState(null);
  const [globalLeaderboard, setGlobalLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [experiences, setExperiences] = useState([]);
  const [showExpModal, setShowExpModal] = useState(false);
  const navigate = useNavigate();


  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [testsRes, statsRes, materialsRes, practiceRes, leaderboardRes] = await Promise.all([
          api.get('/tests'),
          api.get('/analytics/student'),
          api.get('/materials'),
          api.get('/tests/practice'),
          api.get('/analytics/global-leaderboard')
        ]);
        
        if (testsRes.data.success) setTests(testsRes.data.data);
        if (statsRes.data.success) setStats(statsRes.data.data);
        if (materialsRes.data.success) setMaterials(materialsRes.data.data);
        if (practiceRes.data.success) setPracticeQuestions(practiceRes.data.data);
        if (leaderboardRes.data.success) setGlobalLeaderboard(leaderboardRes.data.data);
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const fetchExperiences = async () => {
    try {
      const res = await api.get('/experiences');
      if (res.data.success) setExperiences(res.data.data);
    } catch (err) {
      console.error('Error fetching experiences:', err);
    }
  };

  useEffect(() => {
    if (activeSection === 'Discussion') {
      fetchExperiences();
    }
  }, [activeSection]);


  const handleLogout = async () => {
    await api.get('/auth/logout');
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', icon: BarChart },
    { name: 'Tests', icon: BookOpen },
    { name: 'Practice', icon: Code },
    { name: 'Discussion', icon: MessageSquare },
    { name: 'Leaderboard', icon: Trophy },
    { name: 'Materials', icon: Award },
    { name: 'Settings', icon: Settings },
  ];

  // Render Stats Card
  const StatCard = ({ label, value, icon: Icon, color, bg }) => (
    <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-12 h-12 ${bg} ${color} rounded-2xl flex items-center justify-center mb-4`}>
        <Icon size={24} />
      </div>
      <p className="text-slate-500 text-sm font-medium">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-1">{value || '0'}</p>
    </div>
  );

  // Performance Chart Component
  const PerformanceChart = () => {
    const history = stats?.ratingHistory || [];
    
    const data = {
      labels: history.length > 0 ? history.map(h => h.test) : ['Initial', 'Current'],
      datasets: [
        {
          label: 'Coding Rating',
          data: history.length > 0 ? history.map(h => h.codingRating) : [0, stats?.codingRating || 0],
          fill: false,
          borderColor: '#3b82f6', // Bright Blue
          borderWidth: 3,
          pointBackgroundColor: '#fff',
          pointBorderColor: '#3b82f6',
          tension: 0.4,
        },
        {
          label: 'Aptitude Rating',
          data: history.length > 0 ? history.map(h => h.aptitudeRating) : [0, stats?.aptitudeRating || 0],
          fill: false,
          borderColor: '#22c55e', // Bright Green
          borderWidth: 3,
          pointBackgroundColor: '#fff',
          pointBorderColor: '#22c55e',
          tension: 0.4,
        },
        {
          label: 'Combined Rating',
          data: history.length > 0 ? history.map(h => h.combinedRating) : [0, stats?.combinedRating || 0],
          fill: true,
          backgroundColor: 'rgba(249, 115, 22, 0.05)', // Subtle Orange Fill
          borderColor: '#f97316', // Bright Orange
          borderWidth: 3,
          pointBackgroundColor: '#fff',
          pointBorderColor: '#f97316',
          tension: 0.4,
        },
      ],
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { 
          display: true,
          position: 'top',
          labels: {
             usePointStyle: true,
             boxWidth: 8
          }
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          backgroundColor: '#1e293b',
          padding: 12,
          displayColors: true,
        },
      },
      scales: {
        x: { display: true, grid: { display: false } },
        y: { 
          display: true, 
          grid: { color: '#f1f5f9' },
          min: 0,
          max: 6000,
          ticks: { stepSize: 1000 } 
        },
      },
    };

    return (
      <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm h-[400px]">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h3 className="text-xl font-bold text-slate-800 tracking-tight">Rating Trajectory</h3>
            <p className="text-sm text-slate-500 font-medium">Performance over consecutive assessments</p>
          </div>
          <div className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center gap-2">
            <Activity size={18} />
            <span className="font-bold text-sm">Overall: {stats?.combinedRating || 0}</span>
          </div>
        </div>
        <div className="h-[280px]">
          <Line data={data} options={options} />
        </div>
      </div>
    );
  };


  // SECTION: Dashboard Overview
  const DashboardOverview = () => (
    <div className="space-y-10">
      <div className="grid grid-cols-5 gap-6">
        <StatCard label="Accuracy" value={stats?.accuracy} icon={TrendingUp} color="text-emerald-600" bg="bg-emerald-50" />
        <StatCard label="Tests Taken" value={stats?.totalTests} icon={BookOpen} color="text-primary-600" bg="bg-primary-50" />
        <StatCard label="Solved" value={stats?.questionsSolved} icon={CheckCircle2} color="text-indigo-600" bg="bg-indigo-50" />
        <StatCard label="Practice Time" value={stats?.practiceTime} icon={Clock} color="text-amber-600" bg="bg-amber-50" />
        <StatCard label="Skill Rating" value={stats?.combinedRating || 0} icon={Trophy} color="text-slate-600" bg="bg-slate-50" />
      </div>

      <div className="grid grid-cols-3 gap-10">
        <div className="col-span-2">
          <PerformanceChart />
        </div>
        <div className="bg-slate-900 p-8 rounded-[3rem] shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600/20 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2" />
          <h3 className="text-2xl font-bold text-white mb-2 relative z-10 leading-snug">Level Up with Practice</h3>
          <p className="text-slate-400 text-sm mb-8 relative z-10 font-medium">Access your missed questions and expert-curated drills anytime.</p>
          <button onClick={() => setActiveSection('Practice')} className="w-full py-4 bg-white text-slate-900 rounded-2xl font-bold hover:bg-primary-50 transition-colors flex items-center justify-center gap-2 group/btn relative z-10">
            Go to Arena <ArrowRight size={18} className="translate-x-0 group-hover/btn:translate-x-1 transition-transform" />
          </button>
          <div className="mt-10 pt-10 border-t border-slate-800">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Upcoming Goals</p>
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-white font-medium text-sm">
                <CheckCircle2 size={18} className="text-emerald-500" />
                Solve 5 DP Problems
              </div>
              <div className="flex items-center gap-4 text-white font-medium text-sm opacity-50">
                <div className="w-[18px] h-[18px] rounded-full border border-slate-600" />
                Improve Quant Accuracy
              </div>
            </div>
          </div>
        </div>
      </div>

      <section>
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-slate-800 tracking-tight">Recommended Tests</h3>
          <button onClick={() => setActiveSection('Tests')} className="text-primary-600 font-bold text-sm hover:underline flex items-center gap-1">
            View All <ChevronRight size={16} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {tests.slice(0, 3).map((test) => (
            <TestCard key={test.id} test={test} />
          ))}
          {tests.length === 0 && <EmptyState message="No tests available at the moment." />}
        </div>
      </section>
    </div>
  );


  // SECTION: Test Card Component
  const TestCard = ({ test }) => {
    const now = new Date();
    const startTime = new Date(test.startTime);
    const endTime = new Date(test.endTime);
    const isUpcoming = now < new Date(startTime.getTime() - 10000);
    const isCompleted = now > endTime;
    const isAttempted = test.hasAttempted;

    let buttonText = 'Start Attempt';
    let buttonStyle = 'bg-slate-50 hover:bg-primary-600 text-slate-600 hover:text-white';
    let isDisabled = false;

    if (isUpcoming) {
      buttonText = 'Starting Soon';
      buttonStyle = 'bg-slate-50 text-slate-400 cursor-not-allowed';
      isDisabled = true;
    } else if (isAttempted && !isCompleted) {
      buttonText = 'Attempted';
      buttonStyle = 'bg-emerald-50 text-emerald-600 cursor-not-allowed';
      isDisabled = true;
    } else if (isCompleted) {
      buttonText = 'Practice Now';
      buttonStyle = 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-500/20';
    }

    return (
      <div className="bg-white rounded-[2rem] border border-slate-100 p-8 shadow-sm hover:shadow-xl transition-all group flex flex-col h-full">
        <div className="flex justify-between items-start mb-6">
          <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
            test.type === 'CODING' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'
          }`}>
            {test.type}
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 text-sm font-medium">
            <Clock size={16} /> {test.duration}m
          </div>
        </div>
        <h4 className="text-xl font-bold text-slate-800 mb-3 group-hover:text-primary-600 transition-colors uppercase leading-tight">
          {test.title}
        </h4>
        <p className="text-slate-500 text-sm mb-8 flex-grow">
          {isAttempted && !isCompleted ? "Submission received. You can practice this test once it concludes." : `Real-world ${test.type.toLowerCase()} challenge to test your industry readiness.`}
        </p>
        <button 
          disabled={isDisabled}
          onClick={() => {
            if (isCompleted) {
              navigate(`/test/${test.id}?practice=true`);
            } else {
              navigate(`/test/${test.id}`);
            }
          }}
          className={`w-full font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2 group/btn ${buttonStyle}`}
        >
          {buttonText} 
          {!isDisabled && <ArrowRight size={18} className="translate-x-0 group-hover/btn:translate-x-1 transition-transform" />}
        </button>
      </div>
    );
  };

  const EmptyState = ({ message }) => (
    <div className="col-span-full text-center py-20 bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
      <p className="text-slate-400 font-medium text-lg">{message}</p>
    </div>
  );

  // SECTION: Others (Placeholders)
  const PlaceholderSection = ({ title, description }) => (
    <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[3rem] border border-slate-100 shadow-sm">
      <div className="w-20 h-20 bg-primary-50 text-primary-600 rounded-3xl flex items-center justify-center mb-6">
        <TrendingUp size={40} />
      </div>
      <h3 className="text-2xl font-bold text-slate-800 mb-2">{title}</h3>
      <p className="text-slate-500 text-center max-w-md">{description}</p>
    </div>
  );

  const ExperienceCard = ({ exp }) => (
    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col items-start relative overflow-hidden">
      <div className="flex justify-between items-start w-full mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center font-bold text-xl">
            {exp.companyName[0].toUpperCase()}
          </div>
          <div>
            <h4 className="text-xl font-black text-slate-800 leading-tight group-hover:text-primary-600 transition-colors uppercase">
              {exp.companyName}
            </h4>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
              Shared by {exp.user?.name}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
            {new Date(exp.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 w-full mb-8">
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-col items-center justify-center text-center">
          <Code size={20} className="text-indigo-600 mb-1" />
          <span className="text-lg font-black text-slate-800">{exp.codingQuestions}</span>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Coding Qs</span>
        </div>
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 flex flex-col items-center justify-center text-center">
          <Award size={20} className="text-emerald-600 mb-1" />
          <span className="text-lg font-black text-slate-800">{exp.aptiQuestions}</span>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Aptitude Qs</span>
        </div>
      </div>

      <div className="w-full">
        <p className="text-slate-600 text-sm font-medium leading-relaxed line-clamp-4 whitespace-pre-wrap">
          {exp.description}
        </p>
      </div>

      <button className="mt-8 text-primary-600 font-black text-xs uppercase tracking-widest flex items-center gap-2 hover:gap-3 transition-all">
        Read Full Experience <ArrowRight size={14} />
      </button>
    </div>
  );

  const DiscussionSection = () => (
    <div className="space-y-10">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
            Placement Archives <MessageSquare className="text-primary-600" size={28} />
          </h3>
          <p className="text-slate-500 font-medium">Learn from the journeys of your peers.</p>
        </div>
        <button
          onClick={() => setShowExpModal(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white font-black py-4 px-8 rounded-2xl shadow-xl shadow-primary-500/30 transition-all flex items-center gap-3 active:scale-95"
        >
          <Plus size={20} /> Share Experience
        </button>
      </div>

      <div className="grid grid-cols-2 gap-8">
        {experiences.map((exp) => (
          <ExperienceCard key={exp.id} exp={exp} />
        ))}
        {experiences.length === 0 && <EmptyState message="No placement experiences shared yet. Be the first one!" />}
      </div>
    </div>
  );

  const ShareExperienceModal = () => {
    const [formData, setFormData] = useState({
      companyName: '',
      codingQuestions: 0,
      aptiQuestions: 0,
      description: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
      e.preventDefault();
      setIsSubmitting(true);
      try {
        const res = await api.post('/experiences', formData);
        if (res.data.success) {
          setShowExpModal(false);
          fetchExperiences();
        }
      } catch (err) {
        alert('Failed to share experience: ' + (err.response?.data?.message || err.message));
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl flex flex-col overflow-hidden border border-white/20 animate-in fade-in zoom-in duration-300">
          <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <div>
              <h3 className="text-2xl font-black text-slate-900">Share Your Journey</h3>
              <p className="text-slate-500 text-sm font-medium">Help others by sharing your placement process.</p>
            </div>
            <button onClick={() => setShowExpModal(false)} className="p-3 bg-white shadow-sm border border-slate-100 rounded-2xl hover:bg-red-50 hover:text-red-500 transition-all">
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-10 space-y-8 overflow-y-auto max-h-[70vh]">
            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Target Company</label>
              <input
                required
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 text-lg font-bold transition-all outline-none focus:ring-4 focus:ring-primary-500/10"
                placeholder="e.g. Microsoft, Google, etc."
                value={formData.companyName}
                onChange={e => setFormData({ ...formData, companyName: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Coding Questions</label>
                <input
                  type="number"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-bold text-slate-700 outline-none"
                  placeholder="0"
                  value={formData.codingQuestions}
                  onChange={e => setFormData({ ...formData, codingQuestions: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Aptitude Questions</label>
                <input
                  type="number"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-5 px-8 font-bold text-slate-700 outline-none"
                  placeholder="0"
                  value={formData.aptiQuestions}
                  onChange={e => setFormData({ ...formData, aptiQuestions: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Description & Process</label>
              <textarea
                required
                rows={6}
                className="w-full bg-slate-50 border border-slate-100 rounded-3xl py-5 px-8 font-medium text-slate-600 outline-none focus:ring-4 focus:ring-primary-500/10 placeholder:opacity-50"
                placeholder="Talk about rounds, difficulty, and your advice..."
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <button
              disabled={isSubmitting}
              className="w-full bg-slate-900 hover:bg-black text-white font-black py-5 rounded-3xl shadow-xl transition-all flex items-center justify-center gap-3 active:scale-[0.98] disabled:opacity-50"
            >
              {isSubmitting ? (
                <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 size={24} /> Post Experience
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeSection) {
      case 'Dashboard':
        return <DashboardOverview />;
      case 'Tests':
        const activeTests = tests.filter(test => new Date(test.endTime) >= new Date());
        const completedTests = tests.filter(test => new Date(test.endTime) < new Date());
        return (
          <div className="space-y-10">
            {activeTests.length > 0 && (
              <section>
                <h3 className="text-xl font-bold text-slate-800 tracking-tight mb-6">Upcoming & Live Tests</h3>
                <div className="grid grid-cols-3 gap-6">
                  {activeTests.map((test) => <TestCard key={test.id} test={test} />)}
                </div>
              </section>
            )}
            
            {completedTests.length > 0 && (
              <section>
                <h3 className="text-xl font-bold text-slate-800 tracking-tight mb-6">Completed Tests</h3>
                <div className="grid grid-cols-3 gap-6">
                  {completedTests.map((test) => <TestCard key={test.id} test={test} />)}
                </div>
              </section>
            )}

            {tests.length === 0 && <EmptyState message="No tests assigned to you." />}
          </div>
        );
      case 'Practice':
        if (activeSuite) {
          const suiteQuestions = practiceQuestions.filter(q => q.type === activeSuite);
          return (
            <div className="space-y-8">
              <button 
                onClick={() => setActiveSuite(null)} 
                className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-bold mb-4 px-4 py-2 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors w-fit"
              >
                <ChevronLeft size={20} /> Back to Suites
              </button>
              
              <div className="flex items-center gap-4 mb-6 mt-4">
                 <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${activeSuite === 'APTITUDE' ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'}`}>
                    {activeSuite === 'APTITUDE' ? <Award size={24} /> : <Code size={24} />}
                 </div>
                 <div>
                    <h3 className="text-2xl font-bold text-slate-800 tracking-tight">
                      {activeSuite === 'APTITUDE' ? 'Aptitude Practice' : 'Coding Practice'}
                    </h3>
                    <p className="text-slate-500 font-medium">Select a challenge to solve.</p>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                {suiteQuestions.length > 0 ? (
                  suiteQuestions.map((q, idx) => (
                    <div key={q.id || idx} className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all group flex flex-col items-start relative overflow-hidden h-full">
                      <div className={`absolute top-0 right-0 w-24 h-24 rounded-bl-[4rem] flex items-center justify-center -translate-y-2 translate-x-2 transition-colors ${activeSuite === 'APTITUDE' ? 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white' : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                        {activeSuite === 'APTITUDE' ? <Award size={24} /> : <Code size={24} />}
                      </div>
                      <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-6 border ${activeSuite === 'APTITUDE' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                        {q.difficulty || 'MEDIUM'}
                      </div>
                      <h4 className={`text-lg font-bold text-slate-800 mb-4 pr-10 line-clamp-3 leading-tight transition-colors ${activeSuite === 'APTITUDE' ? 'group-hover:text-emerald-600' : 'group-hover:text-indigo-600'}`}>
                        {q.description.replace(/<[^>]*>?/gm, '')}
                      </h4>
                      <button 
                        onClick={() => navigate(`/practice/${q.id}`)}
                        className={`mt-auto w-full py-4 bg-slate-50 text-slate-600 rounded-2xl font-bold transition-all flex items-center justify-center gap-2 group/btn ${activeSuite === 'APTITUDE' ? 'hover:bg-emerald-600' : 'hover:bg-indigo-600'} hover:text-white`}
                      >
                        Solve Now <ArrowRight size={18} className="translate-x-0 group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full">
                    <EmptyState message={`No ${activeSuite.toLowerCase()} questions available yet.`} />
                  </div>
                )}
              </div>
            </div>
          );
        }

        return (
          <div className="space-y-10">
            <div className="grid grid-cols-2 gap-8">
              <div 
                onClick={() => setActiveSuite('APTITUDE')}
                className="bg-white p-12 rounded-[3.5rem] border border-slate-100 shadow-sm hover:shadow-2xl transition-all cursor-pointer group flex flex-col items-center text-center relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-emerald-100 transition-colors" />
                <div className="w-24 h-24 bg-emerald-50 text-emerald-600 rounded-[2rem] flex items-center justify-center mb-8 group-hover:scale-110 group-hover:rotate-3 transition-transform relative z-10">
                  <Award size={48} />
                </div>
                <h3 className="text-3xl font-bold text-slate-800 mb-4 relative z-10 group-hover:text-emerald-600 transition-colors">Aptitude Suite</h3>
                <p className="text-slate-500 mb-8 max-w-sm font-medium relative z-10">Master Quantitative and Logical reasoning with expert-curated drills. Click to explore practice sets.</p>
                
                <div className="mt-auto flex items-center gap-4 relative z-10 w-full">
                  <div className="flex-grow px-6 py-3 bg-slate-50 text-slate-600 rounded-xl font-bold flex items-center justify-center gap-2 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    Enter Suite <ArrowRight size={18} />
                  </div>
                  <div className="px-5 py-3 bg-white text-emerald-600 rounded-xl font-black text-xs border border-emerald-100 shadow-sm whitespace-nowrap flex flex-col items-center justify-center">
                    <span className="text-lg leading-none">{stats?.aptitudeSolved || 0}</span>
                    <span className="text-[8px] uppercase tracking-tighter opacity-70">Solved</span>
                  </div>
                </div>
              </div>

              <div 
                onClick={() => setActiveSuite('CODING')}
                className="bg-white p-12 rounded-[3.5rem] border border-slate-100 shadow-sm hover:shadow-2xl transition-all cursor-pointer group flex flex-col items-center text-center relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-indigo-100 transition-colors" />
                <div className="w-24 h-24 bg-indigo-50 text-indigo-600 rounded-[2rem] flex items-center justify-center mb-8 group-hover:scale-110 group-hover:-rotate-3 transition-transform relative z-10">
                  <Code size={48} />
                </div>
                <h3 className="text-3xl font-bold text-slate-800 mb-4 relative z-10 group-hover:text-indigo-600 transition-colors">Coding Suite</h3>
                <p className="text-slate-500 mb-8 max-w-sm font-medium relative z-10">Solve data structures and algorithms problems. Enhance your coding proficiency.</p>
                
                <div className="mt-auto flex items-center gap-4 relative z-10 w-full">
                  <div className="flex-grow px-6 py-3 bg-slate-50 text-slate-600 rounded-xl font-bold flex items-center justify-center gap-2 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    Enter Suite <ArrowRight size={18} />
                  </div>
                  <div className="px-5 py-3 bg-white text-indigo-600 rounded-xl font-black text-xs border border-indigo-100 shadow-sm whitespace-nowrap flex flex-col items-center justify-center">
                    <span className="text-lg leading-none">{stats?.codingSolved || 0}</span>
                    <span className="text-[8px] uppercase tracking-tighter opacity-70">Solved</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      case 'Discussion':
        return <DiscussionSection />;
      case 'Leaderboard':
        return (
          <div className="bg-white rounded-[3rem] p-8 border border-slate-100 shadow-sm relative overflow-hidden">
            <h3 className="text-2xl font-bold text-slate-800 mb-6">Global Leaderboard</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 text-sm uppercase tracking-wider font-bold">
                    <th className="pb-4 px-4">Rank</th>
                    <th className="pb-4 px-4">Student</th>
                    <th className="pb-4 px-4">Overall Score</th>
                    <th className="pb-4 px-4 text-center">Coding</th>
                    <th className="pb-4 px-4 text-center">Aptitude</th>
                  </tr>
                </thead>
                <tbody>
                  {(globalLeaderboard || []).map((student) => {
                    const isMe = student.id === user.id;
                    return (
                      <tr key={student.id} className={`border-b border-slate-50 transition-colors ${isMe ? 'bg-primary-50/50' : 'hover:bg-slate-50'}`}>
                        <td className="py-4 px-4 font-bold">
                          {student.rank <= 3 ? (
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm text-white ${student.rank === 1 ? 'bg-amber-400' : student.rank === 2 ? 'bg-slate-400' : 'bg-amber-600'}`}>
                              {student.rank}
                            </div>
                          ) : (
                            <span className="text-slate-500 pl-3">{student.rank}</span>
                          )}
                        </td>
                        <td className={`py-4 px-4 font-bold ${isMe ? 'text-primary-600' : 'text-slate-800'}`}>
                          {student.name} {isMe && <span className="ml-2 text-[10px] bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full uppercase tracking-wider">You</span>}
                        </td>
                        <td className="py-4 px-4 font-bold text-slate-700">{student.overallScore}</td>
                        <td className="py-4 px-4 text-center font-medium text-indigo-600">{student.codingRating}</td>
                        <td className="py-4 px-4 text-center font-medium text-emerald-600">{student.aptitudeRating}</td>
                      </tr>
                    );
                  })}
                  {globalLeaderboard.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-10 text-center text-slate-300 italic">No leaderboard data available</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'Materials':
        return (
          <div className="grid grid-cols-4 gap-6">
            {materials.map((m) => (
              <div key={m.id} className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm hover:shadow-lg transition-all flex flex-col items-center text-center">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
                  m.type === 'URL' ? 'bg-amber-50 text-amber-600' : 'bg-primary-50 text-primary-600'
                }`}>
                  {m.type === 'URL' ? <LinkIcon size={32} /> : <FileText size={32} />}
                </div>
                <h4 className="font-bold text-slate-800 mb-1 leading-tight">{m.title}</h4>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-6">{m.companyTag || 'Topic'}</p>
                <a 
                  href={m.cloudinaryUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="mt-auto w-full py-3 bg-slate-50 hover:bg-primary-600 text-slate-600 hover:text-white rounded-xl font-bold text-sm transition-all"
                >
                  View Material
                </a>
              </div>
            ))}
            {materials.length === 0 && <EmptyState message="No study materials available yet." />}
          </div>
        );
      case 'Settings':
        return (
          <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-sm max-w-2xl">
            <div className="flex items-center gap-6 mb-10">
              <div className="w-24 h-24 rounded-3xl bg-primary-600 flex items-center justify-center text-white text-3xl font-bold">
                {user?.name[0]}
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900">{user?.name}</h3>
                <p className="text-slate-500">{user?.email}</p>
                <div className="mt-2 inline-block px-3 py-1 bg-slate-100 rounded-full text-xs font-bold text-slate-600 uppercase">
                  {user?.role}
                </div>
              </div>
            </div>
            <div className="space-y-6">
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
                <p className="text-sm font-bold text-slate-400 uppercase mb-4">Account Security</p>
                <button className="text-primary-600 font-bold hover:underline">Change Password</button>
              </div>
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200">
                <p className="text-sm font-bold text-slate-400 uppercase mb-4">Preferences</p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700">Email Notifications</span>
                  <div className="w-12 h-6 bg-primary-600 rounded-full cursor-pointer" />
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return <DashboardOverview />;
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex">
      {/* Sidebar */}
      <div className="w-72 bg-white border-r border-slate-200 p-6 flex flex-col sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-12 px-2">
          <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary-500/30">
            <Code size={24} />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-800">PlaceMate</span>
        </div>

        <nav className="space-y-2 flex-grow">
          {navItems.map((item) => (
            <button
              key={item.name}
              onClick={() => setActiveSection(item.name)}
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl transition-all ${
                activeSection === item.name 
                  ? 'bg-primary-50 text-primary-600 font-bold shadow-sm shadow-primary-500/10' 
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <item.icon size={20} />
                {item.name}
              </div>
            </button>
          ))}
        </nav>

        <button 
          onClick={handleLogout}
          className="mt-auto flex items-center gap-3 px-4 py-3.5 text-red-500 hover:bg-red-50 rounded-2xl transition-all font-medium"
        >
          <LogOut size={20} />
          Sign Out
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-grow p-10 overflow-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              {activeSection}
            </h2>
            <p className="text-slate-500 mt-1">
              {activeSection === 'Dashboard' 
                ? `Hello, ${user?.name.split(' ')[0]} 👋 Ready to ace your placements?` 
                : `Manage your ${activeSection.toLowerCase()} and performance.`}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold text-slate-900">{user?.name}</p>
              <p className="text-xs text-slate-500 capitalize">{user?.role?.toLowerCase()}</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary-500 to-indigo-500 flex items-center justify-center text-white font-bold text-lg border-4 border-white shadow-lg">
              {user?.name[0]}
            </div>
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
          </div>
        ) : (
          renderContent()
        )}
      </main>

      {showExpModal && <ShareExperienceModal />}
    </div>
  );
};

export default Dashboard;
